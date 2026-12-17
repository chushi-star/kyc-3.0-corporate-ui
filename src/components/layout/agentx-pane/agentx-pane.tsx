import type { StepQa } from './use-step-spec';
import { useInterval } from 'ahooks';
import { ArrowUpIcon, ChevronDownIcon, FileTextIcon, KeyboardIcon, MicIcon, MicOffIcon, PhoneIcon, PhoneOffIcon, PlusIcon, XIcon } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { AgentxMark, AgentxStar } from '@/components/common';
import { Button, Textarea } from '@/components/ui';
import { cn } from '@/lib/utils';
import { useAgentxChat, useAgentxPane } from '@/store';
import { AgentxConsent } from './consent';
import { MobilePane } from './mobile-pane';
import { PANE_ICON_BUTTON } from './pane-icon-button';
import { SplitPane } from './split-pane';
import { usePaneSheet } from './use-pane-sheet';
import { matchQa, useStepSpec } from './use-step-spec';
import { callDuration, canHear, hangUp, setMuted, startCall, useCall } from './voice-call';

/** 假装在想的时长 */
const REPLY_MS = 700;
/** 一次最多带几个附件(同 portal) */
const MAX_FILES = 4;

/**
 * AgentX 对话面板(假的):外形与层级照 portal_v2 —— 宽屏挂在外壳上、贴右缘整屏高、常驻不能关;
 * 手机收成右下角入口,点开是铺满整屏的浮层;
 * 进场有点阵扫光、底色流光(PaneScan / PaneWash)。内容按 demo9 的逐屏规格:每到一步先说这一步的开场白,
 * 推荐问题换成这一步的。可以发附件、可以打电话(见 voice-call)。不接后端。
 * 第一次提问 / 发消息 / 发附件 / 通话之前,先过「使用 AgentX?」的同意弹窗(`useAgentxPane.gate`)。
 */
export function AgentxPane() {
  const sheet = usePaneSheet();
  const script = useCallScript();
  const calling = useCall(s => s.mode !== 'idle');
  const gate = useAgentxPane(s => s.gate);

  // 宽屏:右侧常驻停靠;手机:底部胶囊 + 半屏对话层(demo9 的交互)。里面是同一份对话
  return (
    <>
      {sheet
        ? (
            <MobilePane header={<PaneHeader sheet />} onCall={() => gate(() => void startCall(script()))} callBar={calling ? <PillCall /> : undefined}>
              <PaneBody />
            </MobilePane>
          )
        : (
            <SplitPane header={<PaneHeader sheet={false} />}>
              <PaneBody />
            </SplitPane>
          )}
      <AgentxConsent />
    </>
  );
}

function PaneBody() {
  const expanded = useCall(s => s.expanded && s.mode !== 'idle');
  const idle = useCall(s => s.mode === 'idle');

  return (
    <div className="relative flex min-h-0 flex-1 flex-col">
      <ChatThread />
      {/* 推荐问题:输入框上方一条横滑的胶囊(通话中不出) */}
      {idle && <ChipsRow />}
      <Bottom />
      {/* 展开的通话视图盖住对话区 */}
      {expanded && <CallView />}
    </div>
  );
}

/** 问一个推荐问题:记下问句,稍等给出这一步的固定回答 */
function useAsk() {
  const add = useAgentxChat(s => s.add);
  const setThinking = useAgentxChat(s => s.setThinking);
  const timerRef = useRef<ReturnType<typeof setTimeout>>(undefined);
  useEffect(() => () => clearTimeout(timerRef.current), []);

  return (q: StepQa) => {
    add({ role: 'user', text: q.q });
    setThinking(true);
    timerRef.current = setTimeout(() => {
      add({ role: 'agent', text: q.a });
      setThinking(false);
    }, REPLY_MS);
  };
}

/** 当前语言下的通话脚本 */
function useCallScript() {
  const { t, i18n } = useTranslation();
  const spec = useStepSpec();

  return () => ({
    lang: (i18n.language.startsWith('zh') ? 'zh' : 'en') as 'zh' | 'en',
    greeting: spec.intro || t('agentx.call.greeting'),
    qa: spec.qa,
    fallback: t('agentx.call.fallback'),
    ended: (dur: string) => t('agentx.call.ended', { dur }),
  });
}

function PaneHeader({ sheet }: { sheet: boolean }) {
  const { t } = useTranslation();
  const mode = useCall(s => s.mode);
  const script = useCallScript();
  const closeSheet = useAgentxPane(s => s.closeSheet);
  const gate = useAgentxPane(s => s.gate);

  return (
    // 顶栏那一行的高度(--header-h 减去它上面的安全区,那段由外层让出)
    <div className="flex h-[calc(var(--header-h)-var(--header-pt))] shrink-0 items-center justify-between gap-2 border-b border-(--border) px-4">
      <div className="flex min-w-0 items-center">
        <AgentxMark size="xs" certified />
        <span className="ml-2 truncate typo-body font-semibold text-(--text)">{t('agentx.pane.title')}</span>
      </div>
      <div className="flex shrink-0 items-center gap-1">
        {mode === 'idle' && (
          <button type="button" className={PANE_ICON_BUTTON} aria-label={t('agentx.call.start')} title={t('agentx.call.start')} onClick={() => gate(() => void startCall(script()))}>
            <PhoneIcon className="size-4.5" />
          </button>
        )}
        {/* 手机浮层从下往上浮出,收起给向下的箭头;宽屏常驻没有关闭 */}
        {sheet && (
          <button type="button" className={PANE_ICON_BUTTON} aria-label={t('agentx.pane.close')} title={t('agentx.pane.close')} onClick={closeSheet}>
            <ChevronDownIcon className="size-5" />
          </button>
        )}
      </div>
    </div>
  );
}

function ChatThread() {
  const { t } = useTranslation();
  const spec = useStepSpec();
  const msgs = useAgentxChat(s => s.msgs);
  const add = useAgentxChat(s => s.add);
  const markIntroduced = useAgentxChat(s => s.markIntroduced);
  const busy = useAgentxChat(s => s.thinking);
  const listRef = useRef<HTMLDivElement>(null);

  // 到一步新页面先说这一步的开场白(每页一次)
  // 判重读 store 的当下值,不读渲染时的快照:开发模式下副作用会连跑两次,读快照会说两遍
  useEffect(() => {
    if (spec.intro && !useAgentxChat.getState().introduced[spec.key]) {
      markIntroduced(spec.key);
      add({ role: 'agent', text: spec.intro });
    }
  }, [spec.key, spec.intro, markIntroduced, add]);
  // 只滚对话列表自己。⛔ 别用 scrollIntoView:它会连带滚动所有上层(含 overflow:hidden 的),
  // 手机上把胶囊容器滚走一截,胶囊里的内容飘到框外、只露出一点边
  useEffect(() => {
    const el = listRef.current;
    el?.scrollTo({ top: el.scrollHeight, behavior: 'smooth' });
  }, [msgs, busy]);

  return (
    <div ref={listRef} className="flex min-h-0 flex-1 flex-col overflow-y-auto px-4">
      {msgs.length === 0
        ? (
            <div className="flex flex-1 flex-col justify-center gap-4 py-10">
              <div className="flex flex-col gap-1">
                <h2 className="font-serif font-normal text-(--text) typo-h4">{t('agentx.chat.emptyTitle')}</h2>
                <p className="text-pretty text-(--description) typo-body">{t('agentx.chat.emptyHint')}</p>
              </div>
            </div>
          )
        : (
            <div className="flex flex-col gap-4 py-4">
              {msgs.map(m => m.role === 'note'
                ? <p key={m.id} className="self-center rounded-full border border-(--border) bg-(--surface) px-3 py-1 text-(--muted) typo-caption">{m.text}</p>
                : m.role === 'user'
                  ? (
                      <div key={m.id} className="flex flex-col items-end gap-1.5 motion-safe:animate-rise-in">
                        {m.files && m.files.length > 0 && (
                          <div className="flex max-w-[85%] flex-wrap justify-end gap-1.5">
                            {m.files.map(f => <FileChip key={f} name={f} />)}
                          </div>
                        )}
                        {m.text && <div className="max-w-[85%] rounded-lg rounded-br-sm bg-(--accent-subtle) px-3 py-2 break-words whitespace-pre-wrap text-(--text) typo-body">{m.text}</div>}
                      </div>
                    )
                  : <p key={m.id} className="text-pretty whitespace-pre-wrap text-(--text) typo-body motion-safe:animate-rise-in">{m.text}</p>)}
              {busy && <p className="text-(--muted) typo-caption">{t('agentx.chat.thinking')}</p>}
            </div>
          )}
    </div>
  );
}

/**
 * 推荐问题条:输入框上方横向滑动的一排胶囊(demo9 的 ax-chips),当前这一步还没问过的。
 * 胶囊样式同 portal 的 FollowupChip;滚动条藏起来,手指 / 触控板横滑。
 */
function ChipsRow() {
  const spec = useStepSpec();
  const msgs = useAgentxChat(s => s.msgs);
  const busy = useAgentxChat(s => s.thinking);
  const ask = useAsk();
  const gate = useAgentxPane(s => s.gate);
  const asked = new Set(msgs.filter(m => m.role === 'user').map(m => m.text));
  const left = spec.qa.filter(x => !asked.has(x.q));
  if (!left.length)
    return null;

  return (
    <div className="scrollbar-hide flex shrink-0 gap-2 overflow-x-auto px-4 pt-2">
      {left.map(x => (
        <button
          key={x.q}
          type="button"
          disabled={busy}
          onClick={() => gate(() => ask(x))}
          className="inline-flex shrink-0 cursor-pointer items-center gap-1.5 rounded-full border border-(--border) bg-(--surface) px-3 py-1.5 typo-caption font-semibold whitespace-nowrap text-(--accent-text) transition-colors enabled:hover:border-(--accent-secondary-border) enabled:hover:bg-(--accent-subtle) focus-visible:ring-2 focus-visible:ring-(--accent) focus-visible:outline-hidden disabled:cursor-not-allowed disabled:opacity-60 motion-safe:animate-rise-in"
        >
          <AgentxStar className="size-3.5 shrink-0" />
          {x.q}
        </button>
      ))}
    </div>
  );
}

function FileChip({ name, onRemove }: { name: string; onRemove?: () => void }) {
  const { t } = useTranslation();

  return (
    <span className="inline-flex max-w-full items-center gap-1.5 rounded-md border border-(--border) bg-(--surface) py-1 pr-1.5 pl-2 typo-caption text-(--text)">
      <FileTextIcon className="size-3.5 shrink-0 text-(--muted)" />
      <span className="truncate">{name}</span>
      {onRemove && (
        <button type="button" aria-label={t('agentx.attach.remove', { name })} className="cursor-pointer text-(--muted) hover:text-(--danger-text)" onClick={onRemove}>
          <XIcon className="size-3.5" />
        </button>
      )}
    </span>
  );
}

/** 底部:通话中是通话条,否则是输入框 */
function Bottom() {
  const mode = useCall(s => s.mode);

  return mode === 'idle' ? <Composer /> : <CallBar />;
}

function Composer() {
  const { t } = useTranslation();
  const spec = useStepSpec();
  const add = useAgentxChat(s => s.add);
  const gate = useAgentxPane(s => s.gate);
  const [draft, setDraft] = useState('');
  const [files, setFiles] = useState<File[]>([]);
  const [busy, setBusy] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);
  const timerRef = useRef<ReturnType<typeof setTimeout>>(undefined);
  useEffect(() => () => clearTimeout(timerRef.current), []);

  const canSend = !busy && (!!draft.trim() || files.length > 0);
  const send = () => {
    if (!canSend)
      return;
    gate(doSend);
  };
  const doSend = () => {
    const text = draft.trim();
    const names = files.map(f => f.name);
    add({ role: 'user', text, files: names });
    setDraft('');
    setFiles([]);
    setBusy(true);
    // 附件:说收到了;文字:问到这一步的推荐问题就答,否则说演示版答不了
    const answer = names.length
      ? t('agentx.attach.received', { count: names.length, names: names.join(', ') })
      : matchQa(text, spec.qa)?.a ?? t('agentx.demo.fallback');
    timerRef.current = setTimeout(() => {
      add({ role: 'agent', text: answer });
      setBusy(false);
    }, REPLY_MS);
  };

  return (
    <div className="shrink-0 px-4 pt-2 pb-3">
      {/* 胶囊输入框:单行 36px = 按钮高,圆角是单行高度的一半(同 portal ChatComposer);附件排在框内顶部 */}
      <div className="flex flex-col rounded-[25px] border border-(--border) bg-(--surface) transition-[border-color,box-shadow] duration-200 focus-within:border-(--border-strong) focus-within:shadow-(--shadow-card) focus-within:ring-4 focus-within:ring-(--border) hover:border-(--border-strong)">
        {files.length > 0 && (
          <div className="flex flex-wrap gap-1.5 border-b border-(--border) px-3.5 pt-3 pb-2.5">
            {files.map((f, i) => <FileChip key={`${f.name}-${f.size}-${f.lastModified}`} name={f.name} onRemove={() => setFiles(fs => fs.filter((_, j) => j !== i))} />)}
          </div>
        )}
        <div className="flex items-end gap-2 p-1.5">
          <input
            ref={fileRef}
            type="file"
            accept="image/*,.pdf"
            multiple
            hidden
            onChange={(e) => {
              const picked = Array.from(e.target.files ?? []);
              // 清掉,同一个文件移除后还能再选
              e.target.value = '';
              setFiles(fs => [...fs, ...picked].slice(0, MAX_FILES));
            }}
          />
          <button
            type="button"
            className={cn(PANE_ICON_BUTTON, 'disabled:cursor-not-allowed disabled:opacity-40')}
            aria-label={t('agentx.attach.add')}
            title={files.length >= MAX_FILES ? t('agentx.attach.limit', { count: MAX_FILES }) : t('agentx.attach.add')}
            disabled={files.length >= MAX_FILES}
            onClick={() => gate(() => fileRef.current?.click())}
          >
            <PlusIcon className="size-4.5" />
          </button>
          <Textarea
            rows={1}
            value={draft}
            placeholder={t('agentx.chat.placeholder')}
            aria-label={t('agentx.chat.placeholder')}
            // 输入框本身不画框:外层胶囊就是框(同 portal ChatComposer)
            className="max-h-[calc(5lh+1rem)] min-h-9 flex-1 resize-none border-0 bg-transparent px-0 py-1.5 shadow-none hover:shadow-none focus-visible:shadow-none focus-visible:ring-0 md:py-2"
            onChange={e => setDraft(e.target.value)}
            onKeyDown={(e) => {
              // 输入法组字时的回车是选字,不是发送
              if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) {
                e.preventDefault();
                send();
              }
            }}
          />
          <Button size="icon" className="size-9 shrink-0 rounded-full" aria-label={t('agentx.chat.send')} disabled={!canSend} onClick={send}>
            <ArrowUpIcon className="size-4.5" />
          </Button>
        </div>
      </div>
    </div>
  );
}

/** 每秒刷新一次通话时长 */
function useCallClock() {
  const startedAt = useCall(s => s.startedAt);
  const [now, setNow] = useState(() => Date.now());
  useInterval(() => setNow(Date.now()), 1000);

  return callDuration(startedAt, now);
}

function useModeLabel() {
  const { t } = useTranslation();
  const mode = useCall(s => s.mode);
  const muted = useCall(s => s.muted);

  return muted && mode !== 'speak' ? t('agentx.call.muted') : t(`agentx.call.mode.${mode}`);
}

/** 手机收起态的通话:胶囊本身变成迷你通话条(不展开也能打);点静音 / 挂断以外的地方展开对话层 */
function PillCall() {
  const { t } = useTranslation();
  const clock = useCallClock();
  const label = useModeLabel();
  const caption = useCall(s => s.caption);
  const heard = useCall(s => s.heard);
  const mode = useCall(s => s.mode);
  const muted = useCall(s => s.muted);
  // 胶囊整条可点(展开);里面的按钮别把点击冒上去
  const stop = { onClick: (e: React.MouseEvent) => e.stopPropagation(), onPointerDown: (e: React.PointerEvent) => e.stopPropagation(), onPointerUp: (e: React.PointerEvent) => e.stopPropagation() };

  return (
    <>
      <span className={cn('size-2 shrink-0 rounded-full bg-(--accent)', (mode === 'speak' || mode === 'listen') && 'motion-safe:animate-pulse')} />
      <span className="flex min-w-0 flex-1 flex-col">
        <span className="typo-caption font-semibold text-(--text) tabular-nums">{`AgentX • ${clock}`}</span>
        <span className="truncate typo-caption text-(--muted)">{heard ? `“${heard}”` : caption || label}</span>
      </span>
      <span {...stop} className="flex shrink-0 items-center gap-1.5">
        <button type="button" aria-label={muted ? t('agentx.call.unmute') : t('agentx.call.mute')} onClick={() => setMuted(!muted)} className="grid size-9 cursor-pointer place-items-center rounded-full bg-(--fill) text-(--text) transition-colors hover:bg-(--fill-hover)">
          {muted ? <MicOffIcon className="size-4" /> : <MicIcon className="size-4" />}
        </button>
        <EndButton small />
      </span>
    </>
  );
}

/**
 * 通话时的 AgentX 形象:吉祥物原图上叠一层耳麦与声波(矢量,见 public/images/agentx-headset.svg)。
 * `size` 是整块的高度;宽高比 280:180,吉祥物在其中的位置与 UI 稿一致。
 */
function CallAvatar({ size }: { size: number }) {
  return (
    <span className="relative inline-block shrink-0" style={{ width: Math.round(size * 280 / 180), height: size }} aria-hidden="true">
      <img src="/images/agentx-mascot.webp" alt="" draggable={false} className="absolute top-[-22.222%] left-[10.714%] h-auto w-[78.571%] max-w-none" />
      <img src="/images/agentx-headset.svg" alt="" draggable={false} className="pointer-events-none absolute inset-0 size-full" />
    </span>
  );
}

/** 通话里带文字的圆按钮(静音 / 打字 / 挂断);`small` 用在收起的通话面板 */
function CallAction({ label, tone = 'default', small, onClick, children }: { label: string; tone?: 'default' | 'active' | 'danger'; small?: boolean; onClick: () => void; children: React.ReactNode }) {
  return (
    <button type="button" aria-label={label} onClick={onClick} className={cn('flex cursor-pointer flex-col items-center hover:opacity-90', small ? 'gap-1.5' : 'gap-2')}>
      <span
        className={cn(
          'grid place-items-center rounded-full',
          small ? 'size-11' : 'size-13.5',
          tone === 'danger' ? 'bg-(--danger) text-(--text-white)' : tone === 'active' ? 'bg-(--text) text-(--bg)' : 'bg-(--accent-subtle) text-(--accent-text)',
        )}
      >
        {children}
      </span>
      <span className="typo-caption font-medium text-(--text)">{label}</span>
    </button>
  );
}

/** 静音 / 打字 / 挂断:收起的面板与展开的通话页共用一排 */
function CallActions({ small }: { small?: boolean }) {
  const { t } = useTranslation();
  const muted = useCall(s => s.muted);
  const icon = small ? 'size-4.5' : 'size-5.5';

  return (
    <>
      <CallAction small={small} tone={muted ? 'active' : 'default'} label={muted ? t('agentx.call.unmute') : t('agentx.call.mute')} onClick={() => setMuted(!muted)}>
        {muted ? <MicOffIcon className={icon} /> : <MicIcon className={icon} />}
      </CallAction>
      <CallAction small={small} label={t('agentx.call.typeShort')} onClick={() => hangUp(dur => t('agentx.call.endedTyping', { dur }))}>
        <KeyboardIcon className={icon} />
      </CallAction>
      <CallAction small={small} tone="danger" label={t('agentx.call.endShort')} onClick={() => hangUp(dur => t('agentx.call.ended', { dur }))}>
        <PhoneOffIcon className={icon} />
      </CallAction>
    </>
  );
}

/**
 * 收起的通话:输入框的位置换成一块通话面板 —— 吉祥物 + 状态 + 当前这句字幕(加粗)+ 静音 / 打字 / 挂断。
 * 对话记录留在上方,推荐问题不出(见 PaneBody)。点吉祥物或字幕展开回通话页。
 */
function CallBar() {
  const { t } = useTranslation();
  const label = useModeLabel();
  const caption = useCall(s => s.caption);
  const heard = useCall(s => s.heard);
  const set = useCall(s => s.set);

  return (
    <div className="flex shrink-0 flex-col items-center px-4 pt-6 pb-12 text-center motion-safe:animate-rise-in">
      <button type="button" className="flex w-full cursor-pointer flex-col items-center gap-4.5 text-center" onClick={() => set({ expanded: true })} aria-label={t('agentx.call.expand')} title={t('agentx.call.expand')}>
        <CallAvatar size={72} />
        <span className="typo-caption font-medium text-(--muted)">{label}</span>
        <span className="min-h-[1.5em] px-4 typo-body font-semibold text-(--text)">{heard ? `“${heard}”` : caption}</span>
      </button>
      <div className="mt-7 flex w-full items-start justify-between px-2">
        <CallActions small />
      </div>
    </div>
  );
}

function EndButton({ small }: { small?: boolean }) {
  const { t } = useTranslation();

  return (
    <button
      type="button"
      aria-label={t('agentx.call.end')}
      className={cn('grid shrink-0 cursor-pointer place-items-center rounded-full bg-(--danger) text-(--text-white) transition-opacity hover:opacity-90', small ? 'size-9' : 'size-14')}
      onClick={() => hangUp(dur => t('agentx.call.ended', { dur }))}
    >
      <PhoneOffIcon className={small ? 'size-4.5' : 'size-6'} />
    </button>
  );
}

/** 展开的通话页:盖住整个面板 —— 顶部收起按钮 + 「AgentX • 时长」,中间吉祥物 / 状态 / 大字幕,底部静音 / 打字 / 挂断 */
function CallView() {
  const { t } = useTranslation();
  const clock = useCallClock();
  const label = useModeLabel();
  const caption = useCall(s => s.caption);
  const heard = useCall(s => s.heard);
  const set = useCall(s => s.set);

  return (
    <div className="absolute inset-0 z-10 flex flex-col bg-(--surface) motion-safe:animate-rise-in">
      <div className="flex items-center gap-2 px-4 py-3">
        <button type="button" className={PANE_ICON_BUTTON} aria-label={t('agentx.call.minimize')} title={t('agentx.call.minimize')} onClick={() => set({ expanded: false })}>
          <ChevronDownIcon className="size-5" />
        </button>
        <span className="flex-1 pr-9 text-center typo-body font-semibold text-(--text) tabular-nums">{`AgentX • ${clock}`}</span>
      </div>
      <div className="flex min-h-0 flex-1 flex-col items-center justify-center gap-6.5 px-10 text-center">
        <CallAvatar size={112} />
        <span className="typo-caption font-medium text-(--muted)">{label}</span>
        <p className="min-h-[3em] max-w-sm text-pretty typo-body-lg font-semibold text-(--text)">{caption}</p>
        {heard && <p className="max-w-sm text-pretty typo-body text-(--muted)">{`“${heard}”`}</p>}
        {!canHear() && <p className="max-w-sm text-pretty typo-caption text-(--subtle)">{t('agentx.call.cantHear')}</p>}
      </div>
      <div className="flex items-start justify-between px-10 pb-8">
        <CallActions />
      </div>
    </div>
  );
}

import type { StepQa } from './use-step-spec';
import { create } from 'zustand';
import { useAgentxChat } from '@/store';
import { matchQa } from './use-step-spec';

/*
  AgentX 通话(demo7 的语音模式,精简版):AgentX 先开口说这一步的开场白,然后听你说;
  问到这一步的推荐问题就答,别的说一句演示版答不了。字幕同时记进对话里,挂断后能回看。
  语音两个口子:说 = 浏览器 speechSynthesis,听 = SpeechRecognition(要 https / localhost);
  拿不到「听」时只出声,通话界面上直说,不假装在听。
*/

export type CallMode = 'idle' | 'connect' | 'speak' | 'listen' | 'think' | 'online';

interface CallState {
  mode: CallMode;
  startedAt: number;
  muted: boolean;
  /** 展开成完整通话视图;否则是底部通话条 */
  expanded: boolean;
  /** AgentX 正在说的这一句 */
  caption: string;
  /** 刚听到的那一句 */
  heard: string;
  set: (p: Partial<Omit<CallState, 'set'>>) => void;
}

export const useCall = create<CallState>()(set => ({
  mode: 'idle',
  startedAt: 0,
  muted: false,
  expanded: false,
  caption: '',
  heard: '',
  set: p => set(p),
}));

/** 通话里要用到的这一页信息与文案(由面板按当前语言传进来) */
export interface CallScript {
  lang: 'zh' | 'en';
  greeting: string;
  qa: StepQa[];
  fallback: string;
  ended: (dur: string) => string;
}

interface SpeechRec {
  lang: string;
  interimResults: boolean;
  continuous: boolean;
  onresult: ((e: { results: ArrayLike<ArrayLike<{ transcript: string }> & { isFinal: boolean }> }) => void) | null;
  onerror: (() => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
  abort: () => void;
}
type SpeechRecCtor = new () => SpeechRec;

const Rec = (typeof window !== 'undefined' ? (window as unknown as { SpeechRecognition?: SpeechRecCtor; webkitSpeechRecognition?: SpeechRecCtor }).SpeechRecognition ?? (window as unknown as { webkitSpeechRecognition?: SpeechRecCtor }).webkitSpeechRecognition : undefined);
const tts = typeof window !== 'undefined' ? window.speechSynthesis : undefined;

/** 这台浏览器能听吗(语音识别要安全上下文) */
export const canHear = () => !!Rec && typeof window !== 'undefined' && window.isSecureContext;

const LANG = { zh: 'zh-CN', en: 'en-GB' } as const;
const pause = (ms: number) => new Promise<void>(r => setTimeout(r, ms));

let token = 0;
let rec: SpeechRec | null = null;

/** 出声;不支持或被挂断就立刻返回 */
function say(text: string, lang: CallScript['lang'], my: number): Promise<void> {
  useCall.getState().set({ mode: 'speak', caption: text, heard: '' });
  // 字幕记进对话;和上一条 AgentX 说的一样(接通时念的就是刚说过的开场白)就不重复记
  const last = [...useAgentxChat.getState().msgs].reverse().find(m => m.role === 'agent');
  if (last?.text !== text)
    useAgentxChat.getState().add({ role: 'agent', text });
  if (!tts)
    return pause(Math.min(6000, 600 + text.length * 45));

  return new Promise((resolve) => {
    const u = new SpeechSynthesisUtterance(text);
    u.lang = LANG[lang];
    const done = () => resolve();
    u.onend = done;
    u.onerror = done;
    tts.cancel();
    tts.speak(u);
    // 有的浏览器不回 onend:按字数兜底
    setTimeout(done, 1500 + text.length * 120);
    if (my !== token)
      done();
  });
}

/** 听一句;听不到 / 超时返回空串 */
function hear(lang: CallScript['lang']): Promise<string> {
  if (!canHear())
    return Promise.resolve('');
  useCall.getState().set({ mode: 'listen', heard: '' });

  return new Promise((resolve) => {
    let text = '';
    let settled = false;
    const finish = () => {
      if (settled)
        return;
      settled = true;
      rec = null;
      resolve(text.trim());
    };
    const r = new Rec!();
    rec = r;
    r.lang = LANG[lang];
    r.interimResults = true;
    r.continuous = false;
    r.onresult = (e) => {
      text = Array.from(e.results).map(x => x[0].transcript).join('');
      useCall.getState().set({ heard: text });
    };
    r.onerror = finish;
    r.onend = finish;
    try {
      r.start();
    }
    catch {
      finish();
    }
    // 一句话最多等 10 秒
    setTimeout(() => {
      try {
        r.stop();
      }
      catch {}
      finish();
    }, 10_000);
  });
}

/** 接通:先连线,再说开场白,然后「听 → 答」循环,直到挂断 */
export async function startCall(script: CallScript) {
  const my = ++token;
  useCall.getState().set({ mode: 'connect', startedAt: Date.now(), muted: false, expanded: false, caption: '', heard: '' });
  await pause(1200);
  if (my !== token)
    return;
  await say(script.greeting, script.lang, my);
  // 挂断会让 token 加一,这一通的循环随之退出
  const alive = () => my === token;
  while (alive()) {
    if (useCall.getState().muted || !canHear()) {
      // 静音 / 听不到:挂着等,不追问
      useCall.getState().set({ mode: 'online' });
      await pause(600);
      continue;
    }
    const heard = await hear(script.lang);
    if (!alive())
      return;
    if (!heard)
      continue;
    useAgentxChat.getState().add({ role: 'user', text: heard });
    useCall.getState().set({ mode: 'think' });
    await pause(500);
    if (my !== token)
      return;
    await say(matchQa(heard, script.qa)?.a ?? script.fallback, script.lang, my);
  }
}

export function callDuration(startedAt: number, now = Date.now()) {
  const s = Math.max(0, Math.round((now - startedAt) / 1000));

  return `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;
}

/** 挂断:停掉说和听,在对话里记一行通话时长 */
export function hangUp(ended: (dur: string) => string) {
  const { mode, startedAt } = useCall.getState();
  if (mode === 'idle')
    return;
  token++;
  tts?.cancel();
  try {
    rec?.abort();
  }
  catch {}
  rec = null;
  useAgentxChat.getState().add({ role: 'note', text: ended(callDuration(startedAt)) });
  useCall.getState().set({ mode: 'idle', expanded: false, caption: '', heard: '' });
}

/** 静音 = 不听(AgentX 照样能说);取消静音后继续听 */
export function setMuted(muted: boolean) {
  useCall.getState().set({ muted });
  if (muted) {
    try {
      rec?.abort();
    }
    catch {}
  }
}

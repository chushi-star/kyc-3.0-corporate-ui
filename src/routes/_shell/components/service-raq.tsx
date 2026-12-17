import type { SvcCtx } from '../utils/service';
import { useUnmount } from 'ahooks';
import { CheckIcon } from 'lucide-react';
import { useRef } from 'react';
import { useTranslation } from 'react-i18next';
import { RadioDot } from '@/components/common';
import { Button } from '@/components/ui';
import { empty, RAQ, raqOk, useKycText } from '@/lib/kyc';
import { cn } from '@/lib/utils';
import { useKyc, useKycStore } from '@/store';
import { inAdd, svcBack, useSvcActions } from '../utils/service';
import { FlowPage } from './flow-page';

/** 选对后先让选中状态露一下再翻页 */
const FLIP_MS = 280;
const SHAKE_MS = 420;
/** 左右抖动的关键帧(demo 的 .shk) */
const SHAKE: Keyframe[] = [
  { transform: 'translateX(0)' },
  { transform: 'translateX(-2px)', offset: 0.1 },
  { transform: 'translateX(3px)', offset: 0.2 },
  { transform: 'translateX(-5px)', offset: 0.3 },
  { transform: 'translateX(5px)', offset: 0.4 },
  { transform: 'translateX(-5px)', offset: 0.5 },
  { transform: 'translateX(5px)', offset: 0.6 },
  { transform: 'translateX(-5px)', offset: 0.7 },
  { transform: 'translateX(3px)', offset: 0.8 },
  { transform: 'translateX(-2px)', offset: 0.9 },
  { transform: 'translateX(0)' },
];

/** 隐性提示:不弹框、不变色、不记分,就抖一下(用 Web Animations,不用额外的 CSS) */
function shake(el: Element | null) {
  if (!el || window.matchMedia('(prefers-reduced-motion: reduce)').matches)
    return;
  el.animate(SHAKE, { duration: SHAKE_MS, easing: 'cubic-bezier(.36,.07,.19,.97)' });
  try {
    navigator.vibrate?.(18);
  }
  catch {
    // 有的浏览器在无用户手势时会抛,抖不了就算了
  }
}

const clampI = (i: number) => Math.min(Math.max(i | 0, 0), RAQ.length - 1);

/**
 * DPT 风险认知评估:一屏一题。单选选错不写入,只把那个选项抖一下;选对落笔并自动翻页。
 * 多选题没有「选完了」那一刻,按 Next 时判定,不对就抖按钮。最后一题答对即完成,没有结果页。
 * 规则上仍是 7 题至少对 6 题(RAQ_PASS),每题都要对才翻页,所以全对必然满足。
 */
export function RaqStep({ ctx }: { ctx: SvcCtx }) {
  const { t } = useTranslation();
  const tx = useKycText();
  const s = useKyc();
  const update = useKycStore(st => st.update);
  const act = useSvcActions();
  const timerRef = useRef<ReturnType<typeof setTimeout>>(undefined);
  // 离开本屏(返回、跳清单)后,挂着的自动翻页作废
  useUnmount(() => clearTimeout(timerRef.current));

  const n = RAQ.length;
  const i = clampI(s.raqI);
  const [key, question, options, answer] = RAQ[i];
  const multi = Array.isArray(answer);
  const cur = s.f[key];

  const next = (btn?: Element | null) => {
    const st = useKycStore.getState().s;
    const j = clampI(st.raqI);
    const q = RAQ[j];
    if (empty(st.f[q[0]]))
      return;
    if (!raqOk(st, q)) {
      shake(btn ?? null);

      return;
    }
    if (j < n - 1) {
      update((d) => {
        d.raqI = j + 1;
      });

      return;
    }
    act.finish(ctx);
  };

  const pick = (v: string, el: Element) => {
    if (multi) {
      update((d) => {
        const a: string[] = d.f[key] ?? [];
        d.f[key] = a.includes(v) ? a.filter(x => x !== v) : [...a, v];
      });

      return;
    }
    if (v !== answer) {
      shake(el);

      return;
    }
    update((d) => {
      d.f[key] = v;
    });
    clearTimeout(timerRef.current);
    timerRef.current = setTimeout(next, FLIP_MS);
  };

  // 单选题答对会自动翻页,但从后面返回到答过的题时,得有个按钮直接往下走(不用再点一次选项);多选题靠它判定
  const footer = (
    <Button
      size="lg"
      disabled={empty(cur)}
      onClick={(e) => {
        clearTimeout(timerRef.current);
        next(e.currentTarget);
      }}
    >
      {i === n - 1 ? t('kycService.raq.seeResult') : t('kycService.next')}
    </Button>
  );

  return (
    <FlowPage
      route={inAdd(ctx) ? 'addreq' : 'task/service/raq'}
      title={t('kycService.raq.title')}
      back={svcBack(s, ctx)}
      // 第 2 题起,页头返回 = 回上一题(demo 的 raqBack)
      onBack={i > 0
        ? () => {
            clearTimeout(timerRef.current);
            update((d) => {
              d.raqI = Math.max(0, i - 1);
            });
          }
        : undefined}
      footer={footer}
    >
      <div className="flex flex-col gap-3">
        <span className="typo-caption font-semibold text-(--subtle) uppercase">{t('kycService.raq.questionOf', { i: i + 1, n })}</span>
        <h2 className="typo-h5 font-semibold text-(--text)">{tx(question)}</h2>
      </div>
      <div role={multi ? 'group' : 'radiogroup'} className="flex flex-col overflow-hidden rounded-lg border border-(--border) bg-(--surface)">
        {options.map(([v, label]) => {
          const on = multi ? (cur ?? []).includes(v) : cur === v;

          return (
            <button
              key={v}
              type="button"
              role={multi ? 'checkbox' : 'radio'}
              aria-checked={on}
              onClick={e => pick(v, e.currentTarget)}
              className={cn('group flex w-full cursor-pointer items-center gap-3 border-b border-(--border) px-4 py-3.5 text-left transition-colors last:border-b-0 hover:bg-(--item-hover-subtle)', on && 'bg-(--accent-subtle)')}
            >
              {multi
                ? (
                    <span className={cn('flex size-4 shrink-0 items-center justify-center rounded-sm border', on ? 'border-(--accent) bg-(--accent) text-(--on-primary)' : 'border-(--border-strong) bg-(--surface)')}>
                      {on && <CheckIcon className="size-3" />}
                    </span>
                  )
                : <RadioDot checked={on} />}
              <span className="typo-body text-(--text)">{tx(label)}</span>
            </button>
          );
        })}
      </div>
    </FlowPage>
  );
}

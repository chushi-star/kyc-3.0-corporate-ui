import { useLocation } from '@tanstack/react-router';
import { useTranslation } from 'react-i18next';

export interface StepQa { q: string; a: string }
export interface StepSpec {
  /** 词条 key(路由,/ 换成 _);同时用作「这一页说过开场白没有」的标记 */
  key: string;
  intro: string;
  qa: StepQa[];
}

/** 子页归到有规格的那一页(demo 的 AXP 按屏写,有的子页没有自己的那份) */
const ALIAS: Record<string, string> = {
  'task/company/express': 'task/company',
  'task/identity/express': 'task/identity',
  'task/identity/face/vendor': 'task/identity/face',
  'addreq': 'addsvc',
};

/**
 * 当前页的 AgentX 规格(开场白 + 快捷问答),取自 demo9 逐屏规格的企业版(词条 `agentxSteps`,
 * 由 tools/gen-agentx-i18n.ts 生成)。没有规格的页面给空。
 */
export function useStepSpec(): StepSpec {
  const { t, i18n } = useTranslation();
  const raw = useLocation({ select: l => l.pathname.replace(/^\/|\/$/g, '') || 'home' });
  const route = ALIAS[raw] ?? raw;
  const key = route.replace(/\//g, '_');
  if (!i18n.exists(`agentxSteps.${key}`))
    return { key, intro: '', qa: [] };
  const qa = t(`agentxSteps.${key}.qa`, { returnObjects: true, defaultValue: {} }) as Record<string, StepQa>;

  return { key, intro: t(`agentxSteps.${key}.intro`, { defaultValue: '' }), qa: Object.values(qa) };
}

/** 一句话是不是在问某个推荐问题:按词(中文按字)重合度粗配,够一半就算 */
export function matchQa(text: string, qa: StepQa[]): StepQa | undefined {
  const toks = (s: string) => {
    const lower = s.toLowerCase();

    return /\p{Script=Han}/u.test(lower)
      ? [...new Set(lower.replace(/\P{Script=Han}/gu, ''))]
      : [...new Set(lower.split(/[^a-z0-9]+/).filter(w => w.length > 2))];
  };
  const mine = new Set(toks(text));
  let best: StepQa | undefined;
  let score = 0;
  for (const x of qa) {
    const theirs = toks(x.q);
    if (!theirs.length)
      continue;
    const hit = theirs.filter(w => mine.has(w)).length / theirs.length;
    if (hit > score) {
      score = hit;
      best = x;
    }
  }

  return score >= 0.5 ? best : undefined;
}

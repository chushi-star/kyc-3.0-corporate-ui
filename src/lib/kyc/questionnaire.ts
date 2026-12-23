/*
  行业问卷(A3.2 Additional onboarding checklist)。12-23 定:换成 6 组,按客户选的 L2 行业码触发(data.ts 的 IND_CK),
  题目原文照 Lark《公司开户问卷：所有行业必答与按行业触发》(合规清单第 632 版),与 demo9 一致。
  所有公司客户都答的 10 题不在这里，在业务画像里。原来的 FI 大问卷、Web3、进出口三组已停用(见 git 历史)。
  题目:id | q 题干 | t 类型 | o 选项 | x 追问(when = 触发值 / 数组 / 函数,'any' 常显)| up 佐证材料 | opt 选填
       | if 依赖同板块其他题 | excl 互斥选项 | max 最多选几项
  t:yna(Yes/No/N/A) yn multi single freq text ta num pct years date countries fields(o=[[label,类型,后缀]])
    mix(两项合计 100%) up(上传) upby(按 dep 题所选项逐项上传) info
  字段 key 由 `qk(问卷, 路径)` 拼出,如 `q_fi_s0_type`,与其他字段一起平铺在 `f` 上。
*/
import type { Fields, KycState } from './types';

export type QType = 'yna' | 'yn' | 'multi' | 'single' | 'freq' | 'text' | 'ta' | 'num' | 'pct' | 'years' | 'date' | 'countries' | 'fields' | 'mix' | 'up' | 'upby' | 'info';
export type When = string | string[] | ((v: unknown) => boolean);

export interface Question {
  id: string;
  q: string;
  t?: QType;
  o?: any[];
  x?: Question[];
  when?: When;
  up?: string;
  sub?: string;
  ph?: string;
  opt?: number;
  if?: [string, string];
  excl?: string;
  max?: number;
  /** upby:按哪一题的选项逐项上传 */
  dep?: string;
  /** upby:[选项, 要传的文件…] */
  m?: string[][];
  /** upby:依赖题没选时的提示 */
  none?: string;
}
export interface QSection { t: string; v?: string; qs: Question[] }
export interface QDoc { id: string; t: string; items: string[] }
export interface Questionnaire {
  t: string;
  /** 抬头下的来源说明;12-23 起不显示，留空 */
  src?: string;
  /** 编号风格:sq = 板块.题号,q = 板块内连续题号,flat = 不分板块、全卷连续题号 */
  num: string;
  intro?: string;
  /** 先选适用板块(Web3) */
  pick?: { id: string; q: string; o: [string, string][] };
  sec: QSection[];
  /** 按已答内容收窄板块(FI 自用只需部分板块) */
  scope?: (f: Fields) => number[] | null;
  docs?: QDoc[];
}

export const YNA: [string, string][] = [['yes', 'Yes'], ['no', 'No'], ['na', 'N/A']];
export const YN: [string, string][] = [['yes', 'Yes'], ['no', 'No']];
// 12-23:制裁 / MetaComp 禁止辖区(Appendix 1.5),挖矿问卷第 3 题下列出，与业务画像同一份名单
const SANC_T = 'North Korea (DPRK), Iran, Cuba, Crimea region of Ukraine, Donetsk / Luhansk covered regions, Russia, Belarus, Central African Republic, DR Congo, Libya, Haiti, Somalia, South Sudan, Sudan, Yemen';
const QN_FILE = 'PDF, JPG or PNG · up to 10 MB';
const one = (qs: Question[]): QSection[] => [{ t: '', qs }];
export const QN: Record<string, Questionnaire> = {
  dig: { t: 'E-Commerce, Livestreaming, Gaming and Digital Services Questionnaire', num: 'flat', sec: one([
    { id: 'app', q: 'Is there an app published on Google Play/Appstore?', t: 'yna', x: [{ id: 'where', q: 'Where is the platform on?', when: 'no' }] },
    { id: 'payout', q: 'Does the platform facilitate payouts to users, creators, streamers or merchants?', t: 'yna', x: [{ id: 'rail', q: 'Will they be using fiat or crypto?', t: 'multi', o: ['Fiat', 'Crypto'], when: 'yes' }] },
    { id: 'p2p', q: 'Does the platform support user-to-user transfers?', t: 'yna' },
    { id: 'gift', q: 'Does the platform use virtual gift, credits, points or tokens?', t: 'yna', x: [{ id: 'flow', q: 'Describe the flow of funds through the platform.', t: 'ta', when: 'yes' }] },
    // 原文「If yes, for above, can virtual gift/assets be cashed out?」:上一题选 Yes 才出现
    { id: 'cashout', q: 'Can virtual gift/assets be cashed out?', t: 'yna', if: ['gift', 'yes'], x: [{ id: 'flow', q: 'Describe the flow of funds through the platform (is it users directly to KOL or platform will facilitate payments).', t: 'ta', when: 'yes' }] },
    { id: 'idv', q: 'Is identity verification conducted on your end users or your customers/service providers?', t: 'yna' },
    { id: 'screen', q: 'Are sanctions or watchlist screening checks performed against end users or customers/service providers?', t: 'yna' },
    { id: 'illegal', q: 'Does the platform prohibit the sale of illegal, counterfeit, or otherwise prohibited goods/services?', t: 'yna' },
    { id: 'restricted', q: 'Does the platform permit the sale of any regulated, restricted, or age-restricted goods/services?', t: 'yna' },
    { id: 'mod', q: 'Does the platform have content moderation or Trust & Safety controls?', t: 'yna', x: [{ id: 'doc', q: 'Community guidelines', t: 'up', sub: QN_FILE, when: 'yes' }] },
    { id: 'fraud', q: 'Does the platform monitor for fraud, scams or suspicious activities?', t: 'yna' },
    { id: 'ip', q: 'Does the platform have IP/copyright infringement policy?', t: 'yna', x: [{ id: 'doc', q: 'IP/copyright infringement policy', t: 'up', sub: QN_FILE, when: 'yes' }] },
  ]) },
  rob: { t: 'Robotics Questionnaire', num: 'flat', sec: one([
    { id: 'mil', q: 'Is your product provided to customers involved in military or policing work?', t: 'yna' },
    { id: 'dual', q: 'Do any of your products fall under dual use goods?', t: 'yna' },
  ]) },
  com: { t: 'Commodity Trading Questionnaire', num: 'flat', sec: one([
    { id: 'goods', q: 'What commodities do you trade in?', t: 'ta', ph: 'List the commodities' },
    { id: 'lc', q: 'Do you use letters of credit, guarantees, or prepayment facilities?', t: 'yna', x: [{ id: 'bank', q: 'Name of bank issuing or confirming them', when: 'yes' }] },
  ]) },
  fi: { t: 'Financial Institution & Payment Service Providers Questionnaire', num: 'flat', sec: one([
    { id: 'cust', q: 'Please provide the type of customers that you have business dealing with. (Select all that apply)', t: 'multi', o: ['Individual', 'Corporate', 'Partnership', 'Trust/Legal arrangement', 'Financial Institutions', 'Other'], x: [{ id: 'other', q: 'Please specify', when: 'Other' }] },
    { id: 'exam', q: 'Has your company received any regulatory examinations or inspections over the last three years?', t: 'yna', x: [{ id: 'detail', q: 'Please explain', t: 'ta', when: 'yes' }] },
    { id: 'exit', q: 'Have you ever been exited or suspended by your partner bank? If yes, please provide details of the bank and the reason for exit or suspension.', t: 'yna', x: [{ id: 'detail', q: 'Please explain', t: 'ta', when: 'yes' }] },
    { id: 'train', q: 'Do you conduct regular AML/CTF (and Anti-Bribery & Corruption) awareness training provided to new and existing staff?', t: 'yna', x: [{ id: 'freq', q: 'Frequency for conducting the training', when: 'yes' }, { id: 'why', q: 'Please explain why training was not conducted', t: 'ta', when: 'no' }] },
    { id: 'incident', q: 'Have there been any significant data incidents in the last three years? If yes, please provide details.', t: 'yna', x: [{ id: 'detail', q: 'Please explain', t: 'ta', when: 'yes' }] },
    { id: 'retain', q: 'Does your company have a policy for retaining customer identity records and transaction records? If yes, how long is the retention period?', t: 'yna', x: [{ id: 'period', q: 'Retention period', when: 'yes' }] },
    { id: 'breach', q: 'Does your company have a data breach notification / reporting process?', t: 'yna', x: [{ id: 'detail', q: 'Please explain', t: 'ta', when: 'yes' }] },
    { id: 'audit', q: 'Does your company have an internal audit function, or engage an independent third party, to assess AML/CTF program on a regular basis?', t: 'yna' },
    { id: 'amlAudit', q: 'Has your company undergone an independent AML audit within the past 12 months? If yes, please provide the date, and details of any material findings and corrective action plans, including any outstanding items.', t: 'yna', x: [{ id: 'detail', q: 'Please explain', t: 'ta', when: 'yes' }] },
    { id: 'sof', q: 'How do you verify source of funds for purchases?', t: 'ta' },
  ]), docs: [
    // 附录 Supporting Documents;12-18(D-47)牌照仍单独一格，共三格
    { id: 'docAml', t: 'AML/CTF Programme', items: ['AML/CTF policy and procedures, including KYC, EDD, KYC refresh, employee due diligence and training, transaction monitoring, SAR/STR, sanctions, and PEP handling', 'Structure, position title and location of all department heads in Risk and Compliance functions (including CVs of key staff)', 'Details of any material outsourcing, particularly with respect to Risk or Compliance functions'] },
    { id: 'docLic', t: 'Regulatory licences or registrations', items: ['Copies of all regulatory licences or registrations'] },
    { id: 'docRisk', t: 'Risk Management & Governance', items: ['Anti-Bribery & Corruption policy and procedures', 'FATCA & CRS-related policy and procedures', 'Risk register', 'Customer complaint handling policy and procedures', 'Information security policy, including PCI-DSS certificate (where applicable)', 'Fraud risk policy and procedures (including any investigations policy and procedures)', 'Breach reporting policy and procedures', 'Privacy policy and name of Privacy Officer (or equivalent)', 'Data retention policy and procedures', 'Data security policy and procedures', 'Information on any internal Quality Control / Quality Assurance or audit functions'] },
  ] },
  mine: { t: 'Cryptocurrency Mining Questionnaire', num: 'flat', sec: one([
    { id: 'site', q: 'Where are your mining facility(ies) located?', t: 'ta' },
    { id: 'pool', q: 'If you use a mining pool, which one and where are payouts sent?', t: 'ta' },
    { id: 'jur', q: 'Are any of your suppliers or customers from the below jurisdictions?', t: 'yna', x: [{ id: 'list', q: SANC_T, t: 'info', when: 'any' }, { id: 'detail', q: 'Please explain', t: 'ta', when: 'yes' }] },
    { id: 'evid', q: 'Please provide evidence of source of funds for your business model', t: 'up', sub: 'Contracts, bank statements or wallet proof (3 months)' },
  ]) },
  dax: { t: 'Digital Assets Questionnaire', num: 'flat', sec: one([
    { id: 'assets', q: 'What assets do you tokenize?', t: 'ta' },
    { id: 'claims', q: 'What claims do token holders have?', t: 'ta' },
    { id: 'recon', q: 'How and how often are tokens reconciled to assets?', t: 'ta' },
  ]) },
};

export const qk = (n: string, path: string) => `q_${n}_${path}`;
export function qHit(v: unknown, when: When | undefined): boolean {
  if (typeof when === 'function')
    return when(v);
  if (Array.isArray(when))
    return when.some(w => qHit(v, w));

  return when === 'any' || (Array.isArray(v) ? v.includes(when) : v === when);
}
/** 条件题(if):所依赖的选项未选中时隐藏 */
export const qOff = (s: KycState, n: string, q: Question, p: string) => !!q.if && !qHit(s.f[qk(n, p.replace(/[^_]+$/, q.if[0]))], q.if[1]);

/** 当前可见的板块(保留原编号) */
export function qSecs(s: KycState, n: string): [QSection, number][] {
  const Q = QN[n];
  const f = s.f;
  if (Q.pick) {
    const on: string[] = f[qk(n, Q.pick.id)] || [];

    return Q.sec.map((x, i) => [x, i] as [QSection, number]).filter(([x]) => on.includes(x.v!));
  }
  const sc = Q.scope?.(f);

  return Q.sec.map((x, i) => [x, i] as [QSection, number]).filter(([, i]) => !sc || sc.includes(i));
}

/** 递归收集必填字段 */
export function qReq(s: KycState, n: string): string[] {
  const Q = QN[n];
  const f = s.f;
  const r: string[] = [];
  if (!Q)
    return r;
  const walk = (q: Question, p: string, opt?: number) => {
    const k = qk(n, p);
    if (qOff(s, n, q, p))
      return;
    const o = opt || q.opt;
    if (q.t === 'fields' || q.t === 'mix') {
      q.o!.forEach((_, i) => {
        if (!o)
          r.push(`${k}_${i}`);
      });
    }
    else if (q.t === 'upby') {
      const on: string[] = f[qk(n, p.replace(/[^_]+$/, q.dep!))] || [];
      q.m!.forEach((m, i) => {
        if (!o && on.includes(m[0]))
          r.push(`${k}_${i}`);
      });
    }
    else if (q.t !== 'info' && !o) {
      r.push(k);
    }
    if (q.up && !o)
      r.push(`${k}_up`);
    (q.x || []).forEach((x) => {
      if (qHit(f[k], x.when))
        walk(x, `${p}_${x.id}`, o);
    });
  };
  if (Q.pick)
    r.push(qk(n, Q.pick.id));
  qSecs(s, n).forEach(([sec, si]) => sec.qs.forEach(q => walk(q, `s${si}_${q.id}`)));
  (Q.docs || []).forEach(d => r.push(qk(n, d.id)));
  r.push(qk(n, 'declOk'));

  return r;
}

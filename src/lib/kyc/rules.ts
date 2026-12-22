/*
  企业 KYC 的业务规则,逐条移植自 demo9(只保留企业线;个人线、App 形态已删)。
  全部是 `(s: KycState, …) => 结果` 的纯函数,读状态不改状态;要改状态的在 `mutations.ts`。
  注释沿用 demo 原文,规则编号(A1.x / A2.x / BR-xx / D-xx)对应 Rulebook 与评审记录。
*/
import type { IndustryL2, InvBasis, Role } from './data';
import type { Fields, KycState, Person } from './types';
import { AI_COR, AI_NONE, IND_CK, IND_TREE, INDUSTRIES, RAQ, RAQ_PASS, RESTRICT, SERVICES } from './data';
import { QN, qk, qReq, qSecs } from './questionnaire';
import { freshState } from './types';

/* ---------------- 通用 ---------------- */

export const empty = (v: unknown): boolean => v == null || v === '' || v === false || (Array.isArray(v) && !v.length);

/** 原生日期框存 YYYY-MM-DD;兼容旧数据的 DD/MM/YYYY */
export function parseD(s: unknown): Date | null {
  const str = typeof s === 'string' ? s : '';
  const i = /^(\d{4})-(\d{2})-(\d{2})$/.exec(str);
  if (i)
    return new Date(+i[1], +i[2] - 1, +i[3]);
  const m = /^(\d{1,2})\/(\d{1,2})\/(\d{4})$/.exec(str);

  return m ? new Date(+m[3], +m[2] - 1, +m[1]) : null;
}
export const monthsFromNow = (d: Date) => (d.getTime() - Date.now()) / (1000 * 60 * 60 * 24 * 30.44);
export const ageOf = (d: Date) => (Date.now() - d.getTime()) / (1000 * 60 * 60 * 24 * 365.25);

/* ---------------- 本期上线开关(12-14 决定) ---------------- */

/**
 * 香港 Hub 本期不触发:判定逻辑照常保留,但统一按 `MC SG` 走。
 * 香港牌照下来后改回 `true`,`hkOnly` 相关的豁免(地址证明、活体)自动恢复。
 */
export const HK_HUB_LIVE = false;
/**
 * iAM Smart 本期不上线:入口与文案保留,但香港居民只收护照。
 * 对接完成后改回 `true`,`govId` 会重新给出 iAM Smart。
 */
export const IAM_SMART_LIVE = false;

/* ---------------- 公司基本面 ---------------- */

/** 企业的「所在地」= 注册国 */
export const home = (s: KycState): string => s.f.coi ?? '';
// 行业只收两级:industry 存 L1(V10)、industryL2 存 L2(V10.01);IND_TREE 不再带 L3
export const industry = (s: KycState) => INDUSTRIES.find(i => i.v === String(s.f.industry ?? '').slice(0, 3));
export const indL2 = (s: KycState): IndustryL2 | undefined => (IND_TREE[s.f.industry] ?? []).find(x => x[0] === s.f.industryL2);
/** V99(Other industry)或 L2 .99(Other):需 Please specify */
export function indOther(s: KycState): boolean {
  const it = industry(s);
  const l2 = indL2(s);

  return !!(it?.other || (l2 && l2[0].endsWith('.99')));
}
/** A3.2:命中 L1 或 L2 时清单多一项行业问卷;not = 该 L1 下不触发问卷的 L2 */
export const indCk = (s: KycState) => IND_CK.find(c => (c.m === s.f.industry || c.m === s.f.industryL2) && c.not !== s.f.industryL2);
export const isListed = (s: KycState) => s.f.listed === 'yes' && !!s.f.exchange;
/** 注册地不支持的服务直接不展示 */
export const restricted = (s: KycState, v: string) => (RESTRICT[home(s)] ?? []).includes(v);

/* ---------------- 产品与服务 ---------------- */

// 两条触发规则按服务属性判,不按卡片名枚举:w = 理财投资性质 -> 合格投资者认证;c = 加密资产性质 -> DPT 风险认知评估
const svcAttr = (l: string[], a: 'w' | 'c') => l.some(v => !!SERVICES.find(x => x.v === v)?.[a]);
export const needRaq = (s: KycState, l: string[] = s.services) => svcAttr(l, 'c');
export const needInv = (s: KycState, l: string[] = s.services) => svcAttr(l, 'w');

/** 改动会丢掉的东西,界面按 kind 翻译成一句话 */
export type LossItem
  = | { kind: 'services'; names: string[] }
    | { kind: 'raqAnswers' }
    | { kind: 'investorDeclaration' }
    | { kind: 'file'; name: string }
    | { kind: 'companyDetails'; name: string }
    | { kind: 'people'; count: number }
    | { kind: 'owners'; uec: boolean; names: string[] };

/*
  取消一个服务会连带清掉为它提供的东西。原来是静默执行的 ——
  用户在服务页点一下,已传的工资单就没了,而且没有任何提示。
*/
export function svcLoss(s: KycState, v: string): LossItem[] {
  const next = s.services.filter(x => x !== v);
  const f = s.f;
  const r: LossItem[] = [];
  if (needRaq(s) && !needRaq(s, next) && RAQ.some(q => f[q[0]] != null))
    r.push({ kind: 'raqAnswers' });
  if (needInv(s) && !needInv(s, next)) {
    if (f.invBasis)
      r.push({ kind: 'investorDeclaration' });
    const fs = s.files.invProof ?? [];
    if (fs.length)
      fs.forEach(x => r.push({ kind: 'file', name: x.n }));
    else if (f.invProof)
      r.push({ kind: 'file', name: String(f.invProof) });
  }

  return r;
}

/*
  规矩 3 · 破坏性改动必须先告知:改注册国 / 上市状态 / 所有权声明都会清掉客户已经填好的东西。
  先逐条列出将失去什么,客户确认后才执行,执行完回到第一个未完成的步骤重做。
*/
export type ResetKind = 'coi' | 'listed' | 'listcoParent' | 'noUbo';

export function resetLoss(s: KycState, kind: ResetKind): LossItem[] {
  const f = s.f;
  const r: LossItem[] = [];
  const lossSvc = () => {
    if (s.services.length)
      r.push({ kind: 'services', names: [...s.services] });
    [...new Map(s.services.flatMap(v => svcLoss(s, v)).map(x => [JSON.stringify(x), x])).values()].forEach(x => r.push(x));
  };
  const lossDocs = () => Object.keys(f).filter(k => k.startsWith('doc_') && f[k]).forEach(k => r.push({ kind: 'file', name: String(f[k]) }));
  if (kind === 'coi') {
    if (f.coName)
      r.push({ kind: 'companyDetails', name: String(f.coName) });
    lossDocs();
    lossSvc();
  }
  if (kind === 'listed') {
    if (f.coName)
      r.push({ kind: 'companyDetails', name: String(f.coName) });
    lossDocs();
    const o = s.people.filter(x => !x.me);
    if (o.length)
      r.push({ kind: 'people', count: o.length });
    lossSvc();
  }
  if (kind === 'listcoParent' || kind === 'noUbo') {
    const o = s.people.filter(x => x.roles.some(y => y === 'ubo' || y === 'uec'));
    if (o.length)
      r.push({ kind: 'owners', uec: !!f.noUbo, names: o.map(x => x.name) });
    // 12-22:「50% 及以上由上市公司持有」不影响公司文件,已传的保留;只有原先申报了 UEC 时才去掉 UEC 声明表
    (kind === 'noUbo' ? ['own', 'uec'] : ['uec']).forEach((id) => {
      if (f[`doc_${id}`])
        r.push({ kind: 'file', name: String(f[`doc_${id}`]) });
    });
  }

  return r;
}

/* ---------------- 追加服务(认证通过后) ---------------- */

// 开户时已选过的服务不再提供;只收集新服务需要、开户时还没填过的信息
export const addAvail = (s: KycState) => SERVICES.filter(x => !restricted(s, x.v) && !s.services.includes(x.v) && !s.add.sub.includes(x.v));
export const addNeedRaq = (s: KycState) => needRaq(s, s.add.sel) && !needRaq(s);
export const addNeedInv = (s: KycState) => needInv(s, s.add.sel) && !needInv(s);

/* ---------------- Onboarding Hub(A1.9)与可提供产品(BR-20) ---------------- */

export function hubsFor(s: KycState, l: string[]): string[] {
  // D-13:Hub 也按加密资产属性判,与 RAA / DPT 协议同一口径
  // 12-14:HK_HUB_LIVE 为 false 时一律落 MC SG(本期不触发香港 Hub)
  const r = [(needRaq(s, l) || !HK_HUB_LIVE) ? 'MC SG' : (home(s) === 'SG' ? 'MC SG' : 'MC HK')];
  if (needInv(s, l))
    r.push('ALF SG');

  return r;
}
export const hubs = (s: KycState) => hubsFor(s, s.services);
export const hub = (s: KycState) => hubs(s).join(' · ');
/** 仅 HK Hub 时适用 HK Hub 的 Mandatory 列 */
export const hkOnly = (s: KycState) => hubs(s).join() === 'MC HK';
/** 审批前 = 客户申请的服务;审批后 = CRRM 定的可提供清单 */
export const offered = (s: KycState) => s.offered ?? s.services;
export const notOffered = (s: KycState) => s.offered ? s.services.filter(v => !s.offered!.includes(v)) : [];
export const crrmHigh = (s: KycState) => s.crrm === 'high';
/** demo:低 / 中风险全给;高风险按 A1.12 限掉 Token-based Wealth,演示「签了却开不了的产品」 */
export const crrmOffer = (s: KycState) => crrmHigh(s) ? s.services.filter(v => v !== 'twealth') : [...s.services];

/* ---------------- 身份(填表人本人的核验) ---------------- */

/** 企业:证件地区按本人国籍,没有就按注册国 */
export function idRegion(s: KycState): string {
  const f = s.f;
  const nat = f.nationality || f.coi;

  return [f.coi, nat].includes('SG') ? 'SG' : [f.coi, nat].includes('HK') ? 'HK' : nat;
}
/** 政府来源授权:免活体,字段只读 */
export const isGov = (s: KycState) => ['singpass', 'iamsmart'].includes(s.f.idType);
export const idSides = (s: KycState) => s.f.idType === 'id' ? ['front', 'back'] : ['front'];
/** 本地区可用的数字身份 */
export function govId(s: KycState): [string, string] | null {
  const rg = idRegion(s);

  // 12-14:iAM Smart 本期不上线,香港居民只收护照
  return rg === 'SG' ? ['singpass', 'Singpass'] : (rg === 'HK' && IAM_SMART_LIVE) ? ['iamsmart', 'iAM Smart'] : null;
}

/* ---------------- 任务清单(A2.2.1 / A2.3.1 + A3 / A3.5 / A4) ---------------- */

export interface Task {
  id: string;
  /** 分钟数(清单里的预计耗时) */
  m: number;
  /** 晚交项:不拦提交,提交后转成补充资料 */
  late?: number;
}

export function tasks(s: KycState): Task[] {
  return [
    { id: 'company', m: 1 },
    ...(isListed(s) ? [] : [{ id: 'docs', m: 3 }]),
    { id: 'people', m: 2 },
    { id: 'business', m: 2 },
    /* 12-18（D-41）：行业问卷必须在提交前完成，不再标可晚交 —— 会上（11-18）定的口径，Demo 9 一致。
       late 机制本身留着（两段式提交 D-062 仍在），只是现在没有任务用它。 */
    ...(indCk(s) ? [{ id: 'indck', m: 3 }] : []),
    ...(s.services.length ? [{ id: 'service', m: 2 }] : []),
    ...(s.partner ? [{ id: 'partner', m: 2 }] : []),
    { id: 'tax', m: 1 },
    { id: 'declare', m: 1 },
  ];
}

export const tOk = (s: KycState, t: Task) => !!s.done[t.id];
/** 两段式提交(D-062):行业问卷的材料允许晚交,不把整份申请扣在这一项上 */
export const tGate = (s: KycState, t: Task) => tOk(s, t) || !!t.late;
export const lateLeft = (s: KycState) => tasks(s).filter(t => t.late && !tOk(s, t));
/** 附加项(由所选服务带出来的)打标 */
export const ADDON = new Set(['service']);
// Service requirements 与协议不在预填范围内(裁决 D-11):替客户答题 / 勾同意,责任立不住
export const NO_PREFILL = new Set(['service', 'declare']);
export const preOk = (s: KycState, t: Task) => !NO_PREFILL.has(t.id) && !s.done[t.id] && !!s.pre[t.id] && required(s, t.id).every(k => !empty(s.f[k]));

/* ---------------- 协议(提交前签,11.11 评审 #3) ---------------- */

export interface Agreement { id: string; hub: string; kind: 'client' | 'dpt' | 'partner'; v: string; file: string }

const agrFile = (t: string) => `${t.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')}.pdf`;

/** 清单由 AgentX KYC 按服务 + Onboarding Hub 分到的主体(A1.9)列出,正文由 CRRM 下发;demo 用本地示例 */
/* 12-18（D-42）：清单按客户申请的服务算,不按审批后可提供的产品重算 ——
   协议是提交前签的,那时还没有审批结果;改服务只补签新增的那几份。 */
export function agreements(s: KycState): Agreement[] {
  const l = s.services;
  const r: Agreement[] = hubsFor(s, l).map(h => ({ id: `ag_${h.replace(/\s+/g, '').toLowerCase()}`, hub: h, kind: 'client', v: 'v4.2 · 01 Oct 2026', file: agrFile(`Client Agreement ${h}`) }));
  if (needRaq(s, l))
    r.push({ id: 'ag_dpt', hub: 'DPT', kind: 'dpt', v: 'v2.1 · 15 Sep 2026', file: agrFile('DPT Service Agreement') });
  if (s.partner)
    r.push({ id: 'ag_partner', hub: 'Partner', kind: 'partner', v: 'v1.3 · 20 Aug 2026', file: agrFile('Channel Partner Agreement') });

  return r;
}

/** 协议逐份都同意了才算签完(BR-20)。demo 的「我已阅读并同意以上协议」总声明已去掉:逐份点「同意」本身就是确认,再勾一次是重复 */
export function agrDone(s: KycState): boolean {
  const a = agreements(s);

  return !!a.length && a.every(x => s.f[x.id]);
}

/* ---------------- 公司文件(A2.2.1,非上市) ---------------- */

export const coiOk = (s: KycState) => !!(s.f.coFromReg || s.f.doc_coi);

export interface DocSlot { id: string; opts?: string[] }

/** 每格按优先顺序任一即可 */
/* 12-18（D-46）：注册证书只有新加坡(BizFile,含 Corppass 取回的)才列明股东与董事,
   才能充当股权证明 / 董事证明;其他国家的注册证书没有这些内容,不进这两格的可选项。 */
const coiLists = (s: KycState) => s.f.coi === 'SG' || !!s.f.coFromCp;
const noCoi = (s: KycState, a: string[]) => coiLists(s) ? a : a.filter(x => x !== 'Certificate of Incorporation');

export function slots(s: KycState): DocSlot[] {
  const f = s.f;

  return [
    { id: 'coi' },
    /* 12-22 决定:勾了「50% 及以上由上市公司持有」只免识别 UBO,公司文件不变,股权证明照常交(任选一份) */
    { id: 'own', opts: noCoi(s, ['Certificate of Incorporation', 'Certificate of Incumbency', 'Memorandum and Articles of Association', 'Shareholder Register', 'Shareholder Structure Chart']) },
    { id: 'dir', opts: noCoi(s, ['Certificate of Incorporation', 'Certificate of Incumbency', 'Memorandum and Articles of Association', 'Director Register']) },
    /* Company status 这一格已删:良好存续 / 银行流水 / 审计报告由 CSG 自己到登记库查,不让客户交 */
    { id: 'nature', opts: ['Website with business nature', 'Declaration of business contracts', 'Business plan'] },
    ...(f.noUbo && !f.listcoParent ? [{ id: 'uec' }] : []),
  ];
}
/** Corppass 取数带回的主营活动(SSIC),有就是业务性质的现成来源 */
export const cpNature = (s: KycState) => s.f.coFromCp && s.f.ssic ? `SSIC ${s.f.ssic} · ${s.f.ssicName}` : '';
export const slotType = (s: KycState, d: DocSlot) => d.opts ? (s.f[`dt_${d.id}`] || d.opts[0]) as string : null;
export function slotOk(s: KycState, d: DocSlot): boolean {
  const f = s.f;
  const t = slotType(s, d);
  if (d.id === 'coi' || t === 'Certificate of Incorporation')
    return coiOk(s);
  // 登记库已经告诉我们这家公司做什么,就不再让客户再交一份证明同一件事的文件
  if (d.id === 'nature' && cpNature(s))
    return true;
  if (t === 'Website with business nature')
    return !!f.website;

  return !!f[`doc_${d.id}`];
}

/* ---------------- 合格投资者(选填,11.11 评审 #4) ---------------- */

export const invBasis = (): InvBasis[] => [...AI_COR, AI_NONE];
export const aiPath = (s: KycState) => invBasis().find(x => x.v === s.f.invBasis && x.v !== 'none');
export const aiDeclares = (s: KycState) => !!aiPath(s)?.docs?.length;
/** 没选资格条件 = 不申请,本页没有必填项 */
export function invNeed(s: KycState): string[] {
  const f = s.f;
  if (empty(f.invBasis) || f.invBasis === 'none')
    return [];
  const ai = aiDeclares(s);

  return ['invBasis', ...(ai ? ['invDocT'] : []), 'invProof', ...(ai ? ['invAck'] : [])];
}
export const invApplying = (s: KycState) => !!s.f.invBasis && s.f.invBasis !== 'none';
/** 选填项的「完成」有两种:申请了并填齐,或明确选了不申请 */
export const invDone = (s: KycState) => s.f.invBasis === 'none' || (invApplying(s) && !invNeed(s).some(k => empty(s.f[k])));

/* ---------------- DPT 风险认知评估(A3.2,7 题至少对 6 题;实际每题答对才翻页) ---------------- */

export function raqOk(s: KycState, q: (typeof RAQ)[number]): boolean {
  const v = s.f[q[0]];

  return Array.isArray(q[3]) ? Array.isArray(v) && v.length === q[3].length && q[3].every(x => v.includes(x)) : v === q[3];
}
export const raqScore = (s: KycState) => RAQ.filter(q => raqOk(s, q)).length;
export const raqAnswered = (s: KycState) => RAQ.every(q => !empty(s.f[q[0]]));
export const raqStarted = (s: KycState) => RAQ.some(q => !empty(s.f[q[0]]));
export const raqDone = (s: KycState) => raqAnswered(s) && raqScore(s) >= RAQ_PASS;

export interface SvcStep { id: 'raq' | 'inv'; done: boolean; opt?: boolean }

export function svcSteps(s: KycState, l: string[] = s.services): SvcStep[] {
  const r: SvcStep[] = [];
  if (needRaq(s, l))
    r.push({ id: 'raq', done: raqDone(s) });
  if (needInv(s, l))
    r.push({ id: 'inv', done: invDone(s), opt: true });

  return r;
}
export function addSteps(s: KycState): SvcStep[] {
  const r: SvcStep[] = [];
  if (addNeedRaq(s))
    r.push({ id: 'raq', done: raqDone(s) });
  if (addNeedInv(s))
    r.push({ id: 'inv', done: invDone(s), opt: true });

  return r;
}

/* ---------------- 关联人(A2.2.1 #12/#13/#15、A2.3.1 #16、非面对面活体) ---------------- */

export type Need = 'ID' | 'Address' | 'Liveness';

export const me = (s: KycState) => s.people.find(p => p.me);
export const designatedDirector = (s: KycState) => s.people.find(p => p.roles.includes('director'));
/*
  12-14 决定:上市公司的纯董事不再是字段上的特例 —— 姓名 / 出生日期 / 国籍 / 居住国
  与非上市公司的董事同一套必填(证件、地址证明、活体仍按 A2.3.1 免)。
  这个判定保留但恒为 false;上市董事的值年报取到就预填,取不到由客户补填。
*/
export const dirNameOnly = (_s: KycState, _p: Pick<Person, 'roles'>) => false;
/*
  12-14 决定:只担任法定代表人的人,只收身份证明 —— 姓名、出生日期、证件有效期从证件读,
  国籍、居住国家 / 地区、联系方式都不收(BR-04 收他的 ID 只为查 18 岁下限)。
  同时担任别的角色时(如法定代表人兼董事)按那个角色的口径收。
*/
export const pureLegalRep = (p: Pick<Person, 'roles'>) => p.roles.length > 0 && p.roles.every(r => r === 'legalrep');
/* 填表人本人的姓名 / 生日 / 国籍是年龄下限(A1.5 #2)、国籍判定(A1.5 #4)与名称筛查(BR-11)的输入,恒为必填 */
export function needNat(_s: KycState, p: Pick<Person, 'roles' | 'me'>): boolean {
  const r = p.roles;
  if (pureLegalRep(p))
    return false;

  // 12-14:所有董事都必填国籍,上市与非上市同一口径
  return !!p.me || r.includes('ubo') || r.includes('uec') || r.includes('director');
}
/** 12-14:全员必填出生日期(不再收「年龄」),18 岁下限按出生日期算 */
export const needDob = (_s: KycState, _p: Pick<Person, 'roles' | 'me'>) => true;
/** 居住国家 / 地区:和国籍同一口径;纯法定代表人不收。选择器同样不过滤任何国家 —— 判的就是这个值 */
export const needRes = (s: KycState, p: Pick<Person, 'roles' | 'me'>) => needNat(s, p);
/** 职位:授权签署人必填,随关联人一起提交给下游(12-14 决定) */
export const needTitle = (p: Pick<Person, 'roles'>) => p.roles.includes('signatory');
/** 不是填表人的授权签署人:自己的材料走他自己的那条链接,填表人代传不了 */
export const byLink = (p: Pick<Person, 'roles' | 'me'>) => !p.me && p.roles.includes('signatory');

export function needs(s: KycState, p: Pick<Person, 'roles'>): Need[] {
  const r = p.roles;
  const sg = !hkOnly(s);
  const n: Need[] = [];
  const add = (x: Need) => {
    if (!n.includes(x))
      n.push(x);
  };
  // 12-16 / 12-17 决定:上市与非上市同一口径(上市也识别 UBO,超出 A2.3.1 的加严)
  if (r.includes('ubo') || r.includes('uec')) {
    add('ID');
    if (sg)
      add('Address');
  }
  if (r.includes('signatory')) {
    add('ID');
    add('Liveness');
    if (sg)
      add('Address');
  }
  // BR-04 第 2 行:只为查年龄收 ID,谁算法定代表人按法律定义
  if (r.includes('legalrep'))
    add('ID');

  return n;
}
/*
  12-14 决定:邮箱与手机号只收授权签署人的 —— 董事、UBO / UEC、法定代表人都不收。
  签署人一定要留 —— 不是填表人时验证链接发给他本人。
*/
export const needContact = (_s: KycState, p: Pick<Person, 'roles' | 'me'>) => p.roles.includes('signatory');
export const needAuthLetter = (p: Pick<Person, 'roles'>) => p.roles.includes('signatory') && !p.roles.includes('director') && !p.roles.includes('ubo');
/* BR-07 · company contact:公司另收一位联系人的邮箱与手机号;申报的授权签署人就是联系人时不另填 */
export const ccAs = (s: KycState) => s.people.find(p => p.roles.includes('signatory') && needContact(s, p));
export const ccReuse = (s: KycState) => s.f.ccSame !== false && !!ccAs(s);
export const ccReq = (s: KycState) => ccReuse(s) ? [] : ['ccFirst', 'ccLast', 'ccEmail', 'ccPhone'];

export const pKey = (p: Pick<Person, 'id'>, x: Need) => `${x === 'ID' ? 'pid_' : 'ppoa_'}${p.id}`;

/* 董事证件只要一位,哪一位由客户决定(12-17 起上市公司同样先收,超出 A2.3.1 的加严):
   所以董事卡片上的证件是「可选上传位」,不进 needs();至少有一位交了就算满足(dirIdOk)。 */
export const dirIdGot = (s: KycState, p: Pick<Person, 'id' | 'me'>) => p.me ? !!(s.f.pid_me || s.done.identity) : !!s.f[pKey(p, 'ID')];
export const dirIdOpt = (s: KycState, p: Pick<Person, 'id' | 'roles'>) => p.roles.includes('director') && !needs(s, p).includes('ID');
/** 12-17:上市申报 UEC 时没有公司文件模块,UEC 声明表收在 UEC 本人的卡片上(模板同非上市);材料须知那一行传过就算 */
/* 12-18 决定（D-52）：UEC 声明表整单一份,不是每位 UEC 一份。
   上市公司没有公司文件模块,这一份收在第一位 UEC 的卡片上,字段用整单共用的 doc_uec。 */
export const uecFormOnCard = (s: KycState, p: Pick<Person, 'roles' | 'id'>) => isListed(s) && !!s.f.noUbo && p.roles.includes('uec') && s.people.find(x => x.roles.includes('uec'))?.id === p.id;
export const dirIdOk = (s: KycState) => s.people.some(p => p.roles.includes('director') && (p.me || dirIdGot(s, p)));

/** 每项要求的已提供材料:[要求, 已提供内容 | null] */
export function pDocs(s: KycState, p: Person): [Need, string | null][] {
  const f = s.f;

  return needs(s, p).map((x) => {
    let val: string | null = null;
    if (p.me) {
      if (x === 'ID')
        val = f.pid_me || null;
      if (x === 'Liveness' && s.done.identity)
        val = 'passed';
      if (x === 'Address')
        val = f.mePoa || null;
    }
    else if (byLink(p)) {
      val = p.inv === 'done' ? 'byLink' : null;
    }
    else if (x !== 'Liveness') {
      val = f[pKey(p, x)] || null;
    }

    return [x, val];
  });
}
/** 提取出来的 UBO 没走过抽屉,必填项要在列表这一层再查一遍 */
export type PersonField = 'name' | 'dob' | 'dobUnder18' | 'nat' | 'res' | 'title' | 'own' | 'idExp';
export function pMissing(s: KycState, p: Person): PersonField[] {
  const r: PersonField[] = [];
  const d = parseD(p.dob);
  if (!p.name || p.name === 'You')
    r.push('name');
  if (needDob(s, p) && !d)
    r.push('dob');
  // A1.5 #2:未满 18 岁就地拦下(不置为不受理),所以也算这个人「还缺一项」
  else if (d && ageOf(d) < 18)
    r.push('dobUnder18');
  if (needNat(s, p) && !p.nat)
    r.push('nat');
  if (needRes(s, p) && !p.res)
    r.push('res');
  if (needTitle(p) && !p.title)
    r.push('title');
  if (p.roles.includes('ubo') && !(+p.own >= 25))
    r.push('own');
  // 证件有效期:凡是交了(或要交)身份证明的都必填;本人的记在 f.idExpiry,不在这里
  if ((needs(s, p).includes('ID') || (dirIdOpt(s, p) && dirIdGot(s, p))) && !byLink(p) && !p.me && !parseD(p.idExp))
    r.push('idExp');

  return r;
}
export type PersonStatus = 'todo' | 'none' | 'verified';
export function personStatus(s: KycState, p: Person): PersonStatus {
  const n = needs(s, p);
  if (pMissing(s, p).length)
    return 'todo';
  if (!n.length)
    return 'none';
  if (byLink(p))
    return p.inv === 'done' ? 'verified' : 'todo';
  if (p.me)
    return pDocs(s, p).every(d => d[1]) ? 'verified' : 'todo';

  return pDocs(s, p).every(d => d[0] === 'Liveness' || d[1]) ? 'verified' : 'todo';
}
/** 人员页顶部的要求清单 */
export type PeopleReq
  = | { k: 'ubo' | 'uec' | 'uboExempt'; ok: boolean }
    | { k: 'director'; ok: boolean }
    | { k: 'signatory'; ok: boolean }
    | { k: 'incomplete'; n: number; ok: false };
export function peopleReq(s: KycState): PeopleReq[] {
  const P = s.people;
  const f = s.f;
  const r: PeopleReq[] = [];
  // 12-16 / 12-17:上市与非上市同一套硬要求(上市没有「母公司上市」这一项,listcoParent 恒为空)
  r.push(f.listcoParent
    ? { k: 'uboExempt', ok: true }
    : f.noUbo
      ? { k: 'uec', ok: P.some(p => p.roles.includes('uec')) }
      : { k: 'ubo', ok: P.some(p => p.roles.includes('ubo')) });
  // 至少一位董事交了证件(哪一位由客户决定)
  r.push({ k: 'director', ok: dirIdOk(s) });
  r.push({ k: 'signatory', ok: P.some(p => p.roles.includes('signatory')) });
  const inc = P.filter(p => pMissing(s, p).length);
  if (inc.length)
    r.push({ k: 'incomplete', n: inc.length, ok: false });

  return r;
}
/**
 * 可选角色:上市与非上市一样(12-16);UEC 只在声明无 UBO 时出现,声明了无 UBO 就没有 UBO。
 * 12-18（D-49）：勾了「50% 及以上由上市公司持有」也不再出现 UBO —— 这条路免的就是识别 UBO。
 * 12-18（D-48）：授权签署人只能是填表人本人(会上 11-18 定),别人的卡片上不出现这个角色。
 */
export function roleOpts(s: KycState, p?: Pick<Person, 'me'>): Role[] {
  const all: Role[] = ['director', 'ubo', 'uec', 'signatory', 'legalrep'];

  return all
    .filter(r => r !== 'uec' || s.f.noUbo)
    .filter(r => !(r === 'ubo' && (s.f.noUbo || s.f.listcoParent)))
    .filter(r => r !== 'signatory' || !p || !!p.me);
}

/** 本人核验要不要活体(取决于本人的角色要求) */
export function needLiveness(s: KycState): boolean {
  const m = me(s);

  return !!m && needs(s, m).includes('Liveness');
}
/** 身份认证页是否展示活体模块 */
export const liveReq = (s: KycState) => s.f.idType !== 'iamsmart' && (s.f.idType === 'singpass' || needLiveness(s));

/** 这一格的值是不是智能粘贴填的、客户还没改过(12-17) */
export const pastedField = (s: KycState, k: string) => s.f.pasteVals?.[k] != null && s.f[k] === s.f.pasteVals[k];

/* ---------------- 税务 ---------------- */

/** 地址上就有 US Indicia(注册地或主要经营地在美国):不再问「其他美国关联迹象」,直接按「有」处理(12-16) */
export const usIndicia = (s: KycState) => s.f.coi === 'US' || s.f.ppb === 'US';
/** 要不要问 `Does the company have any other US indicia?`(必答是 / 否,字段 cUsInd) */
export const askUsInd = (s: KycState) => !usIndicia(s);
/** 有美国关联迹象:地址在美国,或客户答「有」 */
export const hasUsInd = (s: KycState) => usIndicia(s) || s.f.cUsInd === 'yes';
/* ---------------- 税务居住地:可多组(12-18 D-43) ---------------- */
/** 一家公司可能在多个辖区同时构成税务居民,最多 10 组(同 Demo 9 的 MAX_TAX) */
export const MAX_TAX = 10;
export const ctaxN = (s: KycState) => Math.min(MAX_TAX, Math.max(1, Number(s.f.ctaxN) || 1));
/** 第 1 组沿用原来的 ctaxCountry / ctin,第 i 组用 ctax{i}Country / ctin{i} —— 老数据不用迁移 */
export const ctaxKeys = (i: number): [string, string] => i === 1 ? ['ctaxCountry', 'ctin'] : [`ctax${i}Country`, `ctin${i}`];
export const ctaxIdx = (s: KycState) => Array.from({ length: ctaxN(s) }, (_, i) => i + 1);
export const ctaxCountries = (s: KycState) => ctaxIdx(s).map(i => s.f[ctaxKeys(i)[0]]).filter(Boolean) as string[];
/** 12-18(D-44):注册地不在所报的税务辖区里时,要客户写一句原因(cTaxDiffReason) */
export const taxDiff = (s: KycState) => !s.f.cNoTaxRes && ctaxCountries(s).length > 0 && !!s.f.coi && !ctaxCountries(s).includes(s.f.coi);

/** 申报的税务居住地含美国(任一组即可) */
export const usTaxRes = (s: KycState) => !s.f.cNoTaxRes && ctaxCountries(s).includes('US');
/**
 * 企业的美国税表跟着申报的税务居住地走(12-17 决定,不再单问「是不是美国税务居民」,原 usEntity 下线):
 * 税务居住地含美国 → W-9;否则有美国关联迹象 → W-8BEN-E;都不是 → 不要。
 */
export const usForms = (s: KycState) => usTaxRes(s) ? ['w9'] : hasUsInd(s) ? ['w8e'] : [];

/* ---------------- 地址格式(12-18 决定) ---------------- */

/**
 * 地址按 **ISO 20022** 的结构化地址(`PostalAddress`)出格与校验,字段对应:
 * `TownName` = 城市、`CountrySubDivision` = 州 / 省、`PostCode` = 邮编、`Country` = 国家 / 地区。
 * 城市一律必填;州 / 省与邮编,该国的地址格式里有这一项就必填(带 `*`),没有就整格不显示、不校验、不上行。
 * 下面两张是例外表(没列出来的国家默认两项都有),正式版由后端按国家下发,前端不写死。
 */
export const ADDR_NO_STATE = ['SG', 'HK', 'MO', 'MC', 'VA', 'SM', 'AD', 'LI', 'GI', 'MT', 'LU', 'BH', 'QA', 'KW', 'BN', 'IS'];
export const ADDR_NO_POST = ['AO', 'AG', 'AW', 'BS', 'BZ', 'BJ', 'BW', 'BF', 'BI', 'CM', 'CF', 'KM', 'CG', 'CD', 'CK', 'CI', 'DJ', 'DM', 'GQ', 'ER', 'FJ', 'GM', 'GH', 'GD', 'GY', 'HK', 'KI', 'KP', 'LY', 'MO', 'MW', 'ML', 'MR', 'MU', 'MS', 'NR', 'NU', 'PA', 'QA', 'RW', 'KN', 'LC', 'ST', 'SC', 'SL', 'SB', 'SO', 'SR', 'SY', 'TZ', 'TL', 'TK', 'TO', 'TT', 'TV', 'UG', 'AE', 'VU', 'YE', 'ZW'];
/** 国家还没选时两格都先出,不让地址区空着 */
export const addrHasState = (c?: string) => !c || !ADDR_NO_STATE.includes(c);
export const addrHasPost = (c?: string) => !c || !ADDR_NO_POST.includes(c);
/** 注册地址按注册地判,营业地址按主要经营地判 */
export const ADDR_FIELDS = {
  reg: { state: 'regAddrState', city: 'regAddrCity', post: 'regAddrPost' },
  biz: { state: 'bizState', city: 'bizCity', post: 'bizPost' },
} as const;
/** 这个地址区在这个国家下的必填键:城市恒有,州 / 省与邮编按格式表 */
export function addrReq(which: 'reg' | 'biz', c?: string): string[] {
  const k = ADDR_FIELDS[which];

  return [...(addrHasState(c) ? [k.state] : []), k.city, ...(addrHasPost(c) ? [k.post] : [])];
}

/* ---------------- 必填 ---------------- */

export function required(s: KycState, id: string): string[] {
  const f = s.f;
  switch (id) {
    case 'basics':
      return ['coi', 'ppb', 'industry', ...(IND_TREE[f.industry] ? ['industryL2'] : []), ...(indOther(s) ? ['industryOther'] : []), 'listed', ...(f.listed === 'yes' ? ['exchange', 'ticker'] : [])];
    case 'confirm':
      return ['fullName', 'dob', 'idNo', ...(isGov(s) ? [] : ['idExpiry'])];
    case 'people':
      return [
        ...s.people.filter(p => !byLink(p)).flatMap(p => needs(s, p).filter(x => x !== 'Liveness').map(x => p.me && x === 'Address' ? 'mePoa' : pKey(p, x))),
        ...s.people.filter(p => needAuthLetter(p)).map(p => `auth_${p.id}`),
        ...(s.people.some(p => uecFormOnCard(s, p)) ? ['doc_uec'] : []),
        ...ccReq(s),
      ];
    case 'tax':
      // 美国关联迹象一问(地址在美国时不问);税表跟着税务居住地与关联迹象走(同 usForms)
      return [...(f.cNoTaxRes ? ['cNoTaxResReason'] : ctaxIdx(s).flatMap(ctaxKeys)), ...(taxDiff(s) ? ['cTaxDiffReason'] : []), ...(askUsInd(s) ? ['cUsInd'] : []), ...usForms(s)];
    case 'service':
      return [...(needRaq(s) ? RAQ.map(q => q[0]) : []), ...(needInv(s) ? invNeed(s) : [])];
    case 'addsvc':
      return [...(addNeedRaq(s) ? RAQ.map(q => q[0]) : []), ...(addNeedInv(s) ? invNeed(s) : [])];
    case 'declare':
      return agreements(s).map(a => a.id);
    case 'company':
      // 英文名、公司类型(Other 要说明)、注册地址第 1 行;营业地址与注册地址不同时再要营业地址第 1 行
      return ['regNo', 'coName', 'coNameEn', 'incDate', 'coType', ...(f.coType === 'Other' ? ['coTypeOther'] : []), ...addrReq('reg', f.coi), 'regAddr1', ...(f.bizSame === false ? [...addrReq('biz', f.ppb), 'bizAddr1'] : [])];
    case 'docs':
      // 选了「网站」的那一格缺的是网址(slotOk 认 website),报错要挂在网址框上
      return slots(s).filter(d => !slotOk(s, d)).map(d => slotType(s, d) === 'Website with business nature' ? 'website' : `doc_${d.id}`);
    case 'business':
      return ['purpose', ...((f.purpose ?? []).includes('Others') ? ['purposeOther'] : []), 'turnover', 'topJur', 'tradeAmt', 'tradeFreq', 'sof', 'sofAmt'];
    case 'indck': {
      const c = indCk(s);

      return c && QN[c.q] ? qReq(s, c.q) : [];
    }
    case 'partner':
      return ['partnerType', 'partnerClients', 'partnerReach', 'partnerJur', 'partnerAgree'];
  }

  return [];
}
/** 按必填集挑出还空着的字段 */
export const missing = (f: Fields, keys: string[]) => keys.filter(k => empty(f[k]));

/* ---------------- 顺序流程(demo8):基础信息 → 产品与服务 → 清单各项 → 复核提交 ---------------- */

export interface FlowStep {
  id: string;
  /** 路由(不带前导斜杠,同 demo 的 S.route) */
  r: string;
  m: number;
  /** 清单之前的步骤 */
  pre?: boolean;
  last?: boolean;
  task?: Task;
}

export function flow(s: KycState): FlowStep[] {
  return [
    { id: 'basics', r: 'basics', pre: true, m: 1 },
    { id: 'services', r: 'services', pre: true, m: 1 },
    // 材料须知:选完服务先看一眼要备哪些材料;本屏不收任何东西。提交之后不再出现
    ...(s.status ? [] : [{ id: 'prep', r: 'prep', pre: true, m: 0 }]),
    ...tasks(s).map(t => ({ id: t.id, r: `task/${t.id}`, m: t.m, task: t })),
    { id: 'review', r: 'review', last: true, m: 1 },
  ];
}
/** 子页(本人核验 / 风险认知评估 / Corppass 取数)归到它所属的那一格,进度不跳 */
export function stepId(route: string): string {
  if (['basics', 'services', 'prep', 'review'].includes(route))
    return route;
  if (route.startsWith('task/identity'))
    return 'people';
  const m = /^task\/([^/]+)/.exec(route);

  return m ? m[1] : '';
}
export function flowIdx(s: KycState, route: string) {
  const id = stepId(route);

  return id ? flow(s).findIndex(x => x.id === id) : -1;
}
export const stepOk = (s: KycState, x: FlowStep) => x.task ? tOk(s, x.task) : x.last ? false : !!s.done[x.id];
export function flowProg(s: KycState, route: string): number | null {
  const f = flow(s);
  const i = flowIdx(s, route);

  return i < 0 ? null : Math.round((i + 1) / f.length * 100);
}
/** 继续:回到第一个没做完的那一格 */
export const resume = (s: KycState) => flow(s).find(x => !stepOk(s, x))?.r ?? 'review';
export function nextStep(s: KycState, route: string): string {
  const f = flow(s);
  const i = flowIdx(s, route);
  // 先往后找没做完的,后面都齐了再回头捡漏
  for (let j = i + 1; j < f.length; j++) {
    if (!stepOk(s, f[j]))
      return f[j].r;
  }
  for (let j = 0; j < i; j++) {
    if (!stepOk(s, f[j]))
      return f[j].r;
  }

  return 'review';
}
export function prevStep(s: KycState, route: string): string {
  const f = flow(s);
  const i = flowIdx(s, route);

  return i > 0 ? f[i - 1].r : 'home';
}

/* ---------------- 要准备的材料(企业只剩美国税表一类) ---------------- */

export interface NeedItem { form: string; cond?: 'notUsPerson' | 'usPerson' }

/* ---------------- 材料须知(demo 的 corpNeed / qnNeed / matFixed) ---------------- */

/**
 * 材料须知里的一行。`cond` 有值 = 「视情况才需要」那一组。
 * - slot:公司文件的一格(`opts` = 任选其一的文件;注册证书已列明股东 / 董事时这一格才要 → cond)
 * - selfId / uboId / dirId / poa / auth / inv:固定的几项,文案在页面词条里
 * - irs:美国税表(只在注册地或主要营业地在美国时列,W-9 / W-8BEN-E 视纳税身份二选一)
 * - qdoc:行业问卷固定要的一组材料;qup:问卷里某一题的佐证(追问带出来的 → cond)
 */
export type MatItem
  = | { k: 'slot'; id: string; opts?: string[]; cond?: boolean }
    | { k: 'selfId' | 'uboId' | 'dirId' | 'poa' | 'auth' | 'inv'; cond?: boolean }
    | { k: 'irs'; form: string; cond?: 'usPerson' | 'notUsPerson' }
    | { k: 'qdoc'; t: string; items: string[]; cond?: boolean; key?: string }
    | { k: 'qup'; q: string; sub: string; cond?: boolean };

const COI_DOC = 'Certificate of Incorporation';
/** 这张清单只看「公司概况 + 所选服务」,不随后面交了什么而缩短(demo 的 matFixed):在一份只带这些字段的状态上算 */
const MAT_BASE = ['coi', 'ppb', 'industry', 'industryL2', 'industryOther', 'listed', 'exchange', 'ticker', 'listcoParent', 'noUbo', 'email'];

/*
  12-14 决定:材料须知的每一条都能就地上传(PRD ONB-02 1.2.1 / ONB-01 1.4.2)。
  这里给出「这一条的文件存到哪个 key」。公司文件与问卷材料直接落到它自己的槽位;
  身份证明 / 地址证明 / 授权书这几条在这一步还不知道是谁的,先进 m* 这几个暂存 key,
  由 `prepUpload` 解析出姓名后归到人名下(mutations.ts)。
*/
export function matFileKey(x: MatItem): string {
  switch (x.k) {
    case 'slot': return `doc_${x.id}`;
    case 'selfId': return 'pid_me';
    case 'uboId': return 'mUboId';
    case 'dirId': return 'mDirId';
    case 'poa': return 'mPoa';
    case 'auth': return 'mAuth';
    case 'inv': return 'invProof';
    case 'irs': return x.form;
    case 'qdoc': return x.key ?? `qdoc_${x.t}`;
    case 'qup': return `qup_${x.q.replace(/\W+/g, '').slice(0, 24)}`;
  }
}

export function materials(s: KycState): MatItem[] {
  const b = freshState();
  MAT_BASE.forEach((k) => {
    if (s.f[k] !== undefined)
      b.f[k] = s.f[k];
  });
  b.services = s.services;
  b.partner = s.partner;
  b.done = { basics: true, services: true };

  const listed = isListed(b);
  const r: MatItem[] = [];
  if (!listed) {
    slots(b).forEach((d) => {
      if (slotOk(b, d))
        return;
      // 注册证书列明了股东 / 董事(如新加坡 BizFile):这一格视情况才要;可选文件里不再重复写注册证书
      const viaCoi = !!d.opts?.includes(COI_DOC);
      r.push({ k: 'slot', id: d.id, opts: viaCoi ? d.opts?.filter(x => x !== COI_DOC) : d.opts, cond: viaCoi });
    });
  }
  // 12-17:上市申报 UEC 时也要 UEC 声明表(没有公司文件模块,传了之后归到 UEC 本人名下)
  if (listed && b.f.noUbo)
    r.push({ k: 'slot', id: 'uec' });
  r.push({ k: 'selfId' });
  // 12-16 / 12-17:上市也识别 UBO、也先收一位董事的证件
  // 12-22:勾了「50% 及以上由上市公司持有」时不识别 UBO,也就不列 UBO 证件
  if (!b.f.listcoParent)
    r.push({ k: 'uboId' });
  r.push({ k: 'dirId' });
  if (!hkOnly(b))
    r.push({ k: 'poa' });
  r.push({ k: 'auth', cond: true });
  if (needInv(b))
    r.push({ k: 'inv', cond: true });
  // 纳税身份还没答:注册地 / 主要营业地在美国才列,W-9 / W-8BEN-E 二选一
  if (usIndicia(b))
    r.push({ k: 'irs', form: 'w9', cond: 'usPerson' }, { k: 'irs', form: 'w8e', cond: 'notUsPerson' });

  // 行业问卷带出来的材料:固定要的直接列;要看问卷怎么答的标条件
  const n = indCk(b)?.q;
  const Q = n ? QN[n] : undefined;
  if (n && Q) {
    (Q.docs ?? []).forEach((d) => {
      if (empty(b.f[qk(n, d.id)]))
        r.push({ k: 'qdoc', t: d.t, items: d.items ?? [], key: qk(n, d.id) });
    });
    const seen = new Set<string>();
    const walk = (q: (typeof Q.sec)[number]['qs'][number], cond: boolean) => {
      if (q.t === 'up' && q.q && !seen.has(q.q)) {
        seen.add(q.q);
        r.push({ k: 'qup', q: q.q, sub: q.sub ?? '', cond });
      }
      (q.x ?? []).forEach(x => walk(x, true));
    };
    qSecs(b, n).forEach(([sec]) => sec.qs.forEach(q => walk(q, false)));
  }

  return r;
}
/** 新加坡非上市公司、还没走 Corppass:提示 Corppass 可以一次带回公司信息和三类公司文件 */
export const prepCorppass = (s: KycState) => s.f.coi === 'SG' && !isListed(s) && s.f.coSrc !== 'corppass';

/* ---------------- 提交后:审核状态与补充资料(PRD 11.1) ---------------- */

/** 面板用:提交之后客户看得到的那一档进度。CSG 补件与 EDD 补料都走补充资料,这里不拆内部环节 */
export type RevState = '' | 'rej' | 'ok' | 'rfi' | 'edd' | 'review';
export function revState(s: KycState): RevState {
  if (!s.status)
    return '';
  if (s.eddRes === 'rejected')
    return 'rej';
  if (s.status === 'approved')
    return 'ok';
  if (s.status === 'rfi')
    return 'rfi';

  return crrmHigh(s) && !s.eddRes ? 'edd' : 'review';
}
export type PostStep = null | 'edd' | 'eddReview' | 'rejected' | 'ready';
export function postStep(s: KycState): PostStep {
  if (!s.status || !s.crrm)
    return null;
  if (crrmHigh(s) && !s.done.sow)
    return 'edd';
  if (crrmHigh(s) && !s.eddRes)
    return 'eddReview';
  if (crrmHigh(s) && s.eddRes === 'rejected')
    return 'rejected';

  return 'ready';
}

/** 补件题型:问什么由 CRRM 下发,本端只按题型渲染 */
export type RfiType = 'text' | 'textarea' | 'number' | 'date' | 'single' | 'multi' | 'select' | 'file' | 'confirm';
export interface RfiQuestion { k: string; ty: RfiType; opts?: string[]; req?: boolean }
export interface Rfi { id: string; late?: boolean; qs: RfiQuestion[] }

export const RFI_SOW = ['Employment income', 'Business ownership or sale', 'Investment income', 'Sale of property or other assets', 'Inheritance or gift', 'Crypto investment'];

/*
  补充资料:开户审核的补件、EDD、准入资格、开户后监控都走这一条通道,对客统一叫 Additional information。
  下面几组题只是 demo 用来示意下发内容,真实实现里整组题从 CRRM 取。
*/
export function rfiList(s: KycState): Rfi[] {
  const r: Rfi[] = [];
  // 两段式提交的第二段:行业材料晚交,跟审核补件、EDD 一样落在「补充资料」里
  if (s.status)
    lateLeft(s).forEach(t => r.push({ id: `late_${t.id}`, late: true, qs: [] }));
  if (s.status === 'rfi') {
    r.push({ id: 'doc', qs: [
      { k: 'rfiDoc', ty: 'file', req: true },
      { k: 'rfi_d1', ty: 'date', req: true },
    ] });
  }
  if (crrmHigh(s) && !s.done.sow) {
    r.push({ id: 'sow', qs: [
      { k: 'sw_q1', ty: 'multi', opts: RFI_SOW, req: true },
      { k: 'sw_q2', ty: 'single', opts: RFI_SOW, req: true },
      { k: 'sw_q3', ty: 'select', req: true },
      { k: 'sw_q4', ty: 'number', req: true },
      { k: 'sw_q5', ty: 'textarea', req: true },
      { k: 'sw_q6', ty: 'file', req: true },
      { k: 'sw_q7', ty: 'confirm', req: true },
    ] });
  }

  return r;
}
export const rfiGet = (s: KycState, id: string | null | undefined) => rfiList(s).find(x => x.id === id);

/* ---------------- 演示数据(注册处 / 交易所 / 证件取数的示例返回) ---------------- */

const A3 = (k: string, a: string, b = '', c = '') => ({ [`${k}1`]: a, [`${k}2`]: b, [`${k}3`]: c });

export const coRegNo = (s: KycState) => s.f.regNo || (s.f.coi === 'SG' ? '202312345K' : s.f.coi === 'HK' ? '3245678' : 'C2020-001234');

export function company(s: KycState): Fields {
  if (s.f.coi === 'HK')
    return { coName: 'Harbourline Trading Limited', coNameEn: 'Harbourline Trading Limited', coType: 'Limited Company', incDate: '2019-02-14', coStatus: 'Live', ...A3('regAddr', '18/F, 1 Harbour Road', 'Wan Chai'), regAddrCity: 'Hong Kong', incCountry: 'HK' };
  if (s.f.coi === 'SG')
    return { coName: 'Northstar Capital Pte. Ltd.', coNameEn: 'Northstar Capital Pte. Ltd.', coType: 'Limited Company', incDate: '2023-07-03', coStatus: 'Live', ...A3('regAddr', '1 Raffles Place', '#20-01', '048616'), regAddrCity: 'Singapore', incCountry: 'SG' };

  return { coName: 'Example Holdings Ltd', coNameEn: 'Example Holdings Ltd', coType: 'Limited Company', incDate: '2020-01-01', coStatus: 'Active', ...A3('regAddr', '100 Main Street'), regAddrCity: '', incCountry: s.f.coi };
}

export function listedData(s: KycState): Fields {
  const hk = s.f.coi === 'HK';

  return {
    coName: hk ? 'Harbourline Holdings Limited' : 'Northstar Group Ltd',
    regNo: hk ? '0123456' : '199901234K',
    coType: 'Limited Company',
    incDate: '1999-05-20',
    coStatus: 'Listed · Active',
    ...(hk ? A3('regAddr', '38/F, Two IFC', '8 Finance Street, Central') : A3('regAddr', '8 Marina Boulevard', 'Marina Bay Financial Centre', '018981')),
    regAddrCity: hk ? 'Hong Kong' : 'Singapore',
    incCountry: s.f.coi,
    /* 年报取到几项就带几项(12-14 决定):姓名总有,出生日期 / 国籍 / 居住国视披露而定,
       取不到的留空由客户在卡片上补填 —— 不要替客户编。 */
    lcDirectors: [
      { name: 'Edward Lau (Chair)', dob: '1962-08-03', nat: hk ? 'HK' : 'SG', res: hk ? 'HK' : 'SG' },
      { name: 'Mei Ling Ho', nat: hk ? 'HK' : 'SG' },
      { name: 'Samuel Ng' },
      { name: '4 more' },
    ],
    lcShareholders: ['Harbourline Family Trust 41%', 'Public float 59%'],
    turnover: '10,000,001 and above',
    ppb: s.f.coi,
  };
}

/** 证件 OCR 的示例结果(按本人国籍 / 注册国) */
export function mockId(s: KycState): Fields {
  const n = s.f.nationality || s.f.coi;
  if (n === 'HK')
    return { fullName: 'CHAN TAI MAN', dob: '1990-03-12', pob: 'Hong Kong', idNo: 'K12345678', idExpiry: '2032-07-11' };
  if (n === 'SG')
    return { fullName: 'TAN WEI MING', dob: '1988-11-08', pob: 'Singapore', idNo: 'S8812345D', idExpiry: '2031-05-21' };
  if (n === 'CN')
    return { fullName: '李明', dob: '1992-06-02', pob: 'Shanghai', idNo: 'EJ1234567', idExpiry: '2033-09-30' };

  return { fullName: 'ALEX MORGAN', dob: '1987-04-15', pob: 'London', idNo: 'P8765432', idExpiry: '2032-01-01' };
}

/** 上传后显示的示例文件名 */
export function fname(s: KycState, k: string): string {
  const m: Record<string, string> = { mePoa: 'utility_bill_sep.pdf', w9: 'form_w9.pdf', w8e: 'form_w8bene.pdf', invProof: 'portfolio_statement.pdf', doc_coi: 'certificate_of_incorporation.pdf', doc_uec: 'uec_declaration.pdf', rfiDoc: 'updated_document.pdf' };
  if (m[k])
    return m[k];
  if (k.startsWith('q_'))
    return 'supporting_documents.pdf';
  if (k.startsWith('sw_'))
    return 'source_of_wealth.pdf';
  if (k.startsWith('auth_'))
    return 'authorisation_letter.pdf';
  if (k.startsWith('pid_'))
    return `passport_${k.slice(4)}.pdf`;
  if (k.startsWith('ppoa_'))
    return `utility_bill_${k.slice(5)}.pdf`;
  const d = slots(s).find(x => `doc_${x.id}` === k);

  return d ? `${(slotType(s, d) || d.id).toLowerCase().replace(/[^a-z]+/g, '_').replace(/^_|_$/g, '')}.pdf` : 'document.pdf';
}

/** 「Mm DD/MM/YYYY」:原生日期框存 YYYY-MM-DD,展示时转 DD/MM/YYYY */
export const dmy = (d: unknown) => typeof d === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(d) ? d.split('-').reverse().join('/') : String(d ?? '');
export const titleCase = (str: string) => str.replace(/\b\w+/g, w => w[0] + w.slice(1).toLowerCase());

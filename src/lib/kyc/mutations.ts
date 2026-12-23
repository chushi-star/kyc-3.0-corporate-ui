/*
  会改状态的业务动作(移植自 demo9 的 A.* 与配套函数里「纯改状态」的那部分)。
  入参是可变草稿(store 的 `update` 传进来的副本),直接改;跳转、提示、模拟延迟这类界面行为留在各页面。
*/
import type { AddrPart, AddrWhich, ParsedAddr } from './address-paste';
import type { Role } from './data';
import type { ResetKind } from './rules';
import type { KycState, Person } from './types';
import { ADDR_KEYS } from './address-paste';
import { CP_SSIC, MOCK_DIR, MOCK_UBO, RAQ } from './data';
import { addrHasPost, addrHasState, company, crrmHigh, crrmOffer, ctaxKeys, ctaxN, fname, isListed, listedData, MAX_TAX, me, mockId, needAuthLetter, needInv, needRaq, needs, pKey, slotOk, slots, slotType, titleCase } from './rules';
import { freshState } from './types';

/** 换资格条件:证明材料和声明重来;只换文件类型:已传的文件作废 */
export function clearInv(d: KycState, all: boolean) {
  delete d.f.invProof;
  delete d.files.invProof;
  if (all) {
    delete d.f.invDocT;
    delete d.f.invAck;
  }
}

/** 服务删掉后,清掉该服务专属的要求字段(不论是否已完成) */
export function clearSvcReq(d: KycState) {
  if (!needRaq(d))
    RAQ.forEach(q => delete d.f[q[0]]);
  if (!needInv(d)) {
    delete d.f.invBasis;
    clearInv(d, true);
  }
}

/** 改注册国 / 改上市状态:公司取数、公司文件、清单构成全变 —— 已完成的模块一律重新打开 */
export function resetCompany(d: KycState) {
  const f = d.f;
  ['coSrc', 'coFromReg', 'coFromCp', 'coOcr', 'coFetched', 'coName', 'coNameEn', 'coType', 'coTypeOther', 'regAddrState', 'bizSame', 'bizState', 'bizCity', 'bizPost', 'bizAddr1', 'bizAddr2', 'bizAddr3', 'incDate', 'coStatus', 'regNo', 'regAddr1', 'regAddr2', 'regAddr3', 'regAddrCity', 'regAddrPost', 'incCountry', 'website', 'ssic', 'ssicName', 'uboX'].forEach(k => delete f[k]);
  Object.keys(f).filter(k => k.startsWith('doc_')).forEach((k) => {
    delete f[k];
    delete d.files[k];
  });
  ['company', 'docs', 'people', 'business', 'indck', 'tax'].forEach((k) => {
    d.done[k] = false;
  });
  d.services = [];
  d.done.services = false;
  d.done.service = false;
  clearSvcReq(d);
}

/** 执行一次破坏性改动(调用方已经让用户确认过 `resetLoss` 列出的损失) */
export function applyReset(d: KycState, kind: ResetKind, v?: string) {
  const f = d.f;
  if (kind === 'coi') {
    f.coi = v;
    resetCompany(d);
    f.ctaxCountry = v;
    f.ppb = v;
  }
  if (kind === 'listed') {
    f.listed = v;
    resetCompany(d);
    ['listcoParent', 'noUbo', 'lcDirSeeded', 'lcDirectors', 'lcShareholders', 'exchange', 'ticker'].forEach(k => delete f[k]);
    d.people = d.people.filter(p => p.me);
    const m = me(d);
    if (m)
      m.roles = ['signatory'];
  }
  if (kind === 'listcoParent' || kind === 'noUbo') {
    f[kind] = !f[kind];
    if (kind === 'listcoParent' && f.listcoParent)
      f.noUbo = false;
    d.people.forEach((p) => {
      p.roles = p.roles.filter(r => r !== 'ubo' && r !== 'uec');
    });
    d.people = d.people.filter(p => p.me || p.roles.length);
    // 12-22:「50% 及以上由上市公司持有」不影响公司文件:股权证明保留,公司文件不重开
    (kind === 'noUbo' ? ['own', 'uec'] : ['uec']).forEach((id) => {
      delete f[`doc_${id}`];
      delete d.files[`doc_${id}`];
    });
    delete f.uboX;
    if (kind === 'noUbo')
      d.done.docs = false;
    d.done.people = false;
  }
}

/** 12-23:删除一个人(本人不能删):资料连同为他上传的材料一起去掉。调用方已让客户确认过 */
export function removePerson(d: KycState, id: string) {
  if (d.people.find(p => p.id === id)?.me)
    return;
  d.people = d.people.filter(p => p.id !== id);
  Object.keys(d.f).filter(k => k.endsWith(`_${id}`)).forEach((k) => {
    delete d.f[k];
    delete d.files[k];
  });
}

/** 本人总在人员名单第一位;没有就补上(默认是授权签署人) */
export function ensureMe(d: KycState) {
  if (me(d))
    return;
  d.people.unshift({ id: 'me', me: true, name: d.f.fullName ? titleCase(d.f.fullName) : 'You', email: d.f.email ?? '', phone: '', roles: ['signatory'], own: '' });
}

/*
  上市:交易所披露取到的董事直接预填进名单,客户核对、可增可改。
  12-16 决定:年报里的主要股东持股 ≥ 25% 的预填为 UBO 卡片(`Public float` 这类跳过);已声明无 UBO 时不建。
  12-14 决定:这些董事的字段口径与非上市董事一致 —— 姓名 / 出生日期 / 国籍 / 居住国都必填。
  年报取到的先带入(demo 的示例数据只有名字),取不到的由客户在卡片上补填。
*/
export function seedDirectors(d: KycState) {
  if (!isListed(d) || d.f.lcDirSeeded)
    return;
  // 旧数据是一串名字,新数据是对象:两种都认
  type SeedDir = string | { name: string; dob?: string; nat?: string; res?: string };
  const list: SeedDir[] = d.f.lcDirectors ?? [];
  list.forEach((x, i) => {
    const seed = typeof x === 'string' ? { name: x } : x;
    if (d.people.some(p => p.name === seed.name))
      return;
    // 取到的带入,取不到的留空 —— 客户在卡片上补填
    d.people.push({ id: `ld${i}`, name: seed.name, email: '', phone: '', roles: ['director'], own: '', pre: 'annual report', add: true, ...(seed.dob ? { dob: seed.dob } : {}), ...(seed.nat ? { nat: seed.nat } : {}), ...(seed.res ? { res: seed.res } : {}) });
  });
  if (!d.f.noUbo) {
    const holders: string[] = d.f.lcShareholders ?? [];
    holders.forEach((h, i) => {
      const m = /^(.*\S)\s+(\d+(?:\.\d+)?)\s*%$/.exec(h.trim());
      if (!m || /public float/i.test(m[1]) || +m[2] < 25 || d.people.some(p => p.name === m[1]))
        return;
      d.people.push({ id: `lu${i}`, name: m[1], email: '', phone: '', roles: ['ubo'], own: m[2], pre: 'annual report', add: true });
    });
  }
  if (list.length)
    d.f.lcDirSeeded = true;
}

/*
  12-16 决定:授权签署人同时担任董事 / UBO / UEC / 法定代表人时,角色名回填到「职位」,多个用 ` / ` 连。
  客户改过之后不再覆盖(titleAuto = false);清空则恢复回填。值用英文角色名,随关联人一起提交给下游。
*/
const ROLE_TITLE: [Role, string][] = [['director', 'Director'], ['ubo', 'UBO'], ['uec', 'UEC'], ['legalrep', 'Legal representative']];
export const roleTitle = (p: Pick<Person, 'roles'>) => ROLE_TITLE.filter(([r]) => p.roles.includes(r)).map(([, t]) => t).join(' / ');
export function syncTitle(p: Person) {
  if (!p.roles.includes('signatory'))
    return;
  const t = roleTitle(p);
  if (!t) {
    if (p.titleAuto) {
      p.title = '';
      p.titleAuto = false;
    }

    return;
  }
  if (!p.title || p.titleAuto) {
    p.title = t;
    p.titleAuto = true;
  }
}

/** 从所有权文件提取 UBO(demo 示例数据);已有 UBO 或已声明无 UBO(改报 UEC)时不提取 */
export function extractUbo(d: KycState) {
  const f = d.f;
  if (isListed(d) || f.listcoParent || f.uboX)
    return;
  const slot = slots(d).find(x => x.id === 'own');
  if (!slot || !slotOk(d, slot))
    return;
  f.uboX = slotType(d, slot);
  if (f.noUbo || d.people.some(p => p.roles.includes('ubo')))
    return;
  ensureMe(d);
  (MOCK_UBO[f.coi] ?? MOCK_UBO.x).forEach((u, i) => d.people.push({ id: `xu${i}`, name: u[0], email: '', phone: '', roles: ['ubo'], own: String(u[1]), add: true }));
}

/* 12-14:董事名册读出来的董事。名册上取到什么就带什么,取不到的(出生日期、居住国)留在卡片上让客户补 */
export function extractDirs(d: KycState) {
  const f = d.f;
  if (isListed(d) || f.dirX)
    return;
  const slot = slots(d).find(x => x.id === 'dir');
  if (!slot || !slotOk(d, slot))
    return;
  f.dirX = slotType(d, slot);
  if (d.people.some(p => p.roles.includes('director')))
    return;
  ensureMe(d);
  (MOCK_DIR[f.coi] ?? MOCK_DIR.x).forEach((x, i) => {
    const hit = d.people.find(p => p.name === x[0]);
    if (hit) {
      if (!hit.roles.includes('director'))
        hit.roles.push('director');
      if (!hit.nat && x[1])
        hit.nat = x[1];

      return;
    }
    d.people.push({ id: `xd${i}`, name: x[0], email: '', phone: '', roles: ['director'], own: '', nat: x[1] || undefined, add: true, pre: 'director register' });
  });
}

/*
  12-14 决定:材料须知的每一条都能就地上传(PRD ONB-02 1.2.1 / ONB-01 1.4.2)。
  文件先入它自己的 key,再按这一行的含义归位 —— 公司文件就地读件,身份证明归到人名下,
  地址证明与授权书按姓名匹配;匹配不上的留在原处,走到那一步再指给人。
  解析出来的字段都是预填:挂来源(`pre`),客户走到那一步确认。
*/
export function prepUpload(d: KycState, key: string, file?: { name: string; size: number }) {
  addFile(d, key, file);
  const fs = d.files[key] ?? [];
  const last = fs[fs.length - 1];
  if (!last)
    return;
  // 归位是「同时记在那个人名下」,不是从本行搬走 —— 本行仍显示传了什么
  const fileAt = (to: string) => {
    const t = [...(d.files[to] ?? []), last];
    d.files[to] = t;
    d.f[to] = t.map(x => x.n).join(', ');
  };

  if (key === 'doc_coi' && !isListed(d) && d.f.coSrc !== 'corppass') {
    d.f.coSrc = 'coi';
    Object.assign(d.f, company(d), { coOcr: true });
  }
  if (key === 'doc_own')
    extractUbo(d);
  if (key === 'doc_dir')
    extractDirs(d);
  if (key === 'pid_me') {
    const m = mockId(d);
    d.f.idType = d.f.idType || 'passport';
    Object.assign(d.f, { fullName: m.fullName, dob: m.dob, idNo: m.idNo, idExpiry: m.idExpiry, nationality: d.f.nationality || d.f.coi });
    ensureMe(d);
    const p0 = me(d);
    if (p0) {
      p0.name = titleCase(String(m.fullName));
      p0.dob = String(m.dob);
      p0.nat = p0.nat || d.f.nationality;
      p0.pre = 'your ID';
    }
  }
  if (key === 'mUboId' || key === 'mDirId') {
    const role: Role = key === 'mUboId' ? 'ubo' : 'director';
    ensureMe(d);
    let p = d.people.find(x => !x.me && x.roles.includes(role) && !(d.files[pKey(x, 'ID')] ?? []).length);
    if (!p) {
      // 证件上的姓名:这一行传的是谁,就按这一行的角色取名单里下一个还没出现过的名字
      const src: [string, string | number][] = role === 'ubo' ? (MOCK_UBO[d.f.coi] ?? MOCK_UBO.x) : (MOCK_DIR[d.f.coi] ?? MOCK_DIR.x);
      const hit = src.find(x => !d.people.some(q => q.name === x[0]));
      p = {
        id: `mp${d.people.length}${Date.now() % 9973}`,
        name: hit ? hit[0] : '',
        email: '',
        phone: '',
        own: role === 'ubo' ? String((hit && typeof hit[1] === 'number' ? hit[1] : 25)) : '',
        nat: role === 'director' && hit && typeof hit[1] === 'string' ? hit[1] : undefined,
        roles: [role],
        add: true,
      };
      d.people.push(p);
    }
    const m = mockId(d);
    if (!p.name)
      p.name = titleCase(String(m.fullName));
    p.dob = p.dob || String(m.dob);
    p.nat = p.nat || d.f.coi;
    p.idExp = p.idExp || String(m.idExpiry);
    p.pre = 'their ID';
    fileAt(pKey(p, 'ID'));
  }
  if (key === 'mPoa') {
    const p = d.people.find(x => needs(d, x).includes('Address') && !(d.files[x.me ? 'mePoa' : pKey(x, 'Address')] ?? []).length);
    if (p)
      fileAt(p.me ? 'mePoa' : pKey(p, 'Address'));
  }
  if (key === 'mAuth') {
    const p = d.people.find(x => needAuthLetter(x));
    if (p)
      fileAt(`auth_${p.id}`);
  }
}

/**
 * 记一个上传成功的文件。不给文件名时用示例名(场景预置 / AgentX 归位),重名时取第一个没用过的
 * (base、base_2、base_3…),删掉中间一个也不会撞名。
 */
export function addFile(d: KycState, k: string, file?: { name: string; size: number }) {
  const fs = [...(d.files[k] ?? [])];
  const base = file?.name ?? fname(d, k);
  const used = new Set(fs.map(x => x.n));
  let n = base;
  let i = 2;
  while (used.has(n))
    n = base.replace(/(\.\w+)$/, `_${i++}$1`);
  fs.push({ n, size: file?.size ?? Math.round((0.4 + ((fs.length * 7 + k.length) % 30) / 10) * 1024 * 1024) });
  d.files[k] = fs;
  d.f[k] = fs.map(x => x.n).join(', ');
}

export function removeFile(d: KycState, k: string, i: number) {
  const fs = [...(d.files[k] ?? [])];
  fs.splice(i, 1);
  d.files[k] = fs;
  if (fs.length)
    d.f[k] = fs.map(x => x.n).join(', ');
  else
    delete d.f[k];
}

/** 已提交:生成申请编号与提交时间 */
export function submitApplication(d: KycState) {
  d.status = 'review';
  d.ref = `AL-C-${String(Date.now()).slice(-6)}`;
  const now = new Date();
  d.subAt = `${now.toLocaleDateString('en-GB', { day: 'numeric', month: 'short' })}, ${now.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' })}`;
}

/** 协议已在提交前签过,切换审核状态只重置「可提供产品清单」;已通过时补算一次 */
export function ensureOffer(d: KycState) {
  if (d.status === 'approved' && !d.offered)
    d.offered = crrmOffer(d);
}

/* ---------------- 演示场景(控制器里的预设) ---------------- */

export interface ScenarioOptions { c?: string; ind?: string; svc?: string[]; listed?: string; partner?: boolean }

/** 预置一份填好的企业申请(对应 demo 的 mock('corp', o)):基础信息与服务已完成,清单各项资料齐备但未标完成 */
export function seedCompany(o: ScenarioOptions = {}): KycState {
  const d = freshState();
  const c = o.c || 'SG';
  const ind = o.ind || 'V07.01.01';
  d.f.email = 'vincy@example.com';
  Object.assign(d.f, { coi: c, ctaxCountry: c, ppb: c, industry: ind.slice(0, 3), industryL2: ind.slice(0, 6), listed: o.listed ? 'yes' : 'no', exchange: o.listed || '', ticker: o.listed ? (o.listed === 'HKEX' ? '0388' : 'D05') : '' });
  d.services = o.svc || [];
  d.partner = !!o.partner;
  const nat = c === 'HK'
    ? { fullName: 'CHAN TAI MAN', dob: '1990-03-12', pob: 'Hong Kong', idNo: 'K12345678', idExpiry: '2032-07-11' }
    : c === 'SG'
      ? { fullName: 'TAN WEI MING', dob: '1988-11-08', pob: 'Singapore', idNo: 'S8812345D', idExpiry: '2031-05-21' }
      : { fullName: 'ALEX MORGAN', dob: '1987-04-15', pob: 'London', idNo: 'P8765432', idExpiry: '2032-01-01' };
  Object.assign(d.f, { nationality: c }, nat, {
    tradeAmt: '100,001 - 500,000',
    tradeFreq: '1 to 10',
    raq1: 'a',
    raq2: 'a',
    raq3: 'c',
    raq4: 'a',
    raq5: 'a',
    raq6: 'a',
    raq7: ['a', 'b', 'c'],
  }, company(d), {
    regNo: c === 'HK' ? '3245678' : '202312345K',
    coFromReg: c === 'SG',
    coSrc: c === 'SG' ? 'corppass' : 'coi',
    uboX: 'Certificate of Incorporation',
    coFromCp: c === 'SG',
    ssic: c === 'SG' ? CP_SSIC.SG[0] : '',
    ssicName: c === 'SG' ? CP_SSIC.SG[1] : '',
    ctin: c === 'HK' ? '3245678' : '202312345K',
    website: 'https://northstar.example',
    purpose: ['Internal / treasury and financial management', 'Investment / asset accumulation'],
    turnover: '1,000,001 - 5,000,000',
    topJur: [c, 'MY', 'ID'],
    sof: ['Business activity (e.g. provision of financial services)'],
    cUsInd: 'no',
    invBasis: 'na',
    invDocT: 'AUDITED_FS',
    invProof: 'audited_fs_2025.pdf',
    invAck: true,
    partnerType: 'ref',
    partnerClients: ['Corporates'],
    partnerReach: '100–1,000',
    partnerJur: [c, 'MY'],
    partnerAgree: true,
  });
  if (isListed(d)) {
    Object.assign(d.f, listedData(d), { coFetched: true });
  }
  else {
    slots(d).forEach((x) => {
      if (!slotOk(d, x))
        d.f[`doc_${x.id}`] = fname(d, `doc_${x.id}`);
    });
    Object.assign(d.f, { pid_p1: 'passport_daniel.pdf', ppoa_p1: 'utility_bill_daniel.pdf' });
  }
  d.people = [{ id: 'me', me: true, name: titleCase(d.f.fullName), email: 'vincy@example.com', phone: '+65 8123 4567', roles: isListed(d) ? ['signatory'] : ['director', 'signatory'], own: '' }];
  if (!isListed(d)) {
    d.people.push(
      { id: 'p1', name: 'Daniel Wong', email: 'daniel@northstar.co', phone: '', roles: ['director', 'ubo'], own: '60' },
      { id: 'p2', name: 'Grace Lim', email: 'grace@northstar.co', phone: '', roles: ['ubo'], own: '40' },
      { id: 'p3', name: 'Ken Ho', email: 'ken@northstar.co', phone: '', roles: ['director'], own: '' },
    );
  }
  d.done = { basics: true, services: true, prep: true };

  return d;
}

/** 签完全部协议(场景预置用) */
export function signAll(d: KycState, agreementIds: string[]) {
  if (!d.offered && d.status === 'approved')
    d.offered = crrmOffer(d);
  agreementIds.forEach((id) => {
    d.f[id] = true;
  });
}

/** 控制器里切审核进度(对应 demo 面板的 data-rev) */
export type RevPreset = 'review' | 'rfi' | 'edd' | 'ok' | 'rej';
export function setReview(d: KycState, v: RevPreset) {
  d.ref = d.ref || 'AL-C-204815';
  d.subAt = d.subAt || '7 Oct, 10:24';
  d.offered = null;
  if (v === 'review' || v === 'rfi') {
    d.status = v;
    d.csg = null;
    d.crrm = null;
    d.eddRes = null;
  }
  if (v === 'edd') {
    // 高风险:EDD 的材料同样走补充资料
    d.status = 'review';
    d.csg = 'ok';
    d.crrm = 'high';
    d.done.sow = false;
    d.eddRes = null;
  }
  if (v === 'ok') {
    d.status = 'approved';
    d.csg = 'ok';
    d.crrm = d.crrm || 'low';
    if (crrmHigh(d)) {
      d.done.sow = true;
      d.eddRes = 'approved';
    }
  }
  if (v === 'rej') {
    d.status = 'review';
    d.csg = 'ok';
    d.crrm = 'high';
    d.done.sow = true;
    d.eddRes = 'rejected';
  }
  ensureOffer(d);
}

/*
  地址智能粘贴(12-17 决定):识别出的项覆盖该字段原有的值(含 RM / AgentX / 注册证书预填的),没识别出的保持原值。
  回填的值按预填第三态呈现:记在 f.pasteVals 里,字段值还等于它时挂「Prefilled · From smart paste」;
  客户一改就不相等,标签自然去掉(来源记 customer)。粘贴的原文与图片不进状态。
*/
export function applyAddrPaste(d: KycState, which: AddrWhich, r: ParsedAddr) {
  const keys = ADDR_KEYS[which];
  const vals: Record<string, string> = { ...(d.f.pasteVals ?? {}) };
  // 12-18：格式表里没有的格不接收值(香港没有州 / 省也没有邮编,粘贴出来也不往里填)
  const c = which === 'reg' ? d.f.coi : (d.f.ppb ?? d.f.coi);
  (Object.keys(keys) as AddrPart[]).forEach((part) => {
    const v = r[part];
    if (!v)
      return;
    if ((part === 'state' && !addrHasState(c)) || (part === 'post' && !addrHasPost(c)))
      return;
    d.f[keys[part]] = v;
    vals[keys[part]] = v;
  });
  d.f.pasteVals = vals;
}

/* ---------------- 税务居住地分组(12-18 D-43) ---------------- */

/** 再加一组税务居住地;已经满 10 组就不加 */
export function ctaxAdd(d: KycState) {
  const n = ctaxN(d);
  if (n >= MAX_TAX)
    return;
  d.f.ctaxN = n + 1;
}

/** 删掉第 i 组,后面的往前挪一位(和 demo9 的 A.ctaxRm 一样,不留空档) */
export function ctaxRm(d: KycState, i: number) {
  const n = ctaxN(d);
  if (n <= 1)
    return;
  for (let j = i; j < n; j++) {
    const a = ctaxKeys(j);
    const b = ctaxKeys(j + 1);
    a.forEach((k, x) => {
      const v = d.f[b[x]];
      if (v === undefined)
        delete d.f[k];
      else
        d.f[k] = v;
    });
  }
  ctaxKeys(n).forEach(k => delete d.f[k]);
  d.f.ctaxN = n - 1;
}

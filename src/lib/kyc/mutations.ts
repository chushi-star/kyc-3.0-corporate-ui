/*
  会改状态的业务动作(移植自 demo9 的 A.* 与配套函数里「纯改状态」的那部分)。
  入参是可变草稿(store 的 `update` 传进来的副本),直接改;跳转、提示、模拟延迟这类界面行为留在各页面。
*/
import type { ResetKind } from './rules';
import type { KycState } from './types';
import { CP_SSIC, MOCK_UBO, RAQ } from './data';
import { company, crrmHigh, crrmOffer, fname, isListed, listedData, me, needInv, needRaq, slotOk, slots, slotType, titleCase } from './rules';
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
    ['own', 'incum', 'shreg', 'uec'].forEach((id) => {
      delete f[`doc_${id}`];
      delete d.files[`doc_${id}`];
    });
    delete f.uboX;
    d.done.docs = false;
    d.done.people = false;
  }
}

/** 本人总在人员名单第一位;没有就补上(默认是授权签署人) */
export function ensureMe(d: KycState) {
  if (me(d))
    return;
  d.people.unshift({ id: 'me', me: true, name: d.f.fullName ? titleCase(d.f.fullName) : 'You', email: d.f.email ?? '', phone: '', roles: ['signatory'], own: '' });
}

/** 上市:交易所披露取到的董事直接预填进名单(只有名字),客户核对、可增可改 */
export function seedDirectors(d: KycState) {
  if (!isListed(d) || d.f.lcDirSeeded)
    return;
  const list: string[] = d.f.lcDirectors ?? [];
  list.forEach((nm, i) => {
    if (!d.people.some(p => p.name === nm))
      d.people.push({ id: `ld${i}`, name: nm, email: '', phone: '', roles: ['director'], own: '', pre: 'annual report', add: true });
  });
  if (list.length)
    d.f.lcDirSeeded = true;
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
    sofAmt: '500,001 - 1,000,000',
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
    usEntity: 'no',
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

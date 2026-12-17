import { describe, expect, it } from 'vitest';
import type { Person } from './types';
import { applyReset, prepUpload, seedCompany, seedDirectors } from './mutations';
import { QN, qk } from './questionnaire';
import { OFAC_UBO, PROHIBITED, RAQ, RES_COUNTRIES } from './data';
import { agrDone, agreements, dirIdOk, dirIdOpt, dirNameOnly, matFileKey, flowIdx, govId, hubsFor, indCk, indOther, materials, needContact, needDob, needNat, needRes, needs, needTitle, nextStep, peopleReq, pKey, pMissing, pureLegalRep, required, resetLoss, slots, stepId, tasks } from './rules';
import { freshState } from './types';

describe('清单构成', () => {
  it('非上市有公司文件;上市没有,换成董事与签署人', () => {
    expect(tasks(seedCompany()).map(t => t.id)).toEqual(['company', 'docs', 'people', 'business', 'tax', 'declare']);
    expect(tasks(seedCompany({ listed: 'HKEX', c: 'HK' })).map(t => t.id)).not.toContain('docs');
  });

  it('选了服务才有服务要求;命中行业才有晚交的行业问卷', () => {
    const s = seedCompany({ ind: 'V06.01.02', svc: ['dpt'] });
    const ts = tasks(s);
    expect(ts.map(t => t.id)).toEqual(expect.arrayContaining(['service', 'indck']));
    expect(ts.find(t => t.id === 'indck')?.late).toBe(1);
  });
});

describe('行业(分册第 11 版)与禁止国家(A1.5 新版)', () => {
  const at = (industry: string, industryL2 = '') => {
    const s = seedCompany();
    Object.assign(s.f, { industry, industryL2 });

    return s;
  };

  it('问卷触发:V02 全部、V06 除 .99、V10 全部;V20 控股公司不触发', () => {
    expect(indCk(at('V02', 'V02.05'))?.q).toBe('b2b');
    expect(indCk(at('V06', 'V06.07'))?.q).toBe('fi');
    expect(indCk(at('V06', 'V06.99'))).toBeUndefined();
    expect(indCk(at('V10', 'V10.03'))?.q).toBe('w3');
    expect(indCk(at('V20', 'V20.01'))).toBeUndefined();
  });

  it('Please specify:V99 与各 L1 下的 .99', () => {
    expect(indOther(at('V99'))).toBe(true);
    expect(indOther(at('V20', 'V20.99'))).toBe(true);
    expect(indOther(at('V20', 'V20.01'))).toBe(false);
    expect(required(at('V99'), 'basics')).toContain('industryOther');
    expect(required(at('V99'), 'basics')).not.toContain('industryL2');
  });

  it('禁止国家 13 个码,UBO / UEC 国籍用同一张名单', () => {
    expect(PROHIBITED).toHaveLength(13);
    expect(PROHIBITED).not.toContain('IQ');
    expect(OFAC_UBO).toEqual(PROHIBITED);
  });
});

describe('材料须知', () => {
  it('新加坡非上市:注册证书、业务性质必备;股权 / 董事证明、授权书视情况', () => {
    const m = materials(seedCompany());
    const must = m.filter(x => !x.cond).map(x => x.k === 'slot' ? x.id : x.k);
    const maybe = m.filter(x => x.cond).map(x => x.k === 'slot' ? x.id : x.k);
    expect(must).toEqual(['coi', 'nature', 'selfId', 'uboId', 'dirId', 'poa']);
    expect(maybe).toEqual(['own', 'dir', 'auth']);
  });

  it('清单不随后面交了什么而缩短;上市公司不列公司文件和 UBO / 董事证件', () => {
    const s = seedCompany();
    s.f.doc_coi = 'coi.pdf';
    expect(materials(s).some(x => x.k === 'slot' && x.id === 'coi')).toBe(true);
    const l = materials(seedCompany({ listed: 'HKEX', c: 'HK' }));
    expect(l.some(x => x.k === 'slot' || x.k === 'uboId' || x.k === 'dirId')).toBe(false);
  });

  it('美国税表只在注册地或主要营业地在美国时列', () => {
    expect(materials(seedCompany()).some(x => x.k === 'irs')).toBe(false);
    expect(materials(seedCompany({ c: 'US' })).filter(x => x.k === 'irs')).toHaveLength(2);
  });
});

describe('必填集', () => {
  it('12-16 / 12-17 美国税表跟着税务居住地与美国关联迹象走', () => {
    const s = freshState();
    s.f.coi = 'SG';
    s.f.ctaxCountry = 'SG';
    // 地址不在美国:要问一句关联迹象,答之前不要税表
    expect(required(s, 'tax')).toContain('cUsInd');
    expect(required(s, 'tax')).not.toContain('w8e');
    s.f.cUsInd = 'yes';
    expect(required(s, 'tax')).toContain('w8e');
    // 税务居住地是美国 → W-9,不要 W-8BEN-E
    s.f.ctaxCountry = 'US';
    expect(required(s, 'tax')).toContain('w9');
    expect(required(s, 'tax')).not.toContain('w8e');
    // 注册地在美国:不问关联迹象,直接按「有」
    const u = freshState();
    u.f.coi = 'US';
    u.f.ctaxCountry = 'SG';
    expect(required(u, 'tax')).not.toContain('cUsInd');
    expect(required(u, 'tax')).toContain('w8e');
  });

  it('业务性质选「网站」时缺的是网址', () => {
    const s = freshState();
    s.f.coi = 'HK';
    s.f.dt_nature = 'Website with business nature';
    expect(required(s, 'docs')).toContain('website');
    expect(required(s, 'docs')).not.toContain('doc_nature');
  });

  it('行业问卷有必填集(按问卷题库递归收)', () => {
    const s = seedCompany({ ind: 'V02.04.01' });
    const r = required(s, 'indck');
    expect(r.length).toBeGreaterThan(0);
    expect(r).toContain(qk('b2b', 'declOk'));
  });
});

describe('顺序流程', () => {
  it('本人核验的子页归到人员那一格', () => {
    expect(stepId('task/identity/face/vendor')).toBe('people');
    expect(flowIdx(seedCompany(), 'status')).toBe(-1);
  });

  it('下一步跳到第一个没做完的', () => {
    const s = seedCompany();
    s.done.company = true;
    expect(nextStep(s, 'services')).toBe('task/docs');
    // 材料须知还没看过:选完服务先到这一屏
    s.done.prep = false;
    expect(nextStep(s, 'services')).toBe('prep');
  });
});

describe('人员要求', () => {
  it('非上市:签署人要证件 + 地址 + 活体(非仅 HK Hub)', () => {
    const s = seedCompany();
    expect(needs(s, { roles: ['signatory'] })).toEqual(['ID', 'Liveness', 'Address']);
  });
});

describe('12-14 决定', () => {
  it('香港 Hub 本期不触发:非新加坡公司只选法币也落 MC SG', () => {
    expect(hubsFor(seedCompany({ c: 'HK' }), [])).toEqual(['MC SG']);
    expect(hubsFor(seedCompany({ c: 'SG' }), [])).toEqual(['MC SG']);
  });

  it('iAM Smart 本期不上线:香港居民没有数字身份入口,只收护照', () => {
    expect(govId(seedCompany({ c: 'HK' }))).toBeNull();
    expect(govId(seedCompany({ c: 'SG' }))?.[0]).toBe('singpass');
  });

  it('上市公司的纯董事不再是特例:姓名 / 生日 / 国籍 / 居住国与非上市董事一致', () => {
    const l = seedCompany({ listed: 'HKEX', c: 'HK' });
    expect(dirNameOnly(l, { roles: ['director'] })).toBe(false);
    expect(needDob(l, { roles: ['director'] })).toBe(true);
    expect(needNat(l, { roles: ['director'] })).toBe(true);
    expect(needRes(l, { roles: ['director'] })).toBe(true);
  });

  it('法定代表人只收身份证明:国籍 / 居住国 / 联系方式都不收', () => {
    const s = seedCompany();
    expect(pureLegalRep({ roles: ['legalrep'] })).toBe(true);
    expect(needs(s, { roles: ['legalrep'] })).toEqual(['ID']);
    expect(needDob(s, { roles: ['legalrep'] })).toBe(true);
    expect(needNat(s, { roles: ['legalrep'] })).toBe(false);
    expect(needRes(s, { roles: ['legalrep'] })).toBe(false);
    expect(needContact(s, { roles: ['legalrep'] })).toBe(false);
    // 兼任别的角色时按那个角色收
    expect(needNat(s, { roles: ['legalrep', 'director'] })).toBe(true);
  });

  it('联系方式只收授权签署人', () => {
    const s = seedCompany();
    expect([needContact(s, { roles: ['director'] }), needContact(s, { roles: ['ubo'] }), needContact(s, { roles: ['signatory'] })]).toEqual([false, false, true]);
    expect([needTitle({ roles: ['director'] }), needTitle({ roles: ['signatory'] })]).toEqual([false, true]);
  });

  it('巴勒斯坦合并成一条', () => {
    expect(RES_COUNTRIES.filter(c => c[0].startsWith('PS'))).toEqual([['PS', 'Palestine']]);
  });

  it('FI 自用判定按新增的那一题,不再从开户目的推断', () => {
    expect(QN.fi.sec[0].qs[0].id).toBe('selfuse');
    expect(QN.fi.scope?.({ q_fi_s0_selfuse: 'yes' })).toEqual([0, 1, 2, 9]);
    expect(QN.fi.scope?.({ q_fi_s0_selfuse: 'no' })).toBeNull();
  });

  it('风险认知评估第 3 题用合规原文', () => {
    expect(RAQ[2][1]).toBe('Which of the following statement is true?');
  });

  it('董事证件只要一位,哪一位都可以', () => {
    const s = seedCompany();
    const dir: Person = { id: 'd1', roles: ['director'], name: 'D', email: '', phone: '', own: '' };
    s.people = [
      { id: 'me', me: true, roles: ['signatory'], name: 'Me', email: 'a@b.c', phone: '1', own: '', dob: '1980-01-01', nat: 'SG', res: 'SG', title: 'CEO' },
      dir,
    ];
    // 董事不进 needs(),是一个可选上传位
    expect(needs(s, dir)).toEqual([]);
    expect(dirIdOpt(s, dir)).toBe(true);
    expect(dirIdOk(s)).toBe(false);
    expect(peopleReq(s).find(r => r.k === 'director')?.ok).toBe(false);
    // 交了就算满足,交了之后证件有效期必填
    s.f[pKey(dir, 'ID')] = 'id.pdf';
    expect(dirIdOk(s)).toBe(true);
    expect(pMissing(s, dir)).toContain('idExp');
    dir.idExp = '2030-01-01';
    expect(pMissing(s, dir)).not.toContain('idExp');
  });

  it('未满 18 岁就地拦下,不置为不受理', () => {
    const s = seedCompany();
    const kid: Person = { id: 'k', roles: ['director'], name: 'K', email: '', phone: '', own: '', dob: '2015-01-01', nat: 'SG', res: 'SG' };
    expect(pMissing(s, kid)).toEqual(['dobUnder18']);
  });

  it('材料须知:每一条都有自己的上传槽位,传完归位并读件', () => {
    const s = seedCompany();
    // 每一行都给得出一个 key
    expect(materials(s).map(x => matFileKey(x))).toEqual(['doc_coi', 'doc_own', 'doc_dir', 'doc_nature', 'pid_me', 'mUboId', 'mDirId', 'mPoa', 'mAuth']);
    // 注册证书:就地读出公司资料
    prepUpload(s, 'doc_coi', { name: 'coi.pdf', size: 1 });
    expect(s.f.coName).toBeTruthy();
    expect(s.f.coSrc).toBe('coi');
    // UBO 证件:一条可以传多份,每份归到一位 UBO 名下
    prepUpload(s, 'mUboId', { name: 'ubo1.pdf', size: 1 });
    prepUpload(s, 'mUboId', { name: 'ubo2.pdf', size: 1 });
    expect(s.files.mUboId).toHaveLength(2);
    const ubos = s.people.filter(p => p.roles.includes('ubo'));
    expect(ubos.length).toBeGreaterThanOrEqual(2);
    expect(ubos.every(p => (s.files[pKey(p, 'ID')] ?? []).length === 1)).toBe(true);
    // 本人证件:读出姓名 / 生日 / 证件号
    prepUpload(s, 'pid_me', { name: 'me.pdf', size: 1 });
    expect(s.f.fullName).toBeTruthy();
    expect(s.f.idExpiry).toBeTruthy();
  });

  it('上市董事的预填:年报取到几项就带几项', () => {
    const l = seedCompany({ listed: 'HKEX', c: 'HK' });
    l.f.lcDirectors = [{ name: 'A', dob: '1962-08-03', nat: 'HK', res: 'HK' }, { name: 'B', nat: 'HK' }, 'C'];
    seedDirectors(l);
    const seeded = l.people.filter(p => p.id.startsWith('ld'));
    expect(seeded.map(p => [p.name, p.dob ?? '', p.nat ?? '', p.res ?? ''].join('|')))
      .toEqual(['A|1962-08-03|HK|HK', 'B||HK|', 'C|||']);
  });
});

describe('破坏性改动', () => {
  it('改注册国会列出公司资料与已传文件,确认后清掉', () => {
    const s = seedCompany();
    const loss = resetLoss(s, 'coi');
    expect(loss.some(x => x.kind === 'companyDetails')).toBe(true);
    applyReset(s, 'coi', 'HK');
    expect(s.f.coName).toBeUndefined();
    expect(slots(s).every(d => !s.f[`doc_${d.id}`])).toBe(true);
  });
});

describe('协议', () => {
  it('每份都同意才算签完', () => {
    const s = seedCompany({ svc: ['dpt'] });
    const ag = agreements(s);
    ag.slice(0, -1).forEach((a) => {
      s.f[a.id] = true;
    });
    expect(agrDone(s)).toBe(false);
    s.f[ag.at(-1)!.id] = true;
    expect(agrDone(s)).toBe(true);
  });
});

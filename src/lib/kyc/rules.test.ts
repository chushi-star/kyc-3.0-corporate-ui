import { describe, expect, it } from 'vitest';
import type { Person } from './types';
import { parseAddress } from './address-paste';
import { applyAddrPaste, applyReset, ctaxAdd, ctaxRm, prepUpload, removePerson, seedCompany, seedDirectors, syncTitle } from './mutations';
import { QN, qk } from './questionnaire';
import { OFAC_UBO, PROHIBITED, RAQ, RES_COUNTRIES } from './data';
import { addrHasPost, addrHasState, addrReq, agrDone, agreements, ctaxCountries, ctaxIdx, ctaxKeys, ctaxN, dirIdOk, dirIdOpt, dirNameOnly, matFileKey, flowIdx, govId, hubsFor, indCk, indOther, materials, MAX_TAX, needContact, needDob, needNat, needRes, needs, needTitle, nextStep, pastedField, peopleReq, pKey, pMissing, pureLegalRep, required, resetLoss, roleOpts, slots, stepId, tasks, taxDiff, uecFormOnCard, usTaxRes } from './rules';
import { freshState } from './types';

describe('清单构成', () => {
  it('非上市有公司文件;上市没有,换成董事与签署人', () => {
    // 12-23:默认场景的 V07.01(软件)命中数字服务问卷，所以有 indck;没命中的行业(V02)没有
    expect(tasks(seedCompany()).map(t => t.id)).toEqual(['company', 'docs', 'people', 'business', 'indck', 'tax', 'declare']);
    expect(tasks(seedCompany({ ind: 'V02.04.01' })).map(t => t.id)).toEqual(['company', 'docs', 'people', 'business', 'tax', 'declare']);
    expect(tasks(seedCompany({ listed: 'HKEX', c: 'HK' })).map(t => t.id)).not.toContain('docs');
  });

  it('选了服务才有服务要求;命中行业才有行业问卷,且不标可晚交(12-18 D-41)', () => {
    const s = seedCompany({ ind: 'V06.01.02', svc: ['dpt'] });
    const ts = tasks(s);
    expect(ts.map(t => t.id)).toEqual(expect.arrayContaining(['service', 'indck']));
    expect(ts.find(t => t.id === 'indck')?.late).toBeUndefined();
  });
});

describe('行业(分册第 11 版)与禁止国家(A1.5 新版)', () => {
  const at = (industry: string, industryL2 = '') => {
    const s = seedCompany();
    Object.assign(s.f, { industry, industryL2 });

    return s;
  };

  it('问卷触发(12-23):按 L2 码分 6 组;V02、V06.99、V20 不触发', () => {
    expect(indCk(at('V03', 'V03.02'))?.q).toBe('dig');
    expect(indCk(at('V01', 'V01.06'))?.q).toBe('dig');
    expect(indCk(at('V07', 'V07.01'))?.q).toBe('dig');
    expect(indCk(at('V11', 'V11.01'))?.q).toBe('rob');
    expect(indCk(at('V13', 'V13.03'))?.q).toBe('com');
    expect(indCk(at('V06', 'V06.07'))?.q).toBe('fi');
    expect(indCk(at('V10', 'V10.05'))?.q).toBe('mine');
    expect(indCk(at('V10', 'V10.03'))?.q).toBe('dax');
    expect(indCk(at('V02', 'V02.05'))).toBeUndefined();
    expect(indCk(at('V06', 'V06.99'))).toBeUndefined();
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
    // 数字服务问卷里「社区准则」「知识产权政策」两份选 Yes 才要，标条件
    expect(maybe).toEqual(['own', 'dir', 'auth', 'qup', 'qup']);
  });

  it('清单不随后面交了什么而缩短;上市公司不列公司文件,但 UBO / 董事证件照列(12-16 / 12-17)', () => {
    const s = seedCompany();
    s.f.doc_coi = 'coi.pdf';
    expect(materials(s).some(x => x.k === 'slot' && x.id === 'coi')).toBe(true);
    const l = materials(seedCompany({ listed: 'HKEX', c: 'HK' }));
    expect(l.some(x => x.k === 'slot')).toBe(false);
    expect(l.some(x => x.k === 'uboId') && l.some(x => x.k === 'dirId')).toBe(true);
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
    const s = seedCompany({ ind: 'V03.02.01' });
    const r = required(s, 'indck');
    expect(r).toHaveLength(12);
    expect(r).toContain(qk('dig', 'declOk'));
    // 挖矿:3 题必答 + 佐证上传 + 声明;题下的辖区名单是说明，不进必填
    const m = seedCompany({ ind: 'V10.05.01' });
    expect(required(m, 'indck')).toEqual([qk('mine', 's0_site'), qk('mine', 's0_pool'), qk('mine', 's0_jur'), qk('mine', 's0_evid'), qk('mine', 'declOk')]);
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

  it('FI 问卷(12-23):10 题不分板块 + 3 格佐证文件', () => {
    expect(QN.fi.num).toBe('flat');
    expect(QN.fi.sec[0].qs).toHaveLength(10);
    expect(QN.fi.docs?.map(d => d.id)).toEqual(['docAml', 'docLic', 'docRisk']);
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
    expect(materials(s).map(x => matFileKey(x))).toEqual(['doc_coi', 'doc_own', 'doc_dir', 'doc_nature', 'pid_me', 'mUboId', 'mDirId', 'mPoa', 'mAuth', 'qup_Communityguidelines', 'qup_IPcopyrightinfringementp']);
    // 注册证书:就地读出公司资料(预置场景默认走了 Corppass,那时不读件,这里先清掉来源)
    delete s.f.coSrc;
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

describe('12-15 ~ 12-17 决定', () => {
  it('上市公司的关联人与非上市一致:可选 UBO、硬要求含 UBO 与董事证件、董事证件是选填上传位', () => {
    const l = seedCompany({ listed: 'HKEX', c: 'HK' });
    expect(roleOpts(l)).toContain('ubo');
    // 12-18（D-48）：授权签署人只给填表人本人
    expect(roleOpts(l, { me: true })).toContain('signatory');
    expect(roleOpts(l, {})).not.toContain('signatory');
    expect(peopleReq(l).map(r => r.k)).toEqual(expect.arrayContaining(['ubo', 'director', 'signatory']));
    expect(needs(l, { roles: ['ubo'] })).toEqual(expect.arrayContaining(['ID', 'Address']));
    expect(dirIdOpt(l, { id: 'x', roles: ['director'] })).toBe(true);
  });

  it('上市:年报里 ≥ 25% 的主要股东预填为 UBO 卡片,Public float 跳过;已声明无 UBO 时不建', () => {
    const l = seedCompany({ listed: 'HKEX', c: 'HK' });
    l.f.lcShareholders = ['Harbourline Family Trust 41%', 'Small Holder 10%', 'Public float 49%'];
    seedDirectors(l);
    expect(l.people.filter(p => p.roles.includes('ubo')).map(p => [p.name, p.own])).toEqual([['Harbourline Family Trust', '41']]);
    const u = seedCompany({ listed: 'HKEX', c: 'HK' });
    u.f.noUbo = true;
    seedDirectors(u);
    expect(u.people.some(p => p.roles.includes('ubo'))).toBe(false);
  });

  it('上市申报 UEC:声明表整单一份,收在第一位 UEC 的卡片上(12-18 D-52)', () => {
    const l = seedCompany({ listed: 'HKEX', c: 'HK' });
    l.f.noUbo = true;
    l.people.push({ id: 'u1', name: 'U', email: '', phone: '', own: '', roles: ['uec'] });
    l.people.push({ id: 'u2', name: 'V', email: '', phone: '', own: '', roles: ['uec'] });
    expect(uecFormOnCard(l, l.people.find(p => p.id === 'u1')!)).toBe(true);
    // 第二位 UEC 的卡片上不再要一份
    expect(uecFormOnCard(l, l.people.find(p => p.id === 'u2')!)).toBe(false);
    expect(required(l, 'people')).toContain('doc_uec');
    expect(required(l, 'people')).not.toContain('uecf_u1');
  });

  it('授权签署人的职位按角色回填,客户改过不再覆盖,清空则恢复', () => {
    const p: Person = { id: 'a', name: 'A', email: '', phone: '', own: '', roles: ['signatory', 'director', 'ubo'] };
    syncTitle(p);
    expect(p.title).toBe('Director / UBO');
    p.roles = ['signatory', 'director'];
    syncTitle(p);
    expect(p.title).toBe('Director');
    p.title = 'CFO';
    p.titleAuto = false;
    p.roles = ['signatory', 'director', 'legalrep'];
    syncTitle(p);
    expect(p.title).toBe('CFO');
    p.title = '';
    syncTitle(p);
    expect(p.title).toBe('Director / Legal representative');
  });

  it('地址智能粘贴:文字拆到各字段,认不出返回 null', () => {
    expect(parseAddress('hello', 'SG')).toBeNull();
    expect(parseAddress('80 Robinson Road, #10-01, Singapore 068898', 'SG')).toMatchObject({ cc: 'SG', city: 'Singapore', post: '068898', l1: '80 Robinson Road', l2: '#10-01' });
    expect(parseAddress('350 Fifth Avenue, Suite 4100, New York, NY 10118, United States', 'US')).toMatchObject({ cc: 'US', state: 'NY', city: 'New York', post: '10118', l1: '350 Fifth Avenue', l2: 'Suite 4100' });
    expect(parseAddress('上海市浦东新区世纪大道100号 环球金融中心 58层 200120', 'SG')).toMatchObject({ cc: 'CN', city: '上海市', post: '200120', l1: '浦东新区世纪大道100号', l2: '环球金融中心', l3: '58层' });
  });

  it('地址智能粘贴:识别出的覆盖原值、没识别出的保持原值;客户一改就不再算预填', () => {
    const s = seedCompany();
    s.f.regAddrState = 'Central';
    applyAddrPaste(s, 'reg', parseAddress('80 Robinson Road, Singapore 068898', 'SG')!);
    expect([s.f.regAddr1, s.f.regAddrPost, s.f.regAddrState]).toEqual(['80 Robinson Road', '068898', 'Central']);
    expect(pastedField(s, 'regAddr1')).toBe(true);
    expect(pastedField(s, 'regAddrState')).toBe(false);
    s.f.regAddr1 = '81 Robinson Road';
    expect(pastedField(s, 'regAddr1')).toBe(false);
  });
});

describe('12-18 决定', () => {
  it('公司税务居住地最多 10 组,第 1 组沿用老字段名(D-43)', () => {
    const s = freshState();
    s.f.coi = 'SG';
    s.f.ctaxCountry = 'SG';
    expect(ctaxN(s)).toBe(1);
    expect(ctaxKeys(1)).toEqual(['ctaxCountry', 'ctin']);
    expect(ctaxKeys(2)).toEqual(['ctax2Country', 'ctin2']);
    ctaxAdd(s);
    s.f.ctax2Country = 'HK';
    expect(ctaxN(s)).toBe(2);
    expect(ctaxCountries(s)).toEqual(['SG', 'HK']);
    expect(required(s, 'tax')).toContain('ctin2');
    // 任一组是美国就按美国税务居民走
    s.f.ctax2Country = 'US';
    expect(usTaxRes(s)).toBe(true);
    expect(required(s, 'tax')).toContain('w9');
    // 上限 10 组,加满之后不再加
    for (let i = 0; i < 20; i++)
      ctaxAdd(s);
    expect(ctaxN(s)).toBe(MAX_TAX);
    expect(ctaxIdx(s)).toHaveLength(MAX_TAX);
  });

  it('删掉中间一组时后面的往前挪,不留空档(D-43)', () => {
    const s = freshState();
    s.f.coi = 'SG';
    s.f.ctaxCountry = 'SG';
    s.f.ctin = 'T1';
    ctaxAdd(s);
    s.f.ctax2Country = 'HK';
    s.f.ctin2 = 'T2';
    ctaxAdd(s);
    s.f.ctax3Country = 'MY';
    s.f.ctin3 = 'T3';
    ctaxRm(s, 2);
    expect(ctaxN(s)).toBe(2);
    expect(ctaxCountries(s)).toEqual(['SG', 'MY']);
    expect(s.f.ctin2).toBe('T3');
    expect(s.f.ctax3Country).toBeUndefined();
  });

  it('注册地不在所报税务辖区里时必填差异说明(D-44)', () => {
    const s = freshState();
    s.f.coi = 'SG';
    s.f.ctaxCountry = 'SG';
    expect(taxDiff(s)).toBe(false);
    expect(required(s, 'tax')).not.toContain('cTaxDiffReason');
    s.f.ctaxCountry = 'HK';
    expect(taxDiff(s)).toBe(true);
    expect(required(s, 'tax')).toContain('cTaxDiffReason');
    // 补回注册地那一组就不再问
    ctaxAdd(s);
    s.f.ctax2Country = 'SG';
    expect(taxDiff(s)).toBe(false);
    // 声明没有税务居住地时也不问
    const u = freshState();
    u.f.coi = 'SG';
    u.f.cNoTaxRes = true;
    expect(taxDiff(u)).toBe(false);
  });
});

describe('12-18 地址格式（ISO 20022）', () => {
  it('城市一律必填；州 / 省与邮编按该国有没有这一项判', () => {
    // 新加坡：没有州 / 省，有邮编
    expect(addrHasState('SG')).toBe(false);
    expect(addrHasPost('SG')).toBe(true);
    expect(addrReq('reg', 'SG')).toEqual(['regAddrCity', 'regAddrPost']);
    // 香港：两项都没有
    expect(addrHasState('HK')).toBe(false);
    expect(addrHasPost('HK')).toBe(false);
    expect(addrReq('reg', 'HK')).toEqual(['regAddrCity']);
    // 美国：两项都有
    expect(addrReq('reg', 'US')).toEqual(['regAddrState', 'regAddrCity', 'regAddrPost']);
    // 国家还没选：两格都先出
    expect(addrReq('biz', '')).toEqual(['bizState', 'bizCity', 'bizPost']);
  });

  it('注册地址按注册地判、营业地址按主要经营地判，都进 required(company)', () => {
    const s = seedCompany({ c: 'HK' });
    s.f.coi = 'HK';
    s.f.ppb = 'US';
    s.f.bizSame = false;
    const r = required(s, 'company');
    // 香港注册：只要城市，不要州 / 省和邮编
    expect(r).toContain('regAddrCity');
    expect(r).not.toContain('regAddrState');
    expect(r).not.toContain('regAddrPost');
    // 美国经营：州与邮编都要
    expect(r).toContain('bizState');
    expect(r).toContain('bizCity');
    expect(r).toContain('bizPost');
    // 开关开着时营业地址整段不要
    const u = seedCompany({ c: 'SG' });
    u.f.coi = 'SG';
    expect(required(u, 'company')).not.toContain('bizCity');
    expect(required(u, 'company')).toContain('regAddrPost');
  });

  it('智能粘贴不往该国没有的格里填', () => {
    const s = seedCompany({ c: 'HK' });
    s.f.coi = 'HK';
    applyAddrPaste(s, 'reg', { cc: 'HK', state: 'Kowloon', city: 'Hong Kong', post: '999077', l1: '18/F, 1 Harbour Road' });
    expect(s.f.regAddrCity).toBe('Hong Kong');
    expect(s.f.regAddr1).toBe('18/F, 1 Harbour Road');
    expect(s.f.regAddrState).toBeUndefined();
    expect(s.f.regAddrPost).toBeUndefined();
  });
});

describe('12-22:「50% 及以上由上市公司持有」不影响公司文件', () => {
  it('勾选前后公司文件槽位一致,已传的保留,公司文件不重开', () => {
    const s = seedCompany({ c: 'HK' });
    s.f.coi = 'HK';
    const before = slots(s);
    s.f.doc_own = 'register.pdf';
    s.done.docs = true;
    s.people.push({ id: 'u9', name: 'U', email: '', phone: '', own: '60', roles: ['ubo'] });
    expect(resetLoss(s, 'listcoParent').some(x => x.kind === 'file')).toBe(false);
    applyReset(s, 'listcoParent');
    expect(slots(s)).toEqual(before);
    expect(s.f.doc_own).toBe('register.pdf');
    expect(s.done.docs).toBe(true);
    // 只免识别 UBO:UBO 摘掉,材料须知不列 UBO 证件
    expect(s.people.some(p => p.roles.includes('ubo'))).toBe(false);
    expect(materials(s).map(x => matFileKey(x))).toContain('doc_own');
    expect(materials(s).map(x => matFileKey(x))).not.toContain('mUboId');
  });

  it('原先申报了 UEC 的,勾选后去掉 UEC 声明表', () => {
    const s = seedCompany({ c: 'HK' });
    applyReset(s, 'noUbo');
    expect(slots(s).map(x => x.id)).toContain('uec');
    s.f.doc_uec = 'uec.pdf';
    applyReset(s, 'listcoParent');
    expect(s.f.noUbo).toBe(false);
    expect(s.f.doc_uec).toBeUndefined();
    expect(slots(s).map(x => x.id)).not.toContain('uec');
  });
});

describe('12-23 决定', () => {
  it('删除人员：连同为他上传的材料一起去掉;本人删不掉', () => {
    const s = seedCompany();
    s.people.push({ id: 'p9', name: 'Lee', email: '', phone: '', own: '', roles: ['director'] });
    prepUpload(s, 'pid_p9', { name: 'lee.pdf', size: 1 });
    removePerson(s, 'p9');
    expect(s.people.some(p => p.id === 'p9')).toBe(false);
    expect(s.f.pid_p9).toBeUndefined();
    expect(s.files.pid_p9).toBeUndefined();
    s.people.unshift({ id: 'me', me: true, name: 'You', email: '', phone: '', own: '', roles: ['signatory'] });
    removePerson(s, 'me');
    expect(s.people.some(p => p.me)).toBe(true);
  });

  it('企业业务画像不再收「上述来源合计金额」', () => {
    expect(required(seedCompany(), 'business')).not.toContain('sofAmt');
  });
});

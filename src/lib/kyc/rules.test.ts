import { describe, expect, it } from 'vitest';
import { applyReset, seedCompany } from './mutations';
import { qk } from './questionnaire';
import { agrDone, agreements, flowIdx, needs, nextStep, required, resetLoss, slots, stepId, tasks } from './rules';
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

describe('必填集', () => {
  it('美国税表跟着 usEntity 走:没答时不要 W-8BEN-E', () => {
    const s = freshState();
    s.f.coi = 'US';
    expect(required(s, 'tax')).not.toContain('w8e');
    s.f.usEntity = 'no';
    expect(required(s, 'tax')).toContain('w8e');
    s.f.usEntity = 'yes';
    expect(required(s, 'tax')).toEqual(expect.arrayContaining(['w9']));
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
  });
});

describe('人员要求', () => {
  it('非上市:签署人要证件 + 地址 + 活体(非仅 HK Hub)', () => {
    const s = seedCompany();
    expect(needs(s, { roles: ['signatory'] })).toEqual(['ID', 'Liveness', 'Address']);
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

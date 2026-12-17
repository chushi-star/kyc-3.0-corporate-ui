/*
  生成规则数据的 en / zh 词条:src/i18n/locales/{en,zh}/kyc-data.json(`kycData.<slug>`)。
  英文取自 src/lib/kyc/data.ts、questionnaire.ts;中文先查 tools/legacy-zh.json(demo9 的中英词典),
  再查 tools/kyc-data-zh-extra.json(词典里没有、手工补的),都没有就留英文并在输出里列出来。
  运行:node tools/gen-kyc-i18n.ts
*/
/* eslint-disable no-console -- 命令行工具,输出就是用途 */
import fs from 'node:fs';
import path from 'node:path';
import * as D from '../src/lib/kyc/data.ts';
import { slugKey } from '../src/lib/kyc/i18n-key.ts';
import { QN } from '../src/lib/kyc/questionnaire.ts';

const root = path.resolve(import.meta.dirname, '..');
const dict: Record<string, string> = JSON.parse(fs.readFileSync(path.join(root, 'tools/legacy-zh.json'), 'utf8'));
const extraPath = path.join(root, 'tools/kyc-data-zh-extra.json');
const extra: Record<string, string> = fs.existsSync(extraPath) ? JSON.parse(fs.readFileSync(extraPath, 'utf8')) : {};

const texts = new Set<string>();
function add(v: unknown) {
  if (typeof v === 'string' && v.trim())
    texts.add(v);
}

D.INDUSTRIES.forEach(i => add(i.n));
Object.values(D.IND_TREE).forEach(l2s => l2s.forEach((l2) => {
  add(l2[1]);
  l2[2].forEach(l3 => add(l3[1]));
}));
D.IND_CK.forEach(c => add(c.t));
[D.BASE, ...D.SERVICES].forEach((x) => {
  add(x.n);
  add(x.d);
});
D.EXCH.forEach(x => add(x[1]));
D.CO_TYPES.forEach(add);
D.RAQ.forEach((q) => {
  add(q[1]);
  q[2].forEach(o => add(o[1]));
});
[...D.PURPOSE_CORP, ...D.AMT, ...D.FREQ, ...D.SOF_CORP, ...D.AI_DECL].forEach(add);
D.PARTNER.forEach((x) => {
  add(x.t);
  add(x.d);
});
D.ROLES.forEach(x => add(x[1]));
[...D.AI_COR, D.AI_NONE].forEach((x) => {
  add(x.t);
  add(x.d);
  add(x.ttl);
  add(x.note);
  x.docs?.forEach((d) => {
    add(d[1]);
    add(d[2]);
  });
});
add(D.AI_ACK);
Object.values(D.IRS).forEach((x) => {
  add(x[0]);
  add(x[2]);
});
D.LV_REASON.forEach(add);
['Certificate of Incorporation', 'Certificate of Incumbency', 'Memorandum and Articles of Association', 'Shareholder Register', 'Shareholder Structure Chart', 'Director Register', 'Website with business nature', 'Declaration of business contracts', 'Business plan'].forEach(add);

function walkQ(q: any) {
  add(q.q);
  add(q.sub);
  add(q.up);
  add(q.ph);
  add(q.none);
  (q.o ?? []).forEach((o: any) => Array.isArray(o) ? add(typeof o[1] === 'string' && o.length === 2 && !['num', 'ta'].includes(o[1]) ? o[1] : o[0]) : add(o));
  (q.m ?? []).forEach((m: string[]) => m.forEach(add));
  (q.x ?? []).forEach(walkQ);
}
Object.values(QN).forEach((n) => {
  add(n.t);
  add(n.src);
  add(n.intro);
  if (n.pick) {
    add(n.pick.q);
    n.pick.o.forEach(o => add(o[1]));
  }
  n.sec.forEach((sec) => {
    add(sec.t);
    sec.qs.forEach(walkQ);
  });
  n.docs?.forEach((d) => {
    add(d.t);
    d.items.forEach(add);
  });
});
// 问卷的 Yes / No / N/A 与频率选项
[['yes', 'Yes'], ['no', 'No'], ['na', 'N/A']].forEach(x => add(x[1]));

const en: Record<string, string> = {};
const zh: Record<string, string> = {};
const miss: string[] = [];
for (const t of [...texts].sort()) {
  const k = slugKey(t);
  if (en[k]) {
    // 只差大小写的同一句(行业 L2 / L3 同名)共用一条
    if (en[k].toLowerCase() !== t.toLowerCase())
      throw new Error(`slug 撞车:${k}\n  ${en[k]}\n  ${t}`);
    continue;
  }
  en[k] = t;
  const z = extra[t] ?? dict[t] ?? dict[t.trim()];
  if (z) {
    zh[k] = z;
  }
  else {
    zh[k] = t;
    miss.push(t);
  }
}
const write = (lang: string, v: Record<string, string>) => fs.writeFileSync(path.join(root, `src/i18n/locales/${lang}/kyc-data.json`), `${JSON.stringify({ kycData: v }, null, 2)}\n`);
write('en', en);
write('zh', zh);
fs.writeFileSync(path.join(root, 'tools/kyc-data-zh-missing.json'), `${JSON.stringify(Object.fromEntries(miss.map(m => [m, ''])), null, 1)}\n`);
console.log(`${Object.keys(en).length} 条,中文缺 ${miss.length} 条 → tools/kyc-data-zh-missing.json`);

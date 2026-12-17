/*
  查 demo9 词典里某句英文的中文(写 kyc.json 页面文案时用)。词典按原句精确匹配,查不到会提示。
  node tools/zh.ts "Company details" "Save and continue"
  node tools/zh.ts --grep "checklist"     # 模糊搜英文
*/
/* eslint-disable no-console -- 命令行工具,输出就是用途 */
import fs from 'node:fs';
import path from 'node:path';
import process from 'node:process';

const dict: Record<string, string> = JSON.parse(fs.readFileSync(path.resolve(import.meta.dirname, 'legacy-zh.json'), 'utf8'));
const args = process.argv.slice(2);
if (args[0] === '--grep') {
  const q = args[1].toLowerCase();
  Object.entries(dict).filter(([k]) => k.toLowerCase().includes(q)).forEach(([k, v]) => console.log(`${k}\n  → ${v}`));
}
else {
  args.forEach(a => console.log(`${a}\n  → ${dict[a] ?? dict[a.trim()] ?? '(词典里没有)'}`));
}

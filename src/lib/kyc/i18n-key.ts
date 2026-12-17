/**
 * 规则数据里的英文取值 → i18n key 片段。数据表里很多选项没有代码(目的、金额档、问卷选项…),
 * 取值本身又要原样存进状态(规则按它比对),所以按英文原文算一个稳定的 slug 当 key。
 * `tools/gen-kyc-i18n.ts` 生成词条时用的是同一个函数,两边必须一致。
 */
export function slugKey(text: string): string {
  const words = text
    .normalize('NFKD')
    .replace(/\p{M}/gu, '')
    .replace(/&/g, ' and ')
    .replace(/%/g, ' pct ')
    .replace(/\+/g, ' plus ')
    .replace(/[^a-z0-9]+/gi, ' ')
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  const head = words.slice(0, 8).map((w, i) => i ? w[0].toUpperCase() + w.slice(1).toLowerCase() : w.toLowerCase()).join('');
  // 长句只取前 8 个词,再拼一段原文哈希防撞
  if (words.length <= 8)
    return head || 'empty';
  let h = 0;
  for (const c of text)
    h = (h * 31 + c.charCodeAt(0)) >>> 0;

  return `${head}_${h.toString(36)}`;
}

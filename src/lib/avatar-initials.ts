/*
  头像里摆的那几个字,由名字推出,同时给出字形类别,让头像按类别挑字号
  (两个拉丁字母、两个汉字、一个 emoji 的视觉宽度差很多,同一个字号必有一种会顶出圆)。
  一律按字形簇(grapheme)取,不按 UTF-16 单元:`'🙂'.slice(0, 1)` 是半个代理对,`👨‍👩‍👧` 按码点切也会拆碎。
*/

export type AvatarTextKind = 'latin' | 'cjk' | 'emoji';

export interface AvatarText {
  text: string;
  kind: AvatarTextKind;
  /** 字形簇个数(1 或 2),头像按它挑字号;不用 `text.length`(emoji 是两个 UTF-16 单元) */
  count: 1 | 2;
}

/** 国旗 emoji 由两个区域指示符拼成,不属于 Extended_Pictographic,得单列 */
const EMOJI = /[\p{Extended_Pictographic}\p{Regional_Indicator}]/u;
const CJK = /[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}\p{Script=Hangul}]/u;
const WORD_START = /[\p{L}\p{N}]/u;
const FALLBACK = '?';

const segmenter = new Intl.Segmenter(undefined, { granularity: 'grapheme' });

function graphemes(value: string): string[] {
  return Array.from(segmenter.segment(value), s => s.segment);
}

function pickAvatarText(name: string): Omit<AvatarText, 'count'> {
  const chars = graphemes(name.trim()).filter(c => c.trim() !== '');
  const first = chars[0];
  if (first === undefined)
    return { text: FALLBACK, kind: 'latin' };

  if (EMOJI.test(first))
    return { text: first, kind: 'emoji' };

  if (CJK.test(first)) {
    const second = chars[1];

    return { text: second !== undefined && CJK.test(second) ? `${first}${second}` : first, kind: 'cjk' };
  }

  // 以符号 / emoji 开头的词不算词
  const words = name.trim().split(/\s+/).map(graphemes).filter(word => WORD_START.test(word[0] ?? ''));
  const head = words[0];
  const tail = words.at(-1);
  if (head === undefined || tail === undefined)
    return { text: first.toUpperCase(), kind: 'latin' };
  if (words.length === 1)
    return { text: head.slice(0, 2).join('').toUpperCase(), kind: 'latin' };

  return { text: `${head[0]}${tail[0]}`.toUpperCase(), kind: 'latin' };
}

/**
 * 头像文字:emoji 开头只摆这一个;汉字 / 假名 / 谚文开头取前两个这类字(跳过空格);
 * 其余取首尾两个词的首字母大写,只有一个词取前两个字母;什么都取不到为 `?`。
 */
export function avatarText(name: string): AvatarText {
  const result = pickAvatarText(name);

  return { ...result, count: graphemes(result.text).length > 1 ? 2 : 1 };
}

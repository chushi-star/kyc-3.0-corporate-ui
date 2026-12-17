/*
  地址智能粘贴(PRD ONB-02 §2.3「地址智能粘贴」,12-17 决定)。
  客户把整段地址(文字,或截图 / 照片经 OCR 得到的文字)贴进来,拆到州省 / 城市 / 邮编 / 地址第 1–3 行。
  这里是纯函数;真实环境的 OCR 与地址解析由后端服务做,本 demo 用规则近似,图片的 OCR 用样例文字代替。
*/

export type AddrWhich = 'reg' | 'biz';
export type AddrPart = 'state' | 'city' | 'post' | 'l1' | 'l2' | 'l3';

/** 识别结果:识别出的各项 + 从文本里认出的国家(认不出为空串) */
export type ParsedAddr = Partial<Record<AddrPart, string>> & { cc: string };

/** 每个分区的字段 key(与公司信息页的表单字段一致) */
export const ADDR_KEYS: Record<AddrWhich, Record<AddrPart, string>> = {
  reg: { state: 'regAddrState', city: 'regAddrCity', post: 'regAddrPost', l1: 'regAddr1', l2: 'regAddr2', l3: 'regAddr3' },
  biz: { state: 'bizState', city: 'bizCity', post: 'bizPost', l1: 'bizAddr1', l2: 'bizAddr2', l3: 'bizAddr3' },
};

/** 图片上限 10 MB,只收 JPG / PNG */
export const PASTE_IMG_MAX = 10 * 1024 * 1024;
export const pasteImgOk = (f: { type: string; size: number }) => /^image\/(?:png|jpe?g)$/i.test(f.type) && f.size <= PASTE_IMG_MAX;

/** demo:图片的 OCR 用这几条样例地址代替(按该分区应在的国家给一条) */
export const OCR_SAMPLE: Record<string, string> = {
  SG: '1 Raffles Place\n#20-61 One Raffles Place Tower 2\nSingapore 048616',
  CN: '上海市浦东新区世纪大道100号 环球金融中心 58层 200120',
  HK: '15 Queen\u2019s Road Central, 20/F Alexandra House, Central, Hong Kong',
  US: '350 Fifth Avenue, Suite 4100, New York, NY 10118, United States',
  GB: '30 St Mary Axe, Level 12, London EC3A 8BF, United Kingdom',
};

const COUNTRY_RE: [string, RegExp][] = [
  ['SG', /\b(?:republic of )?singapore\b|新加坡/i],
  ['HK', /\bhong kong(?: sar)?\b|香港(?:特别行政区)?/i],
  ['CN', /\b(?:people'?s republic of china|mainland china|china|prc)\b|中华人民共和国|中国/i],
  ['US', /\b(?:united states(?: of america)?|usa|u\.s\.a?\.?)$|\bunited states\b|美国/i],
  ['GB', /\b(?:united kingdom|uk|england)\b|英国/i],
  ['MY', /\bmalaysia\b|马来西亚/i],
  ['AE', /\b(?:united arab emirates|uae)\b|阿联酋/i],
  ['AU', /\baustralia\b|澳大利亚/i],
  ['JP', /\bjapan\b|日本/i],
];
const POST_RE: Record<string, RegExp> = {
  SG: /\b\d{6}\b/,
  US: /\b\d{5}(?:-\d{4})?\b/,
  GB: /\b[A-Z]{1,2}\d[A-Z\d]?\s?\d[A-Z]{2}\b/i,
  CN: /(?:^|\D)(\d{6})(?!\d)/,
  MY: /\b\d{5}\b/,
  AU: /\b\d{4}\b/,
  JP: /\b\d{3}-\d{4}\b/,
};
const UNIT_RE = /^(?:#|unit\b|suite\b|ste\b|floor\b|fl\b|level\b|lvl\b|room\b|rm\b|apt\b|flat\b|\d+(?:st|nd|rd|th)\s+floor)/i;

/**
 * 拆地址。`expected` 是这个分区应在的国家(注册地址 = 注册地,营业地址 = 主要经营地),文本里认不出国家时按它认邮编格式。
 * 什么都认不出(没有门牌数字、没有国家、也没有中文地址用字)返回 null —— 页面提示「抱歉，没有识别成功」。
 */
export function parseAddress(raw: string, expected = ''): ParsedAddr | null {
  let t = String(raw || '').replace(/\r/g, '').trim();
  if (!t)
    return null;
  if (!/\d/.test(t) && !COUNTRY_RE.some(([, re]) => re.test(t)) && !/[省市区县路街道巷号弄]/.test(t))
    return null;

  const r: ParsedAddr = { cc: COUNTRY_RE.find(([, re]) => re.test(t))?.[0] ?? '' };
  // 中文地址以省 / 直辖市开头的认作中国
  if (!r.cc && /^(?:北京|上海|天津|重庆)|^[\u4E00-\u9FA5]{2,3}(?:省|自治区)/.test(t))
    r.cc = 'CN';
  const c0 = r.cc || expected;

  // 邮编:按国家格式认那一段
  const pm = t.match(POST_RE[c0] ?? /\b\d{4,6}\b/);
  if (pm) {
    r.post = (pm[1] ?? pm[0]).trim();
    t = t.replace(r.post, ' ');
  }
  for (const [, re] of COUNTRY_RE)
    t = t.replace(new RegExp(re.source, 'gi'), ' ');

  if (/[\u4E00-\u9FA5]/.test(t)) {
    t = t.replace(/[，,;；\n]+/g, ' ').replace(/\s+/g, ' ').trim();
    let m = t.match(/^(.+?(?:省|自治区))/);
    if (m) {
      r.state = m[1];
      t = t.slice(m[1].length).trim();
    }
    m = t.match(/^(北京|上海|天津|重庆)市?/);
    if (m) {
      r.city = `${m[1]}市`;
      t = t.slice(m[0].length).trim();
    }
    else {
      m = t.match(/^(.+?(?:市|自治州|地区|盟))/);
      if (m) {
        r.city = m[1];
        t = t.slice(m[1].length).trim();
      }
    }
    let parts = t.split(' ').filter(Boolean);
    if (parts.length === 1) {
      const k = parts[0].match(/^(.*?号)(.+)$/);
      if (k)
        parts = [k[1], k[2]];
    }
    r.l1 = parts[0];
    r.l2 = parts[1];
    r.l3 = parts.slice(2).join(' ');
  }
  else {
    const units: string[] = [];
    const rest: string[] = [];
    t.split(/\s*[\n,;]\s*/).map(x => x.trim()).filter(Boolean).forEach((p) => {
      if (!r.state && c0 === 'US' && /^[A-Z]{2}$/.test(p)) {
        r.state = p;

        return;
      }
      if (!r.state && /\b(?:state|province|prefecture)\b/i.test(p)) {
        r.state = p;

        return;
      }
      (UNIT_RE.test(p) || /#\d/.test(p) ? units : rest).push(p);
    });
    // 门牌与街道进第 1 行,楼宇 / 楼层 / 单元依次进第 2、3 行,放不下的并入第 3 行
    let street = rest.findIndex(p => /\d/.test(p));
    if (street < 0)
      street = 0;
    r.l1 = rest.splice(street, 1)[0] ?? units.shift();
    if (c0 === 'SG' || c0 === 'HK') {
      r.city = c0 === 'SG' ? 'Singapore' : 'Hong Kong';
    }
    else {
      const ci = rest.map((p, i) => [p, i] as const).reverse().find(([p]) => !/\d/.test(p));
      if (ci) {
        r.city = ci[0];
        rest.splice(ci[1], 1);
      }
    }
    const more = [...units, ...rest];
    r.l2 = more[0];
    r.l3 = more.slice(1).join(', ');
  }

  (Object.keys(r) as (keyof ParsedAddr)[]).forEach((k) => {
    if (k !== 'cc' && !r[k])
      delete r[k];
  });
  if (!r.l1 && !r.city && !r.post)
    return null;

  return r;
}

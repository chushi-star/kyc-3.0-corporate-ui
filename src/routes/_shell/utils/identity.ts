import type { KycState } from '@/lib/kyc';
import { useTranslation } from 'react-i18next';
import { idRegion, isGov, liveReq, LV_REASON, lvOther, me, MOCK_ADDR, mockId, needLiveness, nextStep, parseD, titleCase } from '@/lib/kyc';
import { useKyc } from '@/store';

/*
  填表人本人的身份核验(证件 + 活体)的私有逻辑。只有企业线:demo 里 `ind()` 的分支(稍后上传、手填后核对、idDiff)全删了。
  纯函数入参是状态,改状态的入参是草稿(在 `update(d => …)` 里调)。
*/

/** demo 里所有「刚刚」的时间戳都是这一个固定值;展示时换成当前语言的「今天 9:41」 */
export const NOW = 'Today, 9:41';

/** 证件已传的面;身份已完成但没留面记录时按证件类型补齐 */
export function idImgs(s: KycState): string[] {
  const f = s.f;

  return f.idImgs ?? (f.idType === 'id' ? ['front', 'back'] : f.idType === 'passport' ? ['front'] : []);
}
/** 身份证(NRIC 等)必须两面都传 */
const idComplete = (s: KycState) => !!s.f.idImgs && (s.f.idType !== 'id' || s.f.idImgs.includes('back'));
export const hasIdDoc = (s: KycState) => ['id', 'passport'].includes(s.f.idType) && (idComplete(s) || (!s.f.idImgs && !!s.done.identity));
/** 每一面的来源:pdf 文件 / 图片 */
export const idSrc = (s: KycState, side: string): 'pdf' | 'photo' => s.f.idSrc?.[side] === 'pdf' ? 'pdf' : 'photo';
export function idFile(s: KycState, side: string): string {
  const base = s.f.idType === 'passport' ? 'passport_photo_page' : side === 'back' ? 'id_other_side' : 'id_photo_side';

  return `${base}.${idSrc(s, side) === 'pdf' ? 'pdf' : 'jpg'}`;
}
export const lvFailed = (s: KycState) => !!s.lv.failed;
/** 厂商页面上显示的失败原因(示意,本端不解析) */
export const lvReason = (n: number) => LV_REASON[Math.min(n, 3) - 1] ?? LV_REASON[0];

/* ---------------- 文案 key(证件名 / 证件号叫法随地区变) ---------------- */

type DocKey = 'passport' | 'nric' | 'govId' | 'singpass' | 'iamsmart' | 'id';
export function docKey(s: KycState, t: string | undefined): DocKey {
  if (t === 'id')
    return idRegion(s) === 'SG' ? 'nric' : 'govId';

  return t === 'passport' || t === 'singpass' || t === 'iamsmart' ? t : 'id';
}
type IdNoKey = 'passport' | 'nric' | 'id' | 'singpass' | 'iamsmart' | 'any';
function idNoKey(s: KycState, t: string | undefined): IdNoKey {
  if (t === 'id')
    return idRegion(s) === 'SG' ? 'nric' : 'id';

  return t === 'passport' || t === 'singpass' || t === 'iamsmart' ? t : 'any';
}

/** 本组页面共用的文案拼装 */
export function useIdText() {
  const { t } = useTranslation();
  const s = useKyc();
  const passport = s.f.idType === 'passport';

  return {
    docName: (type: string | undefined = s.f.idType) => t(`kycIdentity.doc.${docKey(s, type)}`),
    idNoLabel: (type: string | undefined = s.f.idType) => t(`kycIdentity.idNo.${idNoKey(s, type)}`),
    /** 上传槽标题 */
    sideLabel: (side: string) => t(passport ? 'kycIdentity.side.passportPage' : side === 'back' ? 'kycIdentity.side.other' : 'kycIdentity.side.photo'),
    sideHint: (side: string) => passport ? '' : t(side === 'back' ? 'kycIdentity.side.otherHint' : 'kycIdentity.side.photoHint'),
    /** 缩略图 / 大图下的面名 */
    sideName: (side: string) => t(side === 'back' ? 'kycIdentity.side.other' : passport ? 'kycIdentity.doc.passport' : 'kycIdentity.side.photo'),
    /** 质检提示里的面(小写,嵌在句中) */
    qcSide: (side: string | null) => t(passport ? 'kycIdentity.qc.sidePassport' : side === 'back' ? 'kycIdentity.qc.sideOther' : 'kycIdentity.qc.sidePhoto'),
    when: (v: string | undefined) => !v ? t('kycIdentity.earlier') : v === NOW ? t('kycIdentity.todayAt') : v,
  };
}

/* ---------------- 改状态 ---------------- */

/** 选证件类型(demo `A.idType`):换类型就把上一种留下的读取结果与来源清掉 */
export function pickIdType(d: KycState, v: string) {
  d.f.idType = v;
  for (const k of ['liveAt', 'poiOk', 'idImgs', 'idSrc', 'addrSrc', 'phoneSrc'])
    delete d.f[k];
}

/**
 * 读证件 / 政府授权回填(demo `ocr` + `afterOcr` 的企业线)。
 * 国籍以证件为准(demo 中证件国籍 = 本人国籍,没有就按注册国);证件只补空字段,政府授权直接覆盖。
 * 读完同步到人员名单里本人那条。返回下一页(确认页)。
 */
export function readId(d: KycState): string {
  const f = d.f;
  const t = f.idType;
  const gv = isGov(d);
  const docNat = f.nationality || f.coi;
  if (docNat)
    f.nationality = docNat;
  const m = mockId(d);
  if (t === 'singpass' || (t === 'id' && idRegion(d) === 'SG'))
    m.idNo = 'S8812345D';
  else if (t === 'id')
    m.idNo = ({ HK: 'A123456(7)', CN: '110101199206021234' } as Record<string, string>)[f.nationality] ?? 'ID1234567';
  if (t === 'passport' && /^S\d/.test(m.idNo))
    m.idNo = 'K1234567A'; // 新加坡护照号
  if (t === 'iamsmart') {
    m.idNo = 'A123456(7)';
    delete m.pob; // iAM Smart 不提供出生地
  }
  if (gv)
    delete m.idExpiry;
  for (const k in m) {
    if (gv || !f[k])
      f[k] = m[k];
  }
  if (gv)
    f.idExpiry = '';
  // 政府授权 / 新加坡 NRIC 背面带住址;政府授权还带手机号
  const src = t === 'singpass' ? 'Singpass' : t === 'iamsmart' ? 'iAM Smart' : t === 'id' ? 'NRIC' : '';
  const a = t === 'iamsmart' ? MOCK_ADDR.HK : (t === 'singpass' || (t === 'id' && idRegion(d) === 'SG')) ? MOCK_ADDR.SG : null;
  if (a && (gv || !f.addr1)) {
    Object.assign(f, a);
    f.addrSrc = src;
  }
  if (gv && !f.phone) {
    f.phone = t === 'iamsmart' ? '9123 4567' : '8123 4567';
    f.phoneSrc = src;
  }
  syncMe(d, false);
  // Vision X 送检(真伪)客户看不到,不做
  f.poiOk = true; // 证件 / 政府授权已经读到:剩下的是核对资料和活体
  if (!liveReq(d))
    d.done.identity = true; // 不需要活体的路径:读到证件就是全部做完了

  return 'task/identity/confirm';
}

/**
 * 证件上的姓名 / 生日 / 国籍同步到人员名单里本人那条。
 * 读证件时只补空的(`force` = false,人员页上已填的不覆盖);确认页提交时以确认过的为准(`force` = true)。
 */
export function syncMe(d: KycState, force: boolean) {
  const p = me(d);
  const f = d.f;
  if (!p)
    return;
  if (f.fullName && (force || !p.name || p.name === 'You'))
    p.name = titleCase(String(f.fullName));
  if (f.dob && (force || !parseD(p.dob)))
    p.dob = f.dob;
  if (f.nationality && (force || !p.nat))
    p.nat = f.nationality;
}

/**
 * 本人核验做完(demo `finishIdentity`):回 `ret`(人员页),人员页本身是从复核页「修改」进来的就把 `ret2` 接上。
 * 返回要去的页面;toast 由页面弹。
 */
export function finishIdentity(d: KycState, route: string): string {
  if (route === 'task/identity/face/vendor')
    d.f.liveAt = NOW; // 只有厂商回传通过才算做过活体
  d.done.identity = true;
  const r = d.ret || nextStep(d, route);
  d.ret = r === 'task/people' ? d.ret2 : null;
  d.ret2 = null;

  return r;
}

/** 确认页之后(demo `afterConfirm`):iAM Smart 免活体;要活体的去活体页,否则直接完成 */
export function afterConfirm(d: KycState, route: string): string {
  if (d.f.idType === 'iamsmart' || d.done.identity || d.f.liveAt)
    return finishIdentity(d, route);
  if (needLiveness(d) || d.f.idType === 'singpass') {
    d.f.poiOk = true; // POI 已通过:中途退出后回来仍为已完成,活体可继续

    return 'task/identity/face';
  }

  return finishIdentity(d, route);
}

/** 切换活体厂商(由客户点击触发,本端不自动切) */
export function lvSwitch(d: KycState) {
  const o = lvOther(d);
  d.lv = { v: o, n: 0, failed: false, tried: [...d.lv.tried, o] };
}

/** 厂商回传失败:次数按申请累计、跨会话不清零;到 3 次立即置 Failed */
export function lvFail(d: KycState) {
  d.lv.n += 1;
  if (d.lv.n >= 3)
    d.lv.failed = true;
}

/** 质检结论:不通过的原因码(同 `QC_MSG` 的 key);null = 通过 */
export type QcCode = 'side' | 'cut' | 'blur' | 'glare';
export const QC_CODES: QcCode[] = ['side', 'cut', 'blur', 'glare'];

import type { DocSlot, KycState } from '@/lib/kyc';
import { addFile, company, coRegNo, CP_SSIC, isListed, listedData, slotOk, slots, slotType } from '@/lib/kyc';

/*
  公司信息 / 公司文件两页私有的改状态动作(移植自 demo 的 A.coSrc / A.fetchCo / A.upload 的 doc_coi 分支 / A.uploadAll)。
  入参是 store `update` 给的草稿;模拟延迟、跳转、提示留在页面。
*/

/** Corppass 取数中的过渡页停多久(ms),照 demo */
export const CORPPASS_MS = 1600;
/** 上市公司按交易所 + 股票代码取公开披露要多久(ms) */
export const LISTED_FETCH_MS = 1200;
/** 「一次全部上传」归类要多久(ms) */
export const UPLOAD_ALL_MS = 1600;

export type CoSrc = 'corppass' | 'coi' | 'manual';

/** 换来源(含「换一种方式」= 清空来源回到选择页):核验标记一律作废,已填的公司信息保留 */
export function setCoSrc(d: KycState, v: CoSrc | '') {
  ['coFromReg', 'coFromCp', 'coOcr'].forEach(k => delete d.f[k]);
  if (v && v !== 'corppass')
    d.f.coSrc = v;
  else
    delete d.f.coSrc;
}

/** Corppass(Myinfo Business)授权回来:注册处信息 + 主营活动(SSIC),注册证书一格视为已核验 */
/**
 * 公司信息页上会被系统自动填的字段,按页面上的显示顺序(上市:法定名称在前)。
 * 取数时这些格先显示骨架,回来后按这个顺序逐格填入(见 useFieldFx)。
 */
export function coFillKeys(listed: boolean) {
  return [
    ...(listed ? ['coName', 'coNameEn', 'regNo'] : ['regNo', 'coName', 'coNameEn']),
    'incDate',
    'coType',
    'regAddrCity',
    'regAddrPost',
    'regAddr1',
    'regAddr2',
    'regAddr3',
  ];
}

export function fillFromCorppass(d: KycState) {
  const ssic = CP_SSIC[d.f.coi];
  Object.assign(d.f, company(d), { coSrc: 'corppass', regNo: coRegNo(d), coFromReg: true, coFromCp: true, ssic: ssic?.[0], ssicName: ssic?.[1] });
}

/** 注册证书传完要不要读(OCR):只在「上传注册证书」这个来源下读,不覆盖别的来源 */
export const coiReadable = (s: KycState) => !isListed(s) && s.f.coSrc === 'coi' && !!s.f.doc_coi;

export function readCoi(d: KycState) {
  Object.assign(d.f, company(d), { regNo: coRegNo(d), coOcr: true });
}

/** 上市:交易所公开披露取数(demo 的 fetchCo 上市分支;非上市分支在 demo 里没有入口,不移植) */
export function fillListed(d: KycState) {
  Object.assign(d.f, company(d), listedData(d), { coFetched: true });
}

/**
 * 「一次全部上传」要补的格。文件类型选了注册证书的那几格由注册证书那一格一并覆盖、
 * 选了网站的那一格要的是网址不是文件 —— 这两种都不算进要传的文件里。
 */
export function uploadAllTodo(s: KycState): DocSlot[] {
  return slots(s).filter((d) => {
    const t = slotType(s, d);

    return !slotOk(s, d) && t !== 'Certificate of Incorporation' && t !== 'Website with business nature';
  });
}

/** 一次最多选几份(12-23 MVP) */
export const UPLOAD_ALL_MAX = 10;

/**
 * 12-23 MVP:只收本页的公司文件;再点一次是追加，已归好的不动;归不进任何一格的进「未识别」,由客户指派或删掉。
 * 演示里：还缺两格以上时最后一份模拟成认不出来;全都齐了再点，模拟多传了一份认不出来的。返回归好了几份。
 */
export function uploadAll(d: KycState, todo: DocSlot[]): number {
  const fit = todo.length > 1 ? todo.slice(0, -1) : todo;
  fit.forEach(x => addFile(d, `doc_${x.id}`));
  if (todo.length !== 1) {
    d.unsorted ??= [];
    const un = d.unsorted;
    un.push({ n: `scan_${String(un.length + 1).padStart(2, '0')}.pdf`, size: Math.round(1.2 * 1024 * 1024) });
  }

  return fit.length;
}

/** 把一份未识别的文件放进某一格(追加到那一格) */
export function unsortedAssign(d: KycState, i: number, slot: string) {
  const un = d.unsorted ?? [];
  const x = un[i];
  if (!x)
    return;
  const k = `doc_${slot}`;
  const fs = [...(d.files[k] ?? []), x];
  d.files[k] = fs;
  d.f[k] = fs.map(y => y.n).join(', ');
  un.splice(i, 1);
}

export function unsortedDel(d: KycState, i: number) {
  d.unsorted?.splice(i, 1);
}

/** 现在该不该从所有权文件提取 UBO(同 extractUbo 的前置条件;条件不成立时别去 update,省一次整份替换) */
export function shouldExtractUbo(s: KycState): boolean {
  const own = slots(s).find(x => x.id === 'own');

  return !isListed(s) && !s.f.listcoParent && !s.f.uboX && !!own && slotOk(s, own);
}

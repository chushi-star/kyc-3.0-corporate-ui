import type { TFunction } from 'i18next';
import type { KycState, Rfi } from '@/lib/kyc';
import {
  agreements,
  ccReuse,
  ctaxCountries,
  ctaxIdx,
  ctaxKeys,
  dmy,
  hasUsInd,
  indCk,
  invApplying,
  invBasis,
  needContact,
  needInv,
  needRaq,
  PARTNER,
  pDocs,
  personStatus,
  QN,
  raqAnswered,
  slots,
  slotType,
  taxDiff,
  usForms,
} from '@/lib/kyc';
import { agreementTitle } from '../hooks/use-agreement-title';

/** 复核页摘要的一行:[标签, 值];值为空的行不展示(同 demo 的 kv) */
export type SumRow = [string, string];

interface SumCtx {
  t: TFunction;
  /** 规则数据英文 → 当前语言(useKycText) */
  tx: (en: string | null | undefined) => string;
  /** 国家码 → 名称(useCountryName) */
  cn: (code: string | null | undefined) => string;
}

const list = (v: unknown): string[] => Array.isArray(v) ? v : [];

/** 每个清单项在复核页上的摘要(demo 的 summary(id),只留企业分支) */
export function summary(s: KycState, id: string, { t, tx, cn }: SumCtx): SumRow[] {
  const f = s.f;
  const usd = (v: unknown) => v ? t('kycPost.sum.usd', { amount: v }) : '';
  const rows = ((): SumRow[] => {
    switch (id) {
      case 'company':
        return [
          [t('kycPost.sum.fullName'), f.coName],
          [t('kycPost.sum.regNo'), f.regNo],
          [t('kycPost.sum.coType'), tx(f.coType)],
          [t('kycPost.sum.incDate'), dmy(f.incDate)],
          [t('kycPost.sum.incCountry'), f.incCountry ? cn(f.incCountry) : ''],
          [t('kycPost.sum.regCity'), f.regAddrCity],
          ...[1, 2, 3].map((n): SumRow => [t('kycPost.sum.regLine', { n }), f[`regAddr${n}`]]),
          [t('kycPost.sum.website'), f.website],
        ];
      case 'docs':
        return slots(s).map((d): SumRow => [
          t(`kyc.slot.${d.id}.name`),
          d.id === 'coi' ? (f.coFromReg ? t('kycPost.sum.registryExtract') : t('kycPost.sum.uploaded')) : tx(slotType(s, d)),
        ]);
      case 'people':
        return [
          ...s.people.map((p): SumRow => {
            const st = personStatus(s, p);
            const status = t(st === 'none' ? 'kycPost.sum.listedOnly' : st === 'verified' ? 'kycPost.sum.verified' : 'kycPost.sum.docsNeeded');
            const docs = pDocs(s, p)
              .filter(([x, v]) => v && x !== 'Liveness')
              .map(([, v]) => v === 'byLink' ? t('kycPost.sum.byLink') : v === 'passed' ? t('kycPost.sum.passed') : v as string);

            return [p.me ? t('kycPost.sum.personYou', { name: p.name }) : p.name, docs.length ? t('kycPost.sum.personValue', { status, docs: docs.join(', ') }) : status];
          }),
          ...s.people.filter(p => needContact(s, p)).map((p): SumRow => [t('kycPost.sum.sigContact'), [p.email, p.phone].filter(Boolean).join(' · ')]),
          [t('kycPost.sum.companyContact'), ccReuse(s) ? t('kycPost.sum.sameAsSig') : [[f.ccFirst, f.ccLast].filter(Boolean).join(' '), f.ccEmail, f.ccPhone].filter(Boolean).join(' · ')],
        ];
      case 'business':
        return [
          [t('kycPost.sum.purpose'), list(f.purpose).map(tx).join(', ')],
          [t('kycPost.sum.purposeOther'), f.purposeOther],
          [t('kycPost.sum.turnover'), usd(f.turnover)],
          [t('kycPost.sum.ppb'), f.ppb ? cn(f.ppb) : ''],
          [t('kycPost.sum.topJur'), list(f.topJur).map(cn).join(', ')],
          [t('kycPost.sum.tradeAmt'), usd(f.tradeAmt)],
          [t('kycPost.sum.tradeFreq'), tx(f.tradeFreq)],
          [t('kycPost.sum.sof'), list(f.sof).map(tx).join(', ')],
          [t('kycPost.sum.sofAmt'), usd(f.sofAmt)],
        ];
      case 'indck': {
        const c = indCk(s);
        const q = c && QN[c.q];

        return q
          ? [[t('kycPost.sum.questionnaire'), tx(q.t)], [t('kycPost.sum.date'), s.subAt || t('kycPost.sum.onSubmission')]]
          : [[t('kycPost.sum.questionnaire'), t('kycPost.sum.comingSoon')]];
      }
      case 'partner':
        return [
          [t('kycPost.sum.partnerType'), tx(PARTNER.find(x => x.v === f.partnerType)?.t)],
          [t('kycPost.sum.partnerClients'), list(f.partnerClients).map(tx).join(', ')],
          [t('kycPost.sum.partnerReach'), tx(f.partnerReach)],
          [t('kycPost.sum.partnerJur'), list(f.partnerJur).map(cn).join(', ')],
        ];
      case 'tax':
        return [
          [t('kycPost.sum.taxRes'), f.cNoTaxRes ? t('kycPost.sum.none') : ctaxCountries(s).map(cn).join(' · ')],
          [t('kycPost.sum.tin'), f.cNoTaxRes ? '' : ctaxIdx(s).map(i => f[ctaxKeys(i)[1]]).filter(Boolean).join(' · ')],
          ...(taxDiff(s) ? [[t('kycPost.sum.taxDiff'), f.cTaxDiffReason] as SumRow] : []),
          [t('kycPost.sum.usInd'), hasUsInd(s) ? t('kycPost.sum.yes') : t('kycPost.sum.no')],
          [t('kycPost.sum.usForms'), usForms(s).map(k => (k === 'w9' ? 'W-9' : 'W-8BEN-E') + (f[k] ? '' : ` (${t('kycPost.sum.pending')})`)).join(' · ') || t('kycPost.sum.none')],
        ];
      case 'service':
        return [
          ...(needRaq(s) ? [[t('kycPost.sum.raq'), raqAnswered(s) ? t('kycPost.sum.passed') : t('kycPost.sum.notFinished')] as SumRow] : []),
          ...(needInv(s) ? [[t('kycPost.sum.accredited'), invApplying(s) ? tx(invBasis().find(x => x.v === f.invBasis)?.t) : t('kycPost.sum.notApplying')] as SumRow] : []),
        ];
      case 'declare':
        return agreements(s).map((a): SumRow => [agreementTitle(t, a), s.f[a.id] ? t('kycPost.sum.agreed') : '']);
    }

    return [];
  })();

  return rows.filter(([, v]) => !!v);
}

/** 补件卡片 / 补件页的标题:晚交项用该清单项的步骤标题,其余按补件 id */
export function rfiTitle(t: TFunction, stepTitle: (id: string) => string, r: Rfi): string {
  return r.late ? stepTitle(r.id.replace('late_', '')) : t(`kycPost.rfi.${r.id}.title`);
}

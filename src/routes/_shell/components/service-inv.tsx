import type { SvcCtx } from '../utils/service';
import { Trans, useTranslation } from 'react-i18next';
import { OptionCards } from '@/components/common';
import { Button } from '@/components/ui';
import { AI_ACK, AI_DECL, aiDeclares, aiPath, clearInv, invBasis, invNeed, slugKey, useKycText } from '@/lib/kyc';
import { useKyc, useKycStore } from '@/store';
import { useStepForm } from '../hooks/use-step-form';
import { inAdd, svcBack, useSvcActions } from '../utils/service';
import { CheckboxField, SelectField, UploadField } from './fields';
import { FlowPage, Section } from './flow-page';

/**
 * 合格投资者认证(选填):选资格条件 → 选文件类型、传证明 → 读声明并确认。
 * 没选 = 不申请,本页没有必填项;追加服务里不给「暂不申请」(本来就是冲着它来的)。
 * 换资格条件清掉材料与确认,只换文件类型清掉已传文件;文件类型默认选第一种。
 */
export function InvStep({ ctx }: { ctx: SvcCtx }) {
  const { t } = useTranslation();
  const tx = useKycText();
  const s = useKyc();
  const update = useKycStore(st => st.update);
  const act = useSvcActions();
  const add = inAdd(ctx);

  const { form, submit, resync } = useStepForm({
    required: st => invNeed(st),
    onValid: () => act.finish(ctx),
  });

  const req = invNeed(s);
  const p = aiPath(s);
  const doc = p?.docs?.find(x => x[0] === s.f.invDocT);
  const options = invBasis().filter(x => !add || x.v !== 'none');

  const pickBasis = (v: string) => {
    update((d) => {
      if (d.f.invBasis !== v)
        clearInv(d, true);
      d.f.invBasis = v;
      const b = invBasis().find(x => x.v === v);
      if (b?.docs?.length)
        d.f.invDocT = b.docs[0][0];
    });
    resync();
  };

  return (
    <FlowPage
      route={add ? 'addreq' : 'task/service/inv'}
      title={t('kycService.inv.title')}
      back={svcBack(s, ctx)}
      footer={<Button size="lg" onClick={submit}>{ctx === 'add' ? t('kycService.submit') : t('kyc.common.continue')}</Button>}
    >
      <form
        noValidate
        className="flex flex-col gap-5"
        onSubmit={(e) => {
          e.preventDefault();
          submit();
        }}
      >
        <Section title={t('kycService.inv.which')}>
          <p className="-mt-2 typo-caption text-(--muted)">{t('kycService.inv.whichHint')}</p>
          <OptionCards
            name="invBasis"
            value={s.f.invBasis ?? ''}
            onChange={pickBasis}
            items={options.map(x => ({ value: x.v, label: tx(x.t), description: x.d ? tx(x.d) : undefined }))}
          />
        </Section>

        {p && (
          <div className="flex flex-col gap-5">
            {!p.docs?.length
              ? <UploadField form={form} name="invProof" label={t('kycService.inv.proofLicence')} required={req.includes('invProof')} />
              : (
                  <>
                    {p.note && <p className="typo-body whitespace-pre-line text-(--muted)">{tx(p.note)}</p>}
                    <div className="flex flex-col gap-2">
                      <SelectField
                        form={form}
                        name="invDocT"
                        label={t('kycService.inv.docType')}
                        placeholder={t('kycService.inv.docTypePh')}
                        required={req.includes('invDocT')}
                        options={p.docs.map(([v, n]) => ({ value: v, label: tx(n) }))}
                        onPick={(v) => {
                          update((d) => {
                            if (d.f.invDocT !== v)
                              clearInv(d, false);
                            d.f.invDocT = v;
                          });
                          resync();

                          return false;
                        }}
                      />
                      {doc?.[2] && <p className="typo-caption whitespace-pre-line text-(--muted)">{tx(doc[2])}</p>}
                    </div>
                    {s.f.invDocT && <UploadField form={form} name="invProof" label={tx(p.ttl)} required={req.includes('invProof')} />}
                  </>
                )}

            {aiDeclares(s) && (
              <Section title={t('kycService.inv.confirmation')}>
                <p className="-mt-2 typo-caption text-(--muted)">{t('kycService.inv.scrollHint')}</p>
                {/* 法务原文按段原样展示,装在可滚动的框里,不把页面拉长 */}
                <div className="flex max-h-72 flex-col gap-2 overflow-y-auto rounded-md border border-(--border) px-4 py-3 typo-caption text-(--text)">
                  {AI_DECL.map(x => <p key={x}>{tx(x)}</p>)}
                </div>
                <CheckboxField form={form} name="invAck">
                  <Trans
                    t={t}
                    i18nKey={`kycData.${slugKey(AI_ACK)}`}
                    defaults={AI_ACK}
                    components={{ a: <span className="font-medium text-(--accent-text)" /> }}
                  />
                </CheckboxField>
              </Section>
            )}
          </div>
        )}
      </form>
    </FlowPage>
  );
}

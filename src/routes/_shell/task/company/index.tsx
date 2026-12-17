import type { CoSrc } from '../../utils/company';
import { createFileRoute } from '@tanstack/react-router';
import { useTimeout } from 'ahooks';
import { ChevronRightIcon, FileUpIcon } from 'lucide-react';
import { useEffect } from 'react';
import { Trans, useTranslation } from 'react-i18next';
import { toast } from 'sonner';
import { ContentCard, FormField, ReadOnlyValue } from '@/components/common';
import { Button, Spinner } from '@/components/ui';
import { CP_SSIC, isListed, nextStep, prevStep, required, useKycText } from '@/lib/kyc';
import { useFieldFx, useKyc, useKycStore } from '@/store';
import { CountryField, DateField, FieldRow, FlowPage, Section, TextField, UploadField } from '../../components';
import { SourceTag } from '../../components/company-parts';
import { useStepForm } from '../../hooks';
import { useGo } from '../../utils';
import { coFillKeys, coiReadable, fillListed, LISTED_FETCH_MS, readCoi, setCoSrc } from '../../utils/company';

export const Route = createFileRoute('/_shell/task/company/')({
  component: Page,
});

const ROUTE = 'task/company';

/**
 * 公司信息(A2.2.1 #6–#11 / A2.3.1 #6–#15)。
 * - 上市:进页面就按交易所 + 股票代码取公开披露回填,客户核对;
 * - 非上市:先选来源 —— 新加坡可走 Corppass(Myinfo Business)/ 上传注册证书读出信息 / 手填;
 *   选了来源后分区标题挂「来自 xx」,Corppass 带回的主营活动(SSIC)直接算作业务性质证明。
 */
function Page() {
  const { t } = useTranslation();
  const tx = useKycText();
  const s = useKyc();
  const update = useKycStore(st => st.update);
  const go = useGo();
  const f = s.f;
  const L = isListed(s);
  const src = f.coSrc as CoSrc | undefined;
  // 上市公司的取数在进页面时自动开始,所以「还没取到」就是「正在取」
  const fetching = L && !f.coFetched;

  const { form, submit, resync } = useStepForm({
    required: st => required(st, 'company'),
    guard: st => !isListed(st) && !st.f.coSrc ? t('kycCompany.src.chooseFirst') : null,
    onValid: (st) => {
      const r = st.ret || nextStep(st, ROUTE);
      update((d) => {
        d.done.company = true;
        d.ret = null;
      });
      go(r);
      toast.success(t('kyc.common.saved'));
    },
  });

  // 注册成立地默认取注册国
  useEffect(() => {
    if (!f.incCountry && f.coi) {
      update((d) => {
        d.f.incCountry = d.f.coi;
      });
      resync();
    }
  }, [f.incCountry, f.coi, update, resync]);

  const startLoading = useFieldFx(st => st.startLoading);
  const reveal = useFieldFx(st => st.reveal);
  // 上市取数中:要被填的字段先显示骨架
  useEffect(() => {
    if (fetching)
      startLoading(coFillKeys(true));
  }, [fetching, startLoading]);
  // 取数中途离开本页:骨架别留在 store 里(下次进来会重新取)
  useEffect(() => () => useFieldFx.setState({ loading: [] }), []);

  // 取数中途离开本页,useTimeout 随卸载清掉;回来后逐格填入
  useTimeout(() => {
    update(fillListed);
    resync();
    reveal(coFillKeys(true));
  }, fetching ? LISTED_FETCH_MS : undefined);

  /** 选来源;空串 = 换一种方式(回到来源选择)。Corppass 去过渡页,1.6 秒后带着数据回来 */
  const pickSrc = (v: CoSrc | '') => {
    update(d => setCoSrc(d, v));
    if (v === 'corppass') {
      go('task/company/express');

      return;
    }
    resync();
  };

  const back = s.ret || prevStep(s, ROUTE);

  // 非上市、还没选来源:来源选择页(没有底部按钮,选了才进表单)
  if (!L && !src) {
    return (
      <FlowPage route={ROUTE} title={t('kyc.step.company.title')} back={back}>
        {f.coi === 'SG' && (
          <>
            <Button size="lg" className="w-full" onClick={() => pickSrc('corppass')}>
              <Trans t={t} i18nKey="kycCompany.src.verifyWith" components={{ b: <b className="font-bold" /> }} />
            </Button>
            <h2 className="typo-body font-semibold text-(--muted)">{t('kycCompany.src.orUpload')}</h2>
          </>
        )}
        <ContentCard variant="row" onClick={() => pickSrc('coi')}>
          <span className="flex size-10 shrink-0 items-center justify-center rounded-md bg-(--fill) text-(--icon)">
            <FileUpIcon className="size-5" />
          </span>
          <span className="flex min-w-0 flex-1 flex-col">
            <span className="typo-body font-semibold text-(--text)">{t('kyc.slot.coi.name')}</span>
            <span className="typo-caption text-(--muted)">{t('kycCompany.src.coiDesc')}</span>
          </span>
          <ChevronRightIcon className="size-5 shrink-0 text-(--icon)" />
        </ContentCard>
        <Button variant="ghost" size="lg" className="w-full" onClick={() => pickSrc('manual')}>
          {t('kycCompany.src.manual')}
        </Button>
      </FlowPage>
    );
  }

  const req = new Set(required(s, 'company'));
  const another = (
    <button type="button" className="cursor-pointer typo-body font-semibold text-(--accent) transition-colors hover:text-(--accent-hover)" onClick={() => pickSrc('')}>
      {t('kycCompany.src.another')}
    </button>
  );
  const srcLabel = L ? '' : src === 'corppass' ? t('kycCompany.src.fromCorppass') : src === 'coi' && f.coOcr ? t('kycCompany.src.fromCoi') : '';
  const srcTag = srcLabel ? <SourceTag>{srcLabel}</SourceTag> : undefined;
  // 同规则层 cpNature,只是 SSIC 名称按当前语言显示
  const ssic = f.coFromCp && f.ssic ? `SSIC ${f.ssic} · ${tx(f.ssicName ?? CP_SSIC[f.coi]?.[1])}` : '';
  const regNo = (
    <TextField
      form={form}
      name="regNo"
      label={f.coi === 'SG' ? t('kycCompany.company.regNoUen') : t('kycCompany.company.regNo')}
      placeholder={f.coi === 'SG' ? t('kycCompany.company.regNoPh') : undefined}
      required={req.has('regNo')}
    />
  );
  // 上市:法定名称在前、注册编号在后,且不分「公司」小节(交易所披露整块带出)
  const coFields = (
    <>
      {!L && regNo}
      <TextField form={form} name="coName" label={t('kycCompany.company.coName')} required={req.has('coName')} />
      {L && regNo}
      <TextField form={form} name="coType" label={t('kycCompany.company.coType')} placeholder={t('kycCompany.company.coTypePh')} required={req.has('coType')} />
      <FieldRow>
        <DateField form={form} name="incDate" label={t('kycCompany.company.incDate')} required={req.has('incDate')} maxToday />
        <CountryField form={form} name="incCountry" list="home" label={t('kycCompany.company.incCountry')} required={req.has('incCountry')} />
      </FieldRow>
    </>
  );

  return (
    <FlowPage
      route={ROUTE}
      title={t('kyc.step.company.title')}
      back={back}
      // 非上市已选来源时,返回 = 回到来源选择(demo 的 coSrc(''))
      onBack={L ? undefined : () => pickSrc('')}
      footer={<Button size="lg" onClick={submit}>{t('kyc.common.continue')}</Button>}
    >
      <form
        noValidate
        className="flex flex-col gap-5"
        onSubmit={(e) => {
          e.preventDefault();
          submit();
        }}
      >
        {fetching && (
          <div className="flex items-center gap-2 rounded-lg border border-(--border) bg-(--surface) px-3 py-2.5 typo-body text-(--text)">
            <Spinner className="size-4 text-(--accent)" />
            <span>{t('kycCompany.listed.reading', { exchange: f.exchange, ticker: f.ticker })}</span>
          </div>
        )}
        {L && !fetching && (
          <div>
            <SourceTag>{t('kycCompany.listed.filled', { exchange: f.exchange })}</SourceTag>
          </div>
        )}
        {src === 'corppass' && !L && <div>{another}</div>}
        {src === 'coi' && !L && (
          <>
            <UploadField
              form={form}
              name="doc_coi"
              label={t('kyc.slot.coi.name')}
              onDone={() => {
                if (!coiReadable(useKycStore.getState().s))
                  return;
                update(readCoi);
                resync();
                reveal(coFillKeys(false));
                toast.success(t('kycCompany.src.coiRead'));
              }}
            />
            <div>{another}</div>
          </>
        )}
        {src === 'manual' && !L && (
          <p className="typo-body text-(--muted)">
            <span>{t('kycCompany.src.manualIntro')}</span>
            {' '}
            {another}
          </p>
        )}

        {L
          ? <div className="flex flex-col gap-5">{coFields}</div>
          : <Section title={t('kycCompany.company.section')} extra={srcTag}>{coFields}</Section>}

        <Section title={t('kycCompany.company.address')} extra={srcTag}>
          <TextField form={form} name="regAddrCity" label={t('kycCompany.company.city')} placeholder={t('kycCompany.company.cityPh')} required={req.has('regAddrCity')} />
          {([1, 2, 3] as const).map(i => (
            <TextField key={i} form={form} name={`regAddr${i}`} label={t(`kycCompany.company.addrLine${i}`)} required={req.has(`regAddr${i}`)} />
          ))}
        </Section>

        {!L && ssic && (
          <Section title={t('kycCompany.company.activity')} extra={srcTag}>
            <FormField hint={t('kycCompany.company.activityHint')}>
              <ReadOnlyValue value={ssic} />
            </FormField>
          </Section>
        )}

        {!L && (
          <TextField
            form={form}
            name="website"
            label={t('kycCompany.company.website')}
            placeholder={t('kycCompany.company.websitePh')}
            hint={ssic ? undefined : t('kycCompany.company.websiteHint')}
          />
        )}
      </form>
    </FlowPage>
  );
}

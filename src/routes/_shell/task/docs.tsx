import type { StepForm } from '../hooks';
import type { DocSlot, KycState } from '@/lib/kyc';
import { createFileRoute } from '@tanstack/react-router';
import { useTimeout } from 'ahooks';
import { FileIcon, FileUpIcon, SparklesIcon } from 'lucide-react';
import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { toast } from 'sonner';
import { ContentCard, Select } from '@/components/common';
import { Button, Spinner } from '@/components/ui';
import { extractUbo, nextStep, prevStep, REGISTRY, required, slotOk, slots, slotType, useKycText } from '@/lib/kyc';
import { useKyc, useKycStore } from '@/store';
import { FlowPage, Section, TextField, UploadField } from '../components';
import { AutoRow, SlotTag } from '../components/company-parts';
import { UboBox } from '../components/people-ubo-box';
import { useStepForm } from '../hooks';
import { useGo } from '../utils';
import { shouldExtractUbo, unsortedAssign, unsortedDel, UPLOAD_ALL_MAX, UPLOAD_ALL_MS, uploadAll, uploadAllTodo } from '../utils/company';

export const Route = createFileRoute('/_shell/task/docs')({
  component: Page,
});

const ROUTE = 'task/docs';
const COI = 'Certificate of Incorporation';
const WEBSITE = 'Website with business nature';

/**
 * 公司文件(A2.2.1,非上市):每一格按优先顺序任一即可,可换文件类型。
 * 选到注册证书的格沿用上面那份(登记库 / Corppass 已核验时直接算已核验);Corppass 带回 SSIC 时业务性质免交;
 * 所有权文件齐了就从里面提取 UBO,在所有权那一格下面列出来(UboBox 由人员组提供)。
 */
function Page() {
  const { t } = useTranslation();
  const s = useKyc();
  const update = useKycStore(st => st.update);
  const go = useGo();
  const [sorting, setSorting] = useState<DocSlot[] | null>(null);

  const { form, submit, resync } = useStepForm({
    required: st => required(st, 'docs'),
    onValid: (st) => {
      const r = st.ret || nextStep(st, ROUTE);
      update((d) => {
        d.done.docs = true;
        d.ret = null;
      });
      go(r);
      toast.success(t('kyc.common.saved'));
    },
  });

  // 同 demo:所有权那一格一齐就提取 UBO(进页面时、传完、换类型、一次全部上传之后)
  const extract = shouldExtractUbo(s);
  useEffect(() => {
    if (!extract)
      return;
    update(extractUbo);
    resync();
  }, [extract, update, resync]);

  useTimeout(() => {
    const todo = sorting ?? [];
    let n = 0;
    update((d) => {
      n = uploadAll(d, todo);
    });
    setSorting(null);
    resync();
    toast.success(t('kycCompany.docs.sorted', { count: n }));
  }, sorting ? UPLOAD_ALL_MS : undefined);

  const ds = slots(s);
  const n = ds.filter(d => slotOk(s, d)).length;
  const todo = uploadAllTodo(s);
  const req = new Set(required(s, 'docs'));

  return (
    <FlowPage
      route={ROUTE}
      title={t('kyc.step.docs.title')}
      back={s.ret || prevStep(s, ROUTE)}
      footer={<Button size="lg" onClick={submit}>{t('kyc.common.continue')}</Button>}
    >
      {/* 已备齐计数紧跟标题(同协议页);「一次全部上传」是标题右侧的描边小按钮,不再是整块紫色卡片 */}
      <Section
        title={(
          <span className="inline-flex items-baseline gap-2">
            {t('kycCompany.docs.listTitle')}
            <span className="typo-caption font-normal whitespace-nowrap text-(--muted)">{t('kycCompany.docs.ready', { n, total: ds.length })}</span>
          </span>
        )}
        extra={(
          // 12-23 MVP:一直可点;再点是追加，已归好的不动
          <Button variant="outline" size="sm" disabled={!!sorting} onClick={() => setSorting(todo)}>
            {sorting ? <Spinner /> : <SparklesIcon />}
            {sorting ? t('kycCompany.docs.sorting') : t('kycCompany.docs.uploadAll')}
          </Button>
        )}
      >
        <p className="-mt-1 typo-caption text-(--muted)">{t('kycCompany.docs.uploadAllHint', { max: UPLOAD_ALL_MAX })}</p>
        {(s.unsorted ?? []).length > 0 && (
          <ContentCard className="flex flex-col gap-3 border-(--warning) p-4">
            <span className="flex flex-col">
              <span className="typo-body font-semibold text-(--text)">{t('kycCompany.docs.unsortedTitle')}</span>
              <span className="typo-caption text-(--muted)">{t('kycCompany.docs.unsortedHint')}</span>
            </span>
            {(s.unsorted ?? []).map((x, i) => (
              <div key={`${x.n}_${i}`} className="flex flex-col gap-2 border-t border-(--border) pt-3">
                <div className="flex items-center justify-between gap-2">
                  <span className="flex min-w-0 items-center gap-1.5 typo-body text-(--text)">
                    <FileIcon className="size-4 shrink-0 text-(--muted)" />
                    <span className="truncate">{x.n}</span>
                  </span>
                  <Button
                    variant="ghost"
                    size="sm"
                    className="text-(--danger)"
                    onClick={() => update(d => unsortedDel(d, i))}
                  >
                    {t('kycCompany.docs.unsortedDel')}
                  </Button>
                </div>
                <Select
                  id={`uns_${i}`}
                  placeholder={t('kycCompany.docs.unsortedPick')}
                  options={ds.map(d => ({ value: d.id, label: t(`kyc.slot.${d.id}.name`) }))}
                  value=""
                  onChange={(v) => {
                    update(d => unsortedAssign(d, i, v));
                    resync();
                  }}
                />
              </div>
            ))}
          </ContentCard>
        )}
        <form
          noValidate
          className="flex flex-col gap-3"
          onSubmit={(e) => {
            e.preventDefault();
            submit();
          }}
        >
          {ds.map(d => (
            <SlotCard key={d.id} s={s} d={d} form={form} required={req} onType={resync} />
          ))}
        </form>
      </Section>
    </FlowPage>
  );
}

function SlotCard({ s, d, form, required: req, onType }: { s: KycState; d: DocSlot; form: StepForm; required: Set<string>; onType: () => void }) {
  const { t } = useTranslation();
  const tx = useKycText();
  const update = useKycStore(st => st.update);
  const f = s.f;
  const ok = slotOk(s, d);
  const type = slotType(s, d);
  const name = t(`kyc.slot.${d.id}.name`);
  const sub = t(`kyc.slot.${d.id}.sub`, { defaultValue: '' });
  const ssic = f.coFromCp && f.ssic ? `SSIC ${f.ssic} · ${tx(f.ssicName)}` : '';
  // 业务性质有 Corppass 返回的 SSIC:这一格固定为已提供,不让换类型
  const fixed = d.id === 'nature' && !!ssic;
  const verified = f.coFromCp ? t('kycCompany.docs.viaCorppass') : t('kycCompany.docs.fromRegistry', { registry: REGISTRY[f.coi] ?? '' });

  let body;
  if (d.id === 'coi' && f.coFromReg)
    body = <AutoRow label={f.coFromCp ? name : t('kycCompany.docs.registryExtract')} sub={verified} />;
  else if (d.opts && type === COI && ok)
    body = <AutoRow label={tx(COI)} sub={f.coFromReg ? verified : t('kycCompany.docs.usingAbove')} />;
  else if (d.opts && type === COI)
    body = <PendingRow label={tx(COI)} sub={t('kycCompany.docs.uploadAbove')} />;
  else if (fixed)
    body = <AutoRow label={t('kycCompany.company.activity')} sub={t('kycCompany.docs.activityVia', { nature: ssic })} />;
  // demo 这里在填了网址后显示只读行、没填时仍给上传框(而 slotOk 只认网址,传了也不算);改成直接写网址
  else if (d.opts && type === WEBSITE)
    body = <TextField form={form} name="website" label={t('kycCompany.company.website')} placeholder={t('kycCompany.company.websitePh')} required={req.has('website')} />;
  else
    // 标签不再重复卡片标题(文件类型已在上面的选择框里),说明挪到卡片标题下
    body = <UploadField form={form} name={`doc_${d.id}`} required={req.has(`doc_${d.id}`)} />;

  return (
    <ContentCard className="flex flex-col gap-3 p-4">
      <div className="flex items-start justify-between gap-3">
        <span className="flex min-w-0 flex-col">
          <span className="typo-body font-semibold text-(--text)">{name}</span>
          {sub && <span className="typo-caption text-(--muted)">{sub}</span>}
        </span>
        <SlotTag ok={ok} />
      </div>
      {d.opts && !fixed && (
        <div className="flex flex-col gap-1">
          <span className="typo-caption text-(--muted)">{t('kycCompany.docs.anyOne')}</span>
          <Select
            id={`dt_${d.id}`}
            options={d.opts.map(o => ({ value: o, label: tx(o) }))}
            value={type ?? ''}
            onChange={(v) => {
              update((x) => {
                x.f[`dt_${d.id}`] = v;
              });
              onType();
            }}
          />
        </div>
      )}
      {body}
      {d.id === 'own' && ok && !f.listcoParent && <UboBox />}
    </ContentCard>
  );
}

/** 还没传、要在上面那一格传的(注册证书一份管多格):平铺一行,不另起框 */
function PendingRow({ label, sub }: { label: string; sub: string }) {
  return (
    <div className="flex items-start gap-2.5">
      <FileUpIcon className="mt-0.5 size-4 shrink-0 text-(--muted)" />
      <span className="flex min-w-0 flex-col">
        <span className="typo-body font-medium text-(--text)">{label}</span>
        <span className="typo-caption text-(--muted)">{sub}</span>
      </span>
    </div>
  );
}

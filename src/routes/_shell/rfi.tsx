import type { Rfi } from '@/lib/kyc';
import { createFileRoute } from '@tanstack/react-router';
import { CircleCheckIcon, ShieldIcon } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { toast } from 'sonner';
import { z } from 'zod';
import { Button } from '@/components/ui';
import { empty, isListed, rfiGet } from '@/lib/kyc';
import { useKyc, useKycStore } from '@/store';
import { PostPage, ResultHero } from './components/post-layout';
import { RfiQuestionField } from './components/post-rfi-question';
import { useStepForm, useStepText } from './hooks';
import { useGo } from './utils';
import { rfiTitle } from './utils/post';

export const Route = createFileRoute('/_shell/rfi')({
  // 当前打开的是哪一条补件(状态页 / 控制器跳过来时带上)
  validateSearch: z.object({ id: z.string().optional() }),
  component: RfiPage,
});

/** 补充资料:按 id 取出这一条补件;已经交过(或 id 不认识)就是「已完成」 */
function RfiPage() {
  const { t } = useTranslation();
  const { id } = Route.useSearch();
  const s = useKyc();
  const go = useGo();
  const r = rfiGet(s, id);

  if (!r) {
    return (
      // 结果页结构:主按钮居中加大,不进底栏
      <PostPage>
        <ResultHero icon={CircleCheckIcon} tone="success" title={t('kycPost.rfi.doneTitle')}>
          <span>{t('kycPost.rfi.doneDesc')}</span>
        </ResultHero>
        <div className="flex justify-center">
          <Button size="lg" className="h-12 min-w-64 px-10 typo-body-lg font-semibold" onClick={() => go('status')}>{t('kycPost.rfi.backToStatus')}</Button>
        </div>
      </PostPage>
    );
  }

  // key:换一条补件时整张表单重建,必填集与默认值跟着换
  return <RfiForm key={r.id} r={r} />;
}

function RfiForm({ r }: { r: Rfi }) {
  const { t } = useTranslation();
  const step = useStepText();
  const s = useKyc();
  const update = useKycStore(st => st.update);
  const go = useGo();

  const { form, submit } = useStepForm({
    required: st => rfiGet(st, r.id)?.qs.filter(q => q.req).map(q => q.k) ?? [],
    invalidMsg: t('kycPost.rfi.answerHighlighted'),
    onValid: () => {
      update((d) => {
        // 这一轮完成;申请仍停在 Under review
        if (r.id === 'sow')
          d.done.sow = true;
        else
          d.status = 'review';
        r.qs.forEach((q) => {
          delete d.f[q.k];
          delete d.files[q.k];
        });
      });
      go('status');
      toast.success(t('kycPost.rfi.sent'));
    },
  });

  // 晚交的行业问卷不是一组补件题,点开就是问卷本身(直接用链接打开时走到这里)
  const openLate = () => {
    update((d) => {
      d.ret = 'status';
    });
    go(`task/${r.id.replace('late_', '')}`);
  };

  const answered = r.qs.filter(q => !empty(s.f[q.k])).length;
  const desc = r.late ? t('kycPost.rfi.late.desc') : t(`kycPost.rfi.${r.id}.desc`);

  return (
    <PostPage
      title={rfiTitle(t, id => step(id).title, r)}
      subtitle={desc}
      back="status"
      footer={r.late
        ? <Button size="lg" onClick={openLate}>{t('kycPost.status.open')}</Button>
        : <Button size="lg" onClick={submit}>{t('kycPost.rfi.submit')}</Button>}
    >
      <span className="flex w-fit items-center gap-1.5 rounded-full bg-(--fill) px-2.5 py-1 typo-caption text-(--description)">
        <ShieldIcon className="size-3.5" aria-hidden />
        {t('kycPost.rfi.compliance')}
      </span>
      {r.qs.length > 0 && (
        <form
          noValidate
          className="flex flex-col gap-5"
          onSubmit={(e) => {
            e.preventDefault();
            submit();
          }}
        >
          {r.qs.map(q => (
            <RfiQuestionField
              key={q.k}
              form={form}
              q={q}
              desc={q.k === 'rfiDoc' ? t(isListed(s) ? 'kycPost.rfi.q.rfiDoc.dListed' : 'kycPost.rfi.q.rfiDoc.d') : undefined}
            />
          ))}
          <p className="text-center typo-caption text-(--subtle)">{t('kycPost.rfi.answered', { n: answered, m: r.qs.length })}</p>
        </form>
      )}
    </PostPage>
  );
}

import { createFileRoute } from '@tanstack/react-router';
import { Building2Icon, ClockIcon, FilesIcon, LockIcon, UsersIcon } from 'lucide-react';
import { Trans, useTranslation } from 'react-i18next';
import { ContentCard, IconTile } from '@/components/common';
import { Button } from '@/components/ui';
import { isListed, resume, slots, useKycText } from '@/lib/kyc';
import { useKyc } from '@/store';
import { useGo } from './utils';

export const Route = createFileRoute('/_shell/')({
  component: Landing,
});

/**
 * 短链落地页:企业客户点开 Camp Business 发来的链接后看到的第一屏(无登录)。
 * 先说要多久、要备哪些文件(按本公司实际的文件槽列),再开始。链接有效期由短链平台后台配置,这里取当前配置值(PRD 1.1 / C-01)。
 */
function Landing() {
  const { t } = useTranslation();
  const tx = useKycText();
  const s = useKyc();
  const go = useGo();
  const co = s.f.coName || t('kycStart.land.yourCompany');

  const start = () => {
    if (s.status)
      return go('status');
    if (!s.done.basics)
      return go('basics');
    go(s.done.services ? resume(s) : 'services');
  };
  const cta = s.status ? t('kycStart.land.viewStatus') : s.done.basics ? t('kycStart.land.continue') : t('kycStart.land.start');

  return (
    <div className="mx-auto w-full max-w-3xl px-6 py-10 @max-3xl:px-4">
      {/* 头部:图标 / 标题 / 说明自上而下居中 */}
      <div className="flex flex-col items-center gap-4 text-center">
        <IconTile icon={Building2Icon} />
        <h1 className="typo-h3 font-bold text-(--text) @max-3xl:typo-h4">{t('kycStart.land.title')}</h1>
        <p className="max-w-xl text-pretty typo-body text-(--description)">
          <Trans t={t} i18nKey="kycStart.land.intro" values={{ company: co }} components={{ b: <b className="text-(--text)" /> }} />
        </p>
      </div>

      <ContentCard className="mt-8 flex flex-col divide-y divide-(--border) p-0">
        <Row icon={<ClockIcon className="size-4.5" />} title={t('kycStart.land.timeTitle')} desc={t('kycStart.land.timeDesc')} />
        {!isListed(s) && (
          <Row icon={<FilesIcon className="size-4.5" />} title={t('kycStart.land.docsTitle')} desc={t('kycStart.land.docsDesc')}>
            <ul className="mt-2 flex list-disc flex-col gap-1 pl-5 typo-body text-(--description)">
              {slots(s).map(d => (
                <li key={d.id}>
                  <span className="font-medium text-(--text)">{t(`kyc.slot.${d.id}.name`)}</span>
                  {d.opts && ` — ${d.opts.filter(x => x !== 'Certificate of Incorporation').map(tx).join(', ')}`}
                </li>
              ))}
            </ul>
          </Row>
        )}
        <Row icon={<UsersIcon className="size-4.5" />} title={t('kycStart.land.peopleTitle')} desc={t('kycStart.land.peopleDesc')} />
      </ContentCard>

      {/* 主按钮:水平居中、加大(页面上唯一的动作) */}
      <div className="mt-8 flex justify-center">
        <Button size="lg" className="h-12 min-w-64 px-10 typo-body-lg font-semibold" onClick={start}>{cta}</Button>
      </div>
      <p className="mt-6 flex items-center justify-center gap-1.5 typo-caption text-(--subtle)">
        <LockIcon className="size-3.5" />
        {t('kycStart.land.foot', { company: co, expiry: t('kycStart.land.expiry') })}
      </p>
    </div>
  );
}

function Row({ icon, title, desc, children }: { icon: React.ReactNode; title: string; desc: string; children?: React.ReactNode }) {
  return (
    <div className="flex gap-3 px-5 py-4">
      <span className="mt-0.5 text-(--accent)">{icon}</span>
      <div className="flex min-w-0 flex-col gap-0.5">
        <span className="typo-body font-semibold text-(--text)">{title}</span>
        <span className="typo-body text-(--description)">{desc}</span>
        {children}
      </div>
    </div>
  );
}

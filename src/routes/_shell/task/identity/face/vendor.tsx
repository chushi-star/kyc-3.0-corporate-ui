import { createFileRoute } from '@tanstack/react-router';
import { useTimeout } from 'ahooks';
import { CircleAlertIcon, CircleCheckIcon, LockIcon, ScanFaceIcon } from 'lucide-react';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { toast } from 'sonner';
import { Button, Spinner } from '@/components/ui';
import { LV_HOST, LV_REASON, useKycText } from '@/lib/kyc';
import { cn } from '@/lib/utils';
import { useKyc, useKycStore } from '@/store';
import { FlowPage } from '../../../components/flow-page';
import { DemoStrip } from '../../../components/identity-parts';
import { finishIdentity, lvFail } from '../../../utils/identity';
import { useGo } from '../../../utils/nav';

export const Route = createFileRoute('/_shell/task/identity/face/vendor')({
  component: Page,
});

const ROUTE = 'task/identity/face/vendor';
/** 厂商回传通过后停多久再回申请(ms,同 demo) */
const PASS_MS = 900;

/** 厂商页面内部的状态:待开始 / 进行中 / 通过 / 失败 */
type Face = 'idle' | 'busy' | 'pass' | 'fail';

/**
 * 厂商(Shufti Pro / Jumio)的活体页面,网页端内嵌在本端页面里。框里的一切都属于厂商,本端不定义 ——
 * 这里只模拟出归属与边界;失败原因是厂商自己显示的,本端不解析、不复述。
 * 通过 / 失败由演示控制模拟。12-15:厂商回传失败即终态 —— 不计次、不显示尝试次数、本端不给重试,只能关掉回说明页。
 */
function Page() {
  const { t } = useTranslation();
  const tx = useKycText();
  const s = useKyc();
  const update = useKycStore(st => st.update);
  const go = useGo();
  const l = s.lv;
  const [face, setFace] = useState<Face>('idle');

  // 通过:停一下再回申请;离开本页即取消
  useTimeout(() => {
    let next = '';
    update((d) => {
      d.lv.failed = false;
      next = finishIdentity(d, ROUTE);
    });
    go(next);
    toast.success(t('kycIdentity.verified'));
  }, face === 'pass' ? PASS_MS : undefined);

  const Icon = face === 'fail' ? CircleAlertIcon : face === 'pass' ? CircleCheckIcon : ScanFaceIcon;

  return (
    <FlowPage route={ROUTE} title={t('kycIdentity.lv.title')} back="task/identity/face">
      <div className="overflow-hidden rounded-lg border border-(--border) bg-(--surface)">
        <div className="flex items-center gap-2 border-b border-(--border) bg-(--fill) px-4 py-2">
          <LockIcon className="size-3.5 text-(--muted)" />
          <span className="typo-caption font-semibold text-(--text)">{t('kycIdentity.vendor.secure')}</span>
          <span className="ml-auto truncate typo-caption text-(--subtle)">{LV_HOST[l.v]}</span>
        </div>
        <div className="flex flex-col items-center gap-2 px-6 py-12 text-center">
          <span
            className={cn(
              'mb-3 flex size-14 items-center justify-center rounded-full',
              face === 'fail' ? 'bg-(--danger-bg) text-(--danger)' : face === 'pass' ? 'bg-(--success-bg) text-(--success)' : 'bg-(--fill) text-(--icon)',
            )}
          >
            <Icon className="size-7" strokeWidth={1.75} />
          </span>
          {face === 'fail' && (
            <>
              <span className="typo-body-lg font-semibold text-(--text)">{t('kycIdentity.vendor.failTitle')}</span>
              <span className="max-w-sm typo-body text-(--muted)">{tx(LV_REASON[0])}</span>
              <Button className="mt-3" onClick={() => go('task/identity/face')}>{t('kyc.common.close')}</Button>
            </>
          )}
          {face === 'pass' && (
            <>
              <span className="typo-body-lg font-semibold text-(--text)">{t('kycIdentity.vendor.passTitle')}</span>
              <span className="typo-body text-(--muted)">{t('kycIdentity.vendor.passDesc')}</span>
            </>
          )}
          {(face === 'idle' || face === 'busy') && (
            <>
              <span className="typo-body-lg font-semibold text-(--text)">{face === 'busy' ? t('kycIdentity.vendor.hold') : t('kycIdentity.vendor.position')}</span>
              <span className="max-w-sm typo-body text-(--muted)">{face === 'busy' ? t('kycIdentity.vendor.follow') : t('kycIdentity.vendor.camera')}</span>
              {face === 'idle'
                ? <Button className="mt-3" onClick={() => setFace('busy')}>{t('kycIdentity.start')}</Button>
                : <Spinner className="mt-4 size-6 text-(--accent)" />}
            </>
          )}
        </div>
      </div>
      <DemoStrip>
        <Button size="xs" variant="outline" disabled={face === 'pass'} onClick={() => setFace('pass')}>{t('kycIdentity.demo.lvPass')}</Button>
        <Button
          size="xs"
          variant="outline"
          disabled={face === 'pass' || face === 'fail'}
          onClick={() => {
            update(lvFail);
            setFace('fail');
          }}
        >
          {t('kycIdentity.demo.lvFail')}
        </Button>
      </DemoStrip>
    </FlowPage>
  );
}

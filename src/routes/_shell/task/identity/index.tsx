import type { QcCode } from '../../utils/identity';
import type { UploadedFile } from '@/components/common';
import { createFileRoute } from '@tanstack/react-router';
import { BookUserIcon, CheckIcon, ChevronRightIcon, IdCardIcon, LockIcon, ScanFaceIcon, ShieldCheckIcon } from 'lucide-react';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { toast } from 'sonner';
import { AppBadge, FileUpload, FormField } from '@/components/common';
import { Alert, AlertDescription, AlertTitle, Button } from '@/components/ui';
import { govId, idSides, liveReq, lvCanSwitch, needLiveness, prevStep } from '@/lib/kyc';
import { cn } from '@/lib/utils';
import { useKyc, useKycStore } from '@/store';
import { FlowPage, Section } from '../../components/flow-page';
import { DemoStrip, IdThumbs, StatusCard } from '../../components/identity-parts';
import { hasIdDoc, idFile, idImgs, lvFailed, lvSwitch, NOW, pickIdType, QC_CODES, readId, useIdText } from '../../utils/identity';
import { useGo } from '../../utils/nav';

export const Route = createFileRoute('/_shell/task/identity/')({
  component: Page,
});

const ROUTE = 'task/identity';
/** 模拟上传 + 质检要多久(ms,同 demo) */
const UPLOAD_MS = 1100;
/** 已传文件显示的大小(demo 固定 1.4 MB) */
const SHOWN_SIZE = 1.4 * 1024 * 1024;

/**
 * 本人身份核验入口(从人员页发起,做完回人员页)。
 * - 没传证件:选核验方式 —— 新加坡 / 香港有政府数字身份(Singpass / iAM Smart)放最前;选了证件,上传槽就在本页展开(网页端没有拍照页)。
 *   传齐即读取证件,进确认页。
 * - 已传证件 / 政府授权已读到:证件卡 + 活体那一项的当前状态(锁住 / 可开始 / 已完成 / 失败)。
 */
function Page() {
  const { t } = useTranslation();
  const s = useKyc();
  const update = useKycStore(st => st.update);
  const go = useGo();
  const txt = useIdText();
  const f = s.f;
  const gov = govId(s);
  const poi = !!s.done.identity || !!f.poiOk;
  const has = hasIdDoc(s);
  const govDone = poi && ['singpass', 'iamsmart'].includes(f.idType);
  const back = s.ret || prevStep(s, ROUTE);

  const switchVendor = () => {
    update(lvSwitch);
    go('task/identity/face/vendor');
    toast.success(t('kycIdentity.face.ready'));
  };

  if (has || govDone) {
    const verified = <AppBadge tone="success" icon={<CheckIcon />}>{t('kycIdentity.tag.verified')}</AppBadge>;
    const locked = <AppBadge icon={<LockIcon />}>{t('kycIdentity.tag.locked')}</AppBadge>;

    return (
      <FlowPage route={ROUTE} title={t('kycIdentity.title')} back={back}>
        <Section title={t('kycIdentity.poi')}>
          <StatusCard
            icon={has ? (f.idType === 'passport' ? BookUserIcon : IdCardIcon) : ShieldCheckIcon}
            tone="success"
            title={txt.docName()}
            sub={has ? t('kycIdentity.files', { count: idImgs(s).length, when: txt.when(f.idAt) }) : t('kycIdentity.fromGov')}
            tag={poi ? verified : <AppBadge>{t('kycIdentity.tag.uploaded')}</AppBadge>}
          >
            {has && <IdThumbs />}
            <Button variant="outline" className="w-full" onClick={() => go('task/identity/confirm')}>{t('kycIdentity.viewDetails')}</Button>
          </StatusCard>
        </Section>
        {liveReq(s) && (
          lvFailed(s)
            ? (
                <StatusCard
                  icon={ScanFaceIcon}
                  muted="warning"
                  title={t('kycIdentity.lv.title')}
                  sub={t('kycIdentity.lv.failedSub')}
                  tag={<AppBadge tone="warning">{t('kycIdentity.tag.failed')}</AppBadge>}
                >
                  {lvCanSwitch(s) && <Button variant="outline" className="w-full" onClick={switchVendor}>{t('kycIdentity.tryAgain')}</Button>}
                </StatusCard>
              )
            : s.done.identity
              ? (
                  <StatusCard
                    icon={ScanFaceIcon}
                    tone="success"
                    title={t('kycIdentity.lv.title')}
                    sub={t('kycIdentity.lv.completed', { when: txt.when(f.liveAt || f.idAt) })}
                    tag={verified}
                  />
                )
              : poi
                ? (
                    <StatusCard
                      icon={ScanFaceIcon}
                      title={t('kycIdentity.lv.title')}
                      sub={t('kycIdentity.lv.lastStep')}
                      tag={(
                        <span className="flex items-center gap-1 typo-body font-semibold text-(--accent)">
                          {t('kycIdentity.start')}
                          <ChevronRightIcon className="size-4" />
                        </span>
                      )}
                      onClick={() => go('task/identity/face')}
                    />
                  )
                : (
                    <StatusCard
                      icon={ScanFaceIcon}
                      muted="grey"
                      title={t('kycIdentity.lv.title')}
                      sub={t('kycIdentity.lv.lockedAfterDoc', { doc: txt.docName() })}
                      tag={locked}
                    />
                  )
        )}
      </FlowPage>
    );
  }

  const lv = gov?.[0] === 'singpass' || needLiveness(s);
  const webPick = ['id', 'passport'].includes(f.idType);
  const choose = (v: string) => {
    update(d => pickIdType(d, v));
    if (v === 'singpass' || v === 'iamsmart')
      go('task/identity/express');
  };
  const docs = [
    { v: 'id', icon: IdCardIcon, name: t('kycIdentity.doc.govId'), sub: gov?.[0] === 'singpass' ? t('kycIdentity.opt.idSubSg') : t('kycIdentity.opt.idSub') },
    { v: 'passport', icon: BookUserIcon, name: t('kycIdentity.doc.passport'), sub: t('kycIdentity.opt.passportSub') },
  ];
  const docList = (
    <>
      <div className="flex flex-col gap-3">
        {docs.map(o => (
          <OptionRow
            key={o.v}
            icon={o.icon}
            name={o.name}
            sub={o.sub}
            selected={o.v === f.idType}
            selectedLabel={t('kycIdentity.tag.selected')}
            onClick={() => choose(o.v)}
          />
        ))}
      </div>
      {webPick && <IdUpload key={f.idType} />}
    </>
  );

  return (
    <FlowPage route={ROUTE} title={t('kycIdentity.title')} back={back}>
      <Section title={lv ? t('kycIdentity.step1') : gov ? t('kycIdentity.fastest', { name: gov[1] }) : t('kycIdentity.uploadDoc')}>
        {gov?.[0] === 'singpass' && (
          <Button size="lg" className="w-full" onClick={() => choose('singpass')}>{t('kycIdentity.verifyWith', { name: gov[1] })}</Button>
        )}
        {gov?.[0] === 'iamsmart' && (
          <OptionRow icon={ShieldCheckIcon} highlight name={gov[1]} sub={t('kycIdentity.opt.govSub')} onClick={() => choose('iamsmart')} />
        )}
        {!gov && docList}
      </Section>
      {gov && <Section title={t('kycIdentity.orUpload')}>{docList}</Section>}
      {lv && (
        <Section title={t('kycIdentity.step2')}>
          <StatusCard
            icon={ScanFaceIcon}
            muted="grey"
            title={t('kycIdentity.lv.title')}
            sub={t('kycIdentity.lv.lockedAfterPoi')}
            tag={<AppBadge icon={<LockIcon />}>{t('kycIdentity.tag.locked')}</AppBadge>}
          />
        </Section>
      )}
    </FlowPage>
  );
}

function OptionRow({ icon: Icon, name, sub, selected, selectedLabel, highlight, onClick }: {
  icon: typeof IdCardIcon;
  name: string;
  sub: string;
  selected?: boolean;
  selectedLabel?: string;
  /** 政府数字身份:绿框突出 */
  highlight?: boolean;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      aria-pressed={selected}
      onClick={onClick}
      className={cn(
        'flex w-full cursor-pointer items-center gap-4 rounded-lg border px-4 py-3.5 text-left transition-colors',
        selected ? 'border-(--accent) bg-(--accent-subtle)' : highlight ? 'border-(--success) bg-(--surface) hover:bg-(--item-hover)' : 'border-(--border) bg-(--surface) hover:bg-(--item-hover)',
      )}
    >
      <span className={cn('flex size-10 shrink-0 items-center justify-center rounded-md', selected || highlight ? 'bg-(--success-bg) text-(--success)' : 'bg-(--fill) text-(--icon)')}>
        <Icon className="size-5" />
      </span>
      <span className="flex min-w-0 flex-1 flex-col">
        <span className="typo-body font-semibold text-(--text)">{name}</span>
        <span className="typo-caption text-(--muted)">{sub}</span>
      </span>
      {selected
        ? <AppBadge tone="success" icon={<CheckIcon />}>{selectedLabel}</AppBadge>
        : <ChevronRightIcon className="size-5 shrink-0 text-(--icon)" />}
    </button>
  );
}

/**
 * 网页端的证件上传:按面各一个槽(身份证两面、护照一页)。每传一面先过质检(面对不对 / 四角完整 / 清晰 / 无反光),
 * 不过就在本页说原因、重传;传齐就读取证件并进确认页。
 * 质检结论是模拟的:演示控制条指定「下一次上传」不通过的原因,默认通过。
 */
function IdUpload() {
  const { t } = useTranslation();
  const s = useKyc();
  const update = useKycStore(st => st.update);
  const go = useGo();
  const txt = useIdText();
  const got: string[] = s.f.idImgs ?? [];
  const [pending, setPending] = useState<Record<string, UploadedFile[]>>({});
  const [qerr, setQerr] = useState<{ code: QcCode; side: string } | null>(null);
  const [qcNext, setQcNext] = useState<QcCode | null>(null);

  const upload = async (side: string, file: File) => {
    setQerr(null);
    const res = qcNext;
    setQcNext(null);
    await new Promise(r => setTimeout(r, UPLOAD_MS));
    if (res) {
      // 质检不通过:留在本页提示,重新上传
      setQerr({ code: res, side });
      throw new Error(res);
    }
    update((d) => {
      d.f.idSrc = { ...d.f.idSrc, [side]: /\.pdf$/i.test(file.name) ? 'pdf' : 'photo' };
      d.f.idImgs = idSides(d).filter(x => x === side || (d.f.idImgs ?? []).includes(x));
      d.f.idAt = NOW;
    });
    const st = useKycStore.getState().s;
    if (idSides(st).every(x => st.f.idImgs.includes(x))) {
      // 传齐就读取并进确认页
      let next = '';
      update((d) => {
        next = readId(d);
      });
      go(next);
    }
    else {
      toast.success(t('kycIdentity.up.sideOk'));
    }

    return { id: side, url: '' };
  };

  const remove = (side: string) => {
    update((d) => {
      d.f.idImgs = (d.f.idImgs ?? []).filter((x: string) => x !== side);
      const m = { ...d.f.idSrc };
      delete m[side];
      d.f.idSrc = m;
    });
    setQerr(null);
  };

  return (
    <div className="flex flex-col gap-4">
      <p className="typo-body text-(--muted)">{t('kycIdentity.up.intro')}</p>
      {qerr && (
        <Alert variant="destructive">
          <AlertTitle>{t(`kycIdentity.qc.${qerr.code}.title`, { side: txt.qcSide(qerr.side) })}</AlertTitle>
          <AlertDescription>{t(`kycIdentity.qc.${qerr.code}.desc`, { side: txt.qcSide(qerr.side) })}</AlertDescription>
        </Alert>
      )}
      {idSides(s).map((side) => {
        const done = got.includes(side);
        const files: UploadedFile[] = done
          ? [{ id: side, name: idFile(s, side), size: SHOWN_SIZE, type: 'application/pdf', status: 'done' }]
          : pending[side] ?? [];

        return (
          <FormField key={side} label={txt.sideLabel(side)} required hint={txt.sideHint(side) || undefined}>
            <FileUpload
              files={files}
              maxFiles={1}
              maxSizeMb={10}
              accept=".pdf,.jpg,.jpeg,.png"
              hint={t('kyc.common.uploadHint')}
              onUpload={file => upload(side, file)}
              onChange={(next: UploadedFile[]) => {
                // 质检不通过的那份不留在列表里,槽回到可上传
                setPending(p => ({ ...p, [side]: next.filter(x => x.status === 'uploading') }));
                if (done && !next.some(x => x.id === side))
                  remove(side);
              }}
            />
          </FormField>
        );
      })}
      <DemoStrip>
        {QC_CODES.map(c => (
          <Button key={c} size="xs" variant={qcNext === c ? 'default' : 'outline'} onClick={() => setQcNext(qcNext === c ? null : c)}>
            {t(`kycIdentity.demo.qc.${c}`)}
          </Button>
        ))}
      </DemoStrip>
    </div>
  );
}

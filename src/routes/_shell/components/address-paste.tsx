import type { ClipboardEvent, DragEvent, ReactNode } from 'react';
import type { AddrWhich } from '@/lib/kyc';
import { AlertTriangleIcon, ImageIcon, SparklesIcon, Trash2Icon } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { toast } from 'sonner';
import { Alert, AlertTitle, Button, Spinner, Textarea } from '@/components/ui';
import { applyAddrPaste, OCR_SAMPLE, parseAddress, pasteImgOk } from '@/lib/kyc';
import { useCountryName } from '@/lib/use-country-name';
import { useKyc, useKycStore } from '@/store';

/** 模拟识别耗时(ms):文字直接解析,图片先 OCR 再解析 */
const TEXT_MS = 900;
const IMAGE_MS = 1500;

interface PastedImage { url: string; name: string }

/**
 * 地址智能粘贴(PRD ONB-02 §2.3「地址智能粘贴」,12-17 决定)。
 * 返回两块:`trigger` 放在分区标题右侧(Section 的 extra),`panel` 放在分区正文最前面。
 * - 粘贴框收文字(粘贴或输入),或图片(截图粘贴、拖入或选择;JPG / PNG ≤ 10 MB)。
 * - Recognise:文字直接解析,图片先 OCR(demo 用样例地址代替)再解析;识别出的项覆盖原值,没识别出的保持原值。
 * - 国家不由粘贴改:识别出的国家与该分区应在的国家不一致时只给黄条,不挡保存。
 * - 粘贴的原文与图片只用这一次,不进状态、不存。
 * `onFilled`:写进表单值之后回调(页面在这里 `resync()`)。
 */
export function useAddressPaste(which: AddrWhich, onFilled: () => void): { trigger: ReactNode; panel: ReactNode } {
  const { t } = useTranslation();
  const cn = useCountryName();
  const s = useKyc();
  const update = useKycStore(st => st.update);
  const fileRef = useRef<HTMLInputElement>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const [open, setOpen] = useState(false);
  const [text, setText] = useState('');
  const [img, setImg] = useState<PastedImage | null>(null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const [done, setDone] = useState(false);
  const [warn, setWarn] = useState<[string, string] | null>(null);

  useEffect(() => () => clearTimeout(timer.current), []);

  // 注册地址的国家 = 注册地;营业地址的国家 = 主要经营地
  const expected: string = which === 'reg' ? s.f.coi : (s.f.ppb || s.f.coi);

  const reset = () => {
    setText('');
    setImg(null);
    setErr('');
  };

  const takeFile = (file: File | null | undefined) => {
    if (!file)
      return;
    if (!pasteImgOk(file)) {
      setErr(t('kycCompany.paste.fail'));

      return;
    }
    const rd = new FileReader();
    rd.onload = () => {
      setImg({ url: String(rd.result), name: file.name || t('kycCompany.paste.pastedImage') });
      setErr('');
    };
    rd.readAsDataURL(file);
  };

  const onPaste = (e: ClipboardEvent) => {
    const item = Array.from(e.clipboardData.items).find(i => i.kind === 'file' && i.type.startsWith('image/'));
    if (!item)
      return;
    e.preventDefault();
    takeFile(item.getAsFile());
  };

  const onDrop = (e: DragEvent) => {
    const file = e.dataTransfer.files?.[0];
    if (!file)
      return;
    e.preventDefault();
    takeFile(file);
  };

  const recognise = () => {
    setBusy(true);
    setErr('');
    timer.current = setTimeout(() => {
      setBusy(false);
      // 演示用:window.__addrPasteFail = true 模拟识别服务出错
      if ((window as { __addrPasteFail?: boolean }).__addrPasteFail) {
        setOpen(false);
        reset();
        toast.error(t('kycCompany.paste.unavailable'));

        return;
      }
      const src = [text, img ? (OCR_SAMPLE[expected] ?? OCR_SAMPLE.US) : ''].filter(x => x.trim()).join('\n');
      const r = parseAddress(src, expected);
      if (!r) {
        setErr(t('kycCompany.paste.fail'));

        return;
      }
      update(d => applyAddrPaste(d, which, r));
      onFilled();
      setOpen(false);
      reset();
      setDone(true);
      setWarn(r.cc && expected && r.cc !== expected ? [r.cc, expected] : null);
    }, img ? IMAGE_MS : TEXT_MS);
  };

  const trigger = open
    ? null
    : (
        <button
          type="button"
          className="inline-flex cursor-pointer items-center gap-1 typo-body font-semibold text-(--accent) transition-colors hover:text-(--accent-hover)"
          onClick={() => {
            setOpen(true);
            setDone(false);
            setWarn(null);
            setErr('');
          }}
        >
          <SparklesIcon className="size-4" />
          {t('kycCompany.paste.btn')}
        </button>
      );

  const notes = (
    <>
      {done && (
        <Alert variant="primary">
          <SparklesIcon />
          <AlertTitle>{t('kycCompany.paste.done')}</AlertTitle>
        </Alert>
      )}
      {warn && (
        <Alert variant="warning">
          <AlertTriangleIcon />
          <AlertTitle>{t('kycCompany.paste.warn', { found: cn(warn[0]), expected: cn(warn[1]) })}</AlertTitle>
        </Alert>
      )}
    </>
  );

  const panel = (
    <>
      {open && (
        <div
          className="flex flex-col gap-2 rounded-lg border border-(--border) bg-(--surface) p-3"
          onDragOver={e => e.preventDefault()}
          onDrop={onDrop}
        >
          {img && (
            <div className="flex items-center gap-2">
              <img src={img.url} alt="" className="size-12 shrink-0 rounded-md border border-(--border) object-cover" />
              <span className="min-w-0 flex-1 truncate typo-caption text-(--muted)">{img.name}</span>
              {!busy && (
                <button type="button" aria-label={t('kycCompany.paste.removeImage')} className="shrink-0 cursor-pointer text-(--muted) hover:text-(--text)" onClick={() => setImg(null)}>
                  <Trash2Icon className="size-4" />
                </button>
              )}
            </div>
          )}
          <Textarea
            value={text}
            readOnly={busy}
            placeholder={t('kycCompany.paste.ph')}
            aria-invalid={!!err || undefined}
            onChange={e => setText(e.target.value)}
            onPaste={onPaste}
          />
          <div className="flex flex-wrap items-center gap-2">
            <button type="button" disabled={busy} className="inline-flex cursor-pointer items-center gap-1 typo-caption font-semibold text-(--accent) hover:text-(--accent-hover)" onClick={() => fileRef.current?.click()}>
              <ImageIcon className="size-3.5" />
              {t('kycCompany.paste.choose')}
            </button>
            <span className="typo-caption text-(--muted)">{t('kycCompany.paste.imgHint')}</span>
            <input
              ref={fileRef}
              type="file"
              accept="image/png,image/jpeg"
              hidden
              onChange={(e) => {
                takeFile(e.target.files?.[0]);
                e.target.value = '';
              }}
            />
          </div>
          {err && <p role="alert" className="typo-caption text-(--danger-text)">{err}</p>}
          <div className="flex gap-2">
            <Button className="flex-1" disabled={busy || !(img || text.trim())} onClick={recognise}>
              {busy && <Spinner />}
              {busy ? t('kycCompany.paste.going') : t('kycCompany.paste.go')}
            </Button>
            <Button
              variant="outline"
              disabled={busy}
              onClick={() => {
                setOpen(false);
                reset();
              }}
            >
              {t('kycCompany.paste.cancel')}
            </Button>
          </div>
        </div>
      )}
      {notes}
    </>
  );

  return { trigger, panel };
}

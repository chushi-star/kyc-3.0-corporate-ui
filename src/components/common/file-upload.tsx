import type { ReactNode } from 'react';
import { FileTextIcon, FileUpIcon, PaperclipIcon, XIcon } from 'lucide-react';
import { useId, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Spinner } from '@/components/ui';
import { cn } from '@/lib/utils';

export interface UploadedFile {
  id: string;
  name: string;
  size: number;
  type: string;
  url?: string;
  status: 'uploading' | 'done' | 'error';
}

interface CommonProps {
  maxFiles?: number;
  maxSizeMb?: number;
  accept?: string;
  /** 覆盖提示语下方那行限制说明。 */
  hint?: ReactNode;
  disabled?: boolean;
  className?: string;
}

interface UploadModeProps extends CommonProps {
  /** 异步上传模式:每个选中的文件经 `onUpload` 上传,列表跟踪 uploading/done/error。 */
  onUpload: (file: File) => Promise<{ id: string; url: string }>;
  files: UploadedFile[];
  onChange: (files: UploadedFile[]) => void;
}

interface CollectModeProps extends CommonProps {
  /** 纯 UI 模式(无 `onUpload`):只收集本地 `File[]`,不接上传。 */
  onUpload?: undefined;
  files: File[];
  onChange: (files: File[]) => void;
}

/**
 * 文件拖放区。传 `onUpload` 走异步上传(`UploadedFile[]` + 状态),不传则只收集 `File[]`;
 * `files`/`onChange` 是以 `onUpload` 判别的联合类型。
 */
export type FileUploadProps = UploadModeProps | CollectModeProps;

let fileIdCounter = 0;

export function FileUpload(props: FileUploadProps) {
  const { t } = useTranslation();
  const { maxFiles = 5, maxSizeMb = 20, accept = '.pdf,image/*', hint, disabled = false, className } = props;
  const inputId = useId();
  const inputRef = useRef<HTMLInputElement>(null);
  const [isDragging, setIsDragging] = useState(false);

  // 上传模式里串行的异步 setState 循环要读到最新的文件列表。
  const filesRef = useRef(props.files);
  filesRef.current = props.files;

  const count = props.files.length;

  async function addFiles(incoming: FileList | null) {
    if (!incoming || disabled || count >= maxFiles)
      return;
    const valid = Array.from(incoming)
      .filter(f => f.size <= maxSizeMb * 1024 * 1024)
      .slice(0, maxFiles - count);
    if (valid.length === 0)
      return;

    if (props.onUpload) {
      const { onUpload, onChange } = props;
      for (const file of valid) {
        const tempId = `file_${++fileIdCounter}`;
        const placeholder: UploadedFile = { id: tempId, name: file.name, size: file.size, type: file.type, status: 'uploading' };
        onChange([...(filesRef.current as UploadedFile[]), placeholder]);
        try {
          const result = await onUpload(file);
          onChange((filesRef.current as UploadedFile[]).map(f => f.id === tempId ? { ...f, id: result.id, url: result.url, status: 'done' } : f));
        }
        catch {
          onChange((filesRef.current as UploadedFile[]).map(f => f.id === tempId ? { ...f, status: 'error' } : f));
        }
      }
    }
    else {
      props.onChange([...(props.files as File[]), ...valid]);
    }
  }

  function removeUploaded(id: string) {
    if (props.onUpload)
      props.onChange(props.files.filter(f => f.id !== id));
  }

  function removeFile(file: File) {
    if (!props.onUpload)
      props.onChange(props.files.filter(f => f !== file));
  }

  return (
    <div className={cn('flex flex-col gap-2', className)}>
      <label
        htmlFor={inputId}
        aria-disabled={disabled}
        onDragOver={(e) => {
          e.preventDefault();
          if (!disabled)
            setIsDragging(true);
        }}
        onDragLeave={() => setIsDragging(false)}
        onDrop={(e) => {
          e.preventDefault();
          setIsDragging(false);
          addFiles(e.dataTransfer.files);
        }}
        className={cn(
          'flex flex-col items-center justify-center gap-2 rounded-md border border-dashed px-4 py-5 text-center transition-colors',
          disabled ? 'cursor-not-allowed opacity-50' : 'cursor-pointer',
          isDragging ? 'border-(--accent) bg-(--accent-subtle)' : 'border-(--border-strong) hover:bg-(--item-hover)',
        )}
      >
        <FileUpIcon size={18} className="text-(--muted)" />
        <span className="text-sm text-(--muted)">{t('common.filePicker.promptMulti')}</span>
        <span className="text-center text-xs text-(--subtle)">
          {hint ?? t('common.fileUpload.hint', { max: maxSizeMb, count: maxFiles })}
        </span>
        <input
          ref={inputRef}
          id={inputId}
          type="file"
          accept={accept}
          multiple
          disabled={disabled}
          className="hidden"
          onChange={(e) => {
            addFiles(e.target.files);
            e.target.value = '';
          }}
        />
      </label>

      {props.onUpload && props.files.length > 0 && (
        <div className="flex flex-col gap-1.5">
          {props.files.map(f => (
            <div key={f.id} className="flex items-center gap-2 rounded-md border border-(--border) bg-(--surface) px-3 py-1.5">
              {f.status === 'uploading'
                ? <Spinner className="size-3.5 text-(--accent)" />
                : f.status === 'error'
                  ? <XIcon size={14} className="text-(--danger)" />
                  : f.type.startsWith('image/')
                    ? <PaperclipIcon size={14} className="text-(--muted)" />
                    : <FileTextIcon size={14} className="text-(--muted)" />}
              <span className="flex-1 truncate text-sm text-(--text)">{f.name}</span>
              <span className="text-xs text-(--subtle)">
                {(f.size / 1024 / 1024).toFixed(1)}
                MB
              </span>
              {f.status === 'uploading' && <span className="text-xs text-(--accent)">{t('common.fileUpload.uploading')}</span>}
              {f.status === 'error' && <span className="text-xs text-(--danger)">{t('common.fileUpload.failed')}</span>}
              {f.status !== 'uploading' && (
                <button type="button" aria-label={t('common.filePicker.remove', { name: f.name })} className="cursor-pointer text-(--muted) hover:text-(--danger)" onClick={() => removeUploaded(f.id)}>
                  <XIcon size={14} />
                </button>
              )}
            </div>
          ))}
        </div>
      )}

      {!props.onUpload && props.files.length > 0 && (
        <ul className="flex flex-col gap-1.5">
          {props.files.map(file => (
            <li key={`${file.name}-${file.size}-${file.lastModified}`} className="flex items-center gap-2 rounded-md border border-(--border) px-3 py-2">
              <FileTextIcon size={16} className="shrink-0 text-(--muted)" />
              <span className="min-w-0 flex-1 truncate text-sm text-(--text)">{file.name}</span>
              <button type="button" aria-label={t('common.filePicker.remove', { name: file.name })} className="shrink-0 cursor-pointer text-(--muted) hover:text-(--danger-text)" onClick={() => removeFile(file)}>
                <XIcon size={14} />
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

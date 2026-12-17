import { GlobeIcon } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from '@/components/common';
import { LANGUAGES } from '@/i18n/languages';
import { cn } from '@/lib/utils';
import { useUiStore } from '@/store';

interface LanguageSwitcherProps {
  /**
   * 切换动作由调用方决定:有会话的顶栏走 `save({ language })` 落盘到用户偏好;
   * 登录页 / KYC 门没有(或还不能写)偏好,只 `setLang` 改本地。
   */
  onChange: (code: string) => void;
}

export function LanguageSwitcher({ onChange }: LanguageSwitcherProps) {
  const { t } = useTranslation();
  const lang = useUiStore(s => s.lang);

  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        aria-label={t('sidebar.menu.language')}
        className="flex size-9 cursor-pointer items-center justify-center rounded-full text-(--text) outline-none transition-colors hover:bg-(--item-hover) data-[state=open]:bg-(--item-hover)"
      >
        <GlobeIcon className="size-4.5" />
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="min-w-36">
        {LANGUAGES.map(l => (
          <DropdownMenuItem
            key={l.code}
            onClick={() => onChange(l.code)}
            className={cn('cursor-pointer', l.code === lang && 'text-(--accent)')}
          >
            {l.label}
          </DropdownMenuItem>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

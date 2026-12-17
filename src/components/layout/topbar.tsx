import { Link, useLocation } from '@tanstack/react-router';
import { LockIcon } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Logo } from '@/components/common';
import { flowProg } from '@/lib/kyc';
import { useKyc, useUiStore } from '@/store';
import { LanguageSwitcher } from './language-switcher';
import { ThemeToggle } from './theme-toggle';

/**
 * 顶栏(样式同 portal_v2 `Topbar`):左 logo,右侧语言 / 主题;开户流程内底边带进度条。AgentX 面板常驻,没有开关入口。
 * 企业 KYC 走 Camp Business 发的短链,无登录态,所以没有商户切换器与头像菜单。
 */
export function Topbar() {
  const { t } = useTranslation();
  const setLang = useUiStore(s => s.setLang);
  // 开户进度:走到流程第几格(不是完成度);不在流程里的页面没有
  const route = useLocation({ select: l => l.pathname.replace(/^\/|\/$/g, '') || 'home' });
  const s = useKyc();
  const prog = flowProg(s, route);
  const kycRef = s.ref;

  return (
    <div
      className="fixed top-0 left-0 z-22 flex h-(--header-h) items-center border-b border-(--border) bg-(--surface-glass) pt-(--header-pt) backdrop-blur-md"
      style={{ right: 'var(--split-pane-w, 0px)' }}
    >
      <div className="flex h-full min-w-0 items-center gap-3 px-4 md:pr-5">
        <Link to="/" aria-label={t('common.home')} className="flex shrink-0 items-center rounded-sm transition-opacity hover:opacity-80">
          <Logo height={32} />
        </Link>
        {/* 安全链接提示(demo9 企业顶栏):企业走 Camp Business 发的短链、无登录态;提交后带上申请编号。只在桌面出,手机放不下 */}
        <div className="hidden min-w-0 items-center gap-3 md:flex">
          <div aria-hidden className="h-5 w-px shrink-0 bg-(--border)" />
          <span className="flex min-w-0 items-center gap-1.5 typo-caption text-(--muted)">
            <LockIcon className="size-3.5 shrink-0" />
            <span className="truncate">
              {t('kyc.common.secureLink')}
              {kycRef && (
                <>
                  {' · '}
                  <b className="font-semibold text-(--text)">{kycRef}</b>
                </>
              )}
            </span>
          </span>
        </div>
      </div>
      <div className="ml-auto flex shrink-0 items-center gap-2 pr-4 md:pr-5">
        <LanguageSwitcher onChange={code => void setLang(code)} />
        <ThemeToggle />
      </div>
      {/* 进度条贴在顶栏底边、压住那条分隔线:跟着顶栏固定,正文滚动 / 回弹都不动 */}
      {prog != null && (
        <div className="absolute inset-x-0 -bottom-px h-0.5" role="progressbar" aria-valuenow={prog} aria-valuemin={0} aria-valuemax={100}>
          <div className="h-full bg-(--accent) transition-[width] duration-300" style={{ width: `${prog}%` }} />
        </div>
      )}
    </div>
  );
}

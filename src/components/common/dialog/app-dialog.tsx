import type { VariantProps } from 'class-variance-authority';
import type { ComponentProps, ReactNode } from 'react';
import { cva } from 'class-variance-authority';
import { ChevronLeftIcon, XIcon } from 'lucide-react';
import { createContext, use, useLayoutEffect, useRef } from 'react';
import { useTranslation } from 'react-i18next';
import { Dialog, DialogClose, DialogContent, DialogDescription, DialogTitle } from '@/components/ui';
import { cn } from '@/lib/utils';
import { useDismissKeyboardOnTap, useSoftKeyboardInset } from './use-soft-keyboard';

/**
 * 弹窗根,目前只转发 Radix Dialog,作为统一入口。手机 / 桌面形态的分界是 md(768),与全站的移动端断点一致。
 * 别在手机档换成 vaul(已试过撤回):它追着键盘挪 fixed 抽屉,踩 iOS 26 offsetTop 不归零的 bug;
 * 键盘适配见 use-soft-keyboard.ts。
 */
export function AppDialog({ open, onOpenChange, children }: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  children: ReactNode;
}) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      {children}
    </Dialog>
  );
}

/**
 * 弹窗外框:flex 列,页头页脚固定、只有 body 滚动。手机贴底、桌面居中;`size` 只管桌面最大宽度。
 * 通过 className 合并覆盖原版 `DialogContent` 的定位与间距,不改 `ui/dialog.tsx` 本身。
 */
const appDialogContentVariants = cva(
  cn(
    'fixed inset-x-0 bottom-0 left-auto z-50 flex w-full max-w-none flex-col gap-0 overflow-hidden rounded-t-xl rounded-b-none bg-background p-0 shadow-lg outline-none',
    'translate-x-0 translate-y-0',
    // 压掉 ui/dialog 自带的 sm:max-w-lg:形态分界在 md,640–767 仍是满宽的底部弹层
    'sm:max-w-none',
    /*
      进出场时长须带 data-[state] 变体写 [animation-duration:…]:Tailwind v4 的 duration-* 只管 transition,
      裸写又压不过 animate-in 的属性选择器。出场缓动别用 cubic-bezier(x,0,y,0) 一族,开头太平会显得卡住。
      时长与缓动须与 overlayClassName 保持一致。
    */
    'duration-300 data-[state=closed]:animate-out data-[state=open]:animate-in data-[state=closed]:fade-out-0 data-[state=open]:fade-in-0',
    'data-[state=open]:[animation-duration:300ms] data-[state=closed]:[animation-duration:200ms]',
    'data-[state=open]:[animation-timing-function:cubic-bezier(0.16,1,0.3,1)] data-[state=closed]:[animation-timing-function:cubic-bezier(0.4,0,1,1)]',
    'data-[state=closed]:slide-out-to-bottom data-[state=open]:slide-in-from-bottom',
    'md:inset-x-auto md:top-1/2 md:bottom-auto md:left-1/2 md:max-h-[calc(100dvh-5rem)] md:w-[calc(100%-2rem)] md:-translate-x-1/2 md:-translate-y-1/2 md:rounded-lg',
    'md:data-[state=closed]:slide-out-to-bottom-0 md:data-[state=open]:slide-in-from-bottom-0 md:data-[state=closed]:zoom-out-95 md:data-[state=open]:zoom-in-95',
    /*
      手机档只有一种形态:带遮罩的底部弹层(sheet)。平时顶部留 160px,键盘弹出时升到 8px,否则 Safari 安全区不够会平移可视区;
      top 写成 CSS 变量,scroll assist 读 --sheet-top 计算即将上移的距离。iOS 键盘只缩视觉视口,配合 useSoftKeyboardInset。
      (portal 另有不铺遮罩的「贴底卡」形态,本项目不带。)
    */
    '[--sheet-top:10rem] data-[keyboard=open]:[--sheet-top:0.5rem] top-(--sheet-top) transition-[top] ease-out motion-reduce:transition-none',
  ),
  {
    variants: {
      size: {
        'sm': 'md:max-w-sm',
        'md': 'md:max-w-md',
        'lg': 'md:max-w-lg',
        'xl': 'md:max-w-2xl',
        '2xl': 'md:max-w-230',
      },
    },
    defaultVariants: {
      size: 'lg',
    },
  },
);

/** 当前弹窗是否 sheet 形态,供各槽位调整手机排布;只表达形态,断点交给 max-md:。 */
const SheetLayoutContext = createContext(false);

export interface AppDialogContentProps
  extends ComponentProps<typeof DialogContent>, VariantProps<typeof appDialogContentVariants> {}

/**
 * 弹窗外框,内部组合 AppDialogHeader / AppDialogBody / AppDialogFooter。
 * 内层 panel 不可省:键盘弹出时外框保持满高,只有 panel 收缩到可视区,见 useSoftKeyboardInset。
 */
export function AppDialogContent({ className, size, children, ...props }: AppDialogContentProps) {
  const frameRef = useDismissKeyboardOnTap<HTMLDivElement>();
  const panelRef = useSoftKeyboardInset<HTMLDivElement>();

  return (
    <DialogContent
      ref={frameRef}
      showCloseButton={false}
      // 遮罩时长与缓动须与面板逐字一致,否则关闭时遮罩先消失
      overlayClassName={cn(
        'data-[state=open]:[animation-duration:300ms] data-[state=closed]:[animation-duration:200ms]',
        'data-[state=open]:[animation-timing-function:cubic-bezier(0.16,1,0.3,1)] data-[state=closed]:[animation-timing-function:cubic-bezier(0.4,0,1,1)]',
      )}
      className={cn(appDialogContentVariants({ size }), className)}
      {...props}
    >
      <SheetLayoutContext value>
        <div
          ref={panelRef}
          data-slot="app-dialog-panel"
          className={cn(
            // 底部内边距 = 垫底滚动距离 + 底部安全区(viewport-fit=cover 下框铺到屏底)。
            'flex min-h-0 flex-1 flex-col mb-(--band-bottom) pb-[calc(var(--keyboard-pad,0px)+env(safe-area-inset-bottom,0px))]',
            // margin / padding 随键盘过渡,避免跳动;别用 transition-all,这一层还负责滚动。
            'transition-[margin,padding] delay-100 duration-300 ease-in-out motion-reduce:transition-none',
            // 手机档由这一层滚动,页脚随内容走。
            'max-md:overflow-y-auto max-md:overscroll-contain',
          )}
        >
          {children}
        </div>
      </SheetLayoutContext>
    </DialogContent>
  );
}

export interface AppDialogHeaderProps {
  /** 通常是文案;也可以是自带 alt 的品牌字标节点。 */
  title: ReactNode;
  description?: string;
  /** 多步流程的左侧返回箭头。 */
  onBack?: () => void;
  /** 实体页头的前置头像(配合 caption);约定传 `<UserAvatar size="lg" shape="square" />`,与抽屉一致。 */
  avatar?: ReactNode;
  /** 标题上方的小标签,仅与 `avatar` 搭配时有意义。 */
  caption?: string;
  /** 尾部操作按钮,位于标题区与关闭按钮之间。 */
  actions?: ReactNode;
  showCloseButton?: boolean;
  className?: string;
}

// 与 drawer.tsx 的 CLOSE_BUTTON_CLASS 保持逐字一致。
const ICON_BUTTON_BASE_CLASS = 'flex size-9 shrink-0 cursor-pointer items-center justify-center rounded-md text-(--accent) transition-colors hover:bg-(--item-hover) focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-hidden disabled:pointer-events-none [&_svg]:pointer-events-none [&_svg]:shrink-0';
// 手机端点击区仍是 size-9,但图标贴外侧且去掉 hover 底色,视觉上与屏幕边缘齐平
const LEADING_ICON_BUTTON_CLASS = cn(ICON_BUTTON_BASE_CLASS, 'max-md:justify-start max-md:hover:bg-transparent');
const TRAILING_ICON_BUTTON_CLASS = cn(ICON_BUTTON_BASE_CLASS, 'max-md:justify-end max-md:hover:bg-transparent');

/** 弹窗页头:返回、标题区、操作、关闭排成一行;字段是封闭集合,`actions` 是唯一自由插槽且只放按钮类控件。 */
export function AppDialogHeader({ title, description, onBack, avatar, caption, actions, showCloseButton = true, className }: AppDialogHeaderProps) {
  const { t } = useTranslation();
  const isSheet = use(SheetLayoutContext);

  return (
    <div
      data-slot="app-dialog-header"
      className={cn(
        'flex shrink-0 items-center gap-2 px-3 py-3 md:px-5',
        // sheet 手机档整列滚动,页头吸顶。
        isSheet && 'max-md:sticky max-md:top-0 max-md:z-10 max-md:bg-background',
        className,
      )}
    >
      {onBack && (
        <button type="button" aria-label={t('common.goBack')} onClick={onBack} className={LEADING_ICON_BUTTON_CLASS}>
          <ChevronLeftIcon className="size-6" />
        </button>
      )}
      {avatar && <span className="shrink-0">{avatar}</span>}
      <div className="flex min-w-0 flex-1 flex-col">
        {caption && <span className="typo-caption text-(--muted)">{caption}</span>}
        {/* 覆盖 shadcn 标题字号,仅影响 AppDialog */}
        <DialogTitle className="typo-body-lg font-bold">{title}</DialogTitle>
        {description && <DialogDescription className="mt-2">{description}</DialogDescription>}
      </div>
      {actions && <div className="flex shrink-0 items-center gap-2">{actions}</div>}
      {showCloseButton && (
        <DialogClose className={TRAILING_ICON_BUTTON_CLASS}>
          <XIcon className="size-6" />
          <span className="sr-only">{t('common.close')}</span>
        </DialogClose>
      )}
    </div>
  );
}

/** 弹窗滚动区,自带内边距;键盘适配由外层 panel 负责,这里别补键盘高度的内边距。 */
/** `scrollResetKey` 变了 ⇒ 本层与外层 panel(sheet 手机档滚的是 panel)都回到顶部;分步流程换步时用 */
function useScrollResetOnKey<T extends HTMLElement>(key: unknown) {
  const ref = useRef<T>(null);

  useLayoutEffect(() => {
    const el = ref.current;
    if (!el)
      return;
    el.scrollTop = 0;
    const panel = el.closest<HTMLElement>('[data-slot="app-dialog-panel"]');
    if (panel)
      panel.scrollTop = 0;
  }, [key]);

  return ref;
}

export function AppDialogBody({ className, scrollResetKey, ...props }: ComponentProps<'div'> & {
  /** 分步流程传当前步骤:换步时内容回到顶部,不沿用上一步的滚动位置 */
  scrollResetKey?: unknown;
}) {
  const isSheet = use(SheetLayoutContext);
  const ref = useScrollResetOnKey<HTMLDivElement>(scrollResetKey);

  return (
    <div
      ref={ref}
      data-slot="app-dialog-body"
      className={cn(
        'min-h-0 flex-1 overflow-y-auto overscroll-contain px-3 py-4 md:px-5',
        // sheet 手机档不自己滚,由外层 panel 滚。
        isSheet && 'max-md:flex-none max-md:overflow-y-visible',
        className,
      )}
      {...props}
    />
  );
}

export type AppDialogFooterVariant = 'end' | 'split' | 'stacked' | 'center' | 'pair';

const FOOTER_VARIANT_CLASS: Record<AppDialogFooterVariant, string> = {
  end: 'flex-col-reverse gap-2 md:flex-row md:justify-end',
  split: 'flex-col-reverse gap-2 md:flex-row md:justify-between',
  stacked: 'flex-col gap-3',
  center: 'flex-col-reverse gap-2 md:flex-row md:justify-center',
  // 取消 | 主按钮 等宽并排,任何宽度都不叠;DOM 顺序即左右顺序
  pair: 'flex-row gap-2 *:flex-1',
};

export interface AppDialogFooterProps extends ComponentProps<'div'> {
  /** `end` 默认右对齐;`split` 次要按钮靠左;`stacked` 全宽主按钮 + 链接式取消;`center` 单个按钮用(单按钮右对齐看着像放错了);`pair` 取消 | 主按钮等宽并排。 */
  variant?: AppDialogFooterVariant;
  /** sheet 手机档页脚随内容滚、不钉底。只给入金 / 出金 / 兑换 / 划转 / 收单这类长流程;其余 sheet 默认钉底。 */
  scrollWithContent?: boolean;
}

/** 弹窗页脚操作区,body 滚动时保持不动;排布是封闭集合,内容自由。 */
export function AppDialogFooter({ variant = 'end', scrollWithContent = false, className, ...props }: AppDialogFooterProps) {
  const isSheet = use(SheetLayoutContext);

  return (
    <div
      data-slot="app-dialog-footer"
      className={cn(
        'flex shrink-0 px-3 py-3 md:px-5',
        FOOTER_VARIANT_CLASS[variant],
        // mt-auto 让短内容时仍沉底。
        isSheet && 'max-md:mt-auto',
        // 短表单钉底(滚动容器是 panel,它已收到键盘上沿,页脚跟着停在键盘上方);安全区由页脚自己垫、负 margin 吃掉 panel 那段。
        isSheet && !scrollWithContent && 'max-md:sticky max-md:bottom-0 max-md:z-1 max-md:mb-[calc(-1*env(safe-area-inset-bottom,0px))] max-md:bg-background max-md:pb-[calc(0.75rem+env(safe-area-inset-bottom,0px))]',
        className,
      )}
      {...props}
    />
  );
}

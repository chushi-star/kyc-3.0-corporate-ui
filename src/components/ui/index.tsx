/*
  shadcn 生成的原版组件(已换成本项目的 token)。选型以 docs/components.md 为准。
  ⛔ 下面这些在 @/components/common 有定制封装,业务代码别直接用原版(ESLint `uiRaw` 强制,只有 components/common 自己能引):
    Popover* / DropdownMenu* / Command*  → common 同名导出(app-popover / app-dropdown-menu / app-command)
    Dialog*   → AppDialog 系列           AlertDialog* → ConfirmDialog
    Badge     → AppBadge                 Calendar     → DateInput(日期字段一律用它)
    Avatar*   → UserAvatar
  ✅ 没有封装层、直接从这里用:Button / Input / Textarea / Checkbox / Switch / Spinner / Alert / Tooltip / Skeleton / Label / InputGroup。
  Sonner 的 <Toaster> 只在 __root 挂一次;弹提示用 `toast`(sonner)。
*/
export * from './alert';
export * from './alert-dialog';
export * from './avatar';
export * from './badge';
export * from './button';
export * from './calendar';
export * from './checkbox';
export * from './command';
export * from './dialog';
export * from './dropdown-menu';
export * from './input';
export * from './input-group';
export * from './label';
export * from './popover';
export * from './skeleton';
export * from './sonner';
export * from './spinner';
export * from './switch';
export * from './textarea';
export * from './tooltip';

import type { AvatarTextKind } from '@/lib/avatar-initials';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui';
import { avatarText } from '@/lib/avatar-initials';
import { cn } from '@/lib/utils';

type Size = 'sm' | 'md' | 'lg';

const SIZE_CLASS: Record<Size, string> = {
  sm: 'size-7',
  md: 'size-8',
  lg: 'size-10',
};

/**
 * 字号 = 头像宽度的百分比(`cqi`,外壳是 `@container`):头像多大字多大,调用方用 `className` 改尺寸时字号跟着走。
 * 按字形类别 × 个数分档:两个汉字比两个拉丁字母宽一截,小一档;emoji 只有一个、自带留白,大一档。
 * 数值照搬旧仓(2026-10-14 用户目测认可,圆形下最宽的 `WM` / `非金` 留得出边)
 */
const TEXT_SIZE: Record<AvatarTextKind, { one: string; two: string }> = {
  latin: { one: 'text-[length:46cqi]', two: 'text-[length:38cqi]' },
  cjk: { one: 'text-[length:46cqi]', two: 'text-[length:34cqi]' },
  emoji: { one: 'text-[length:54cqi]', two: 'text-[length:54cqi]' },
};

interface UserAvatarProps {
  name: string;
  src?: string;
  size?: Size;
  shape?: 'circle' | 'square';
  className?: string;
}

export function UserAvatar({ name, src, size = 'md', shape = 'circle', className }: UserAvatarProps) {
  const { text, kind, count } = avatarText(name);

  return (
    <Avatar
      className={cn(
        '@container',
        SIZE_CLASS[size],
        shape === 'square' && 'rounded-md',
        className,
      )}
    >
      {src && <AvatarImage src={src} alt={name} />}
      <AvatarFallback
        className={cn(
          'leading-none font-semibold text-(--avatar-text) select-none',
          count > 1 ? TEXT_SIZE[kind].two : TEXT_SIZE[kind].one,
          shape === 'square' && 'rounded-md',
        )}
        style={{
          background: 'linear-gradient(135deg, var(--avatar-gradient-from), var(--avatar-gradient-to))',
          boxShadow: 'var(--shadow-avatar-inset)',
        }}
      >
        {text}
      </AvatarFallback>
    </Avatar>
  );
}

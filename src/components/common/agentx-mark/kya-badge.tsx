import { useId } from 'react';
import { cn } from '@/lib/utils';

/*
  KYA 认证徽章 —— 移植自 CAMP-E 原型(badgeSvg 的小尺寸版):金属外圈(左上受光、右下压暗)+ 下沉的珐琅面 + 凸起的切面星。
  这是一张**插画素材**,金属 / 珐琅的色值就是图本身,不走主题 token(深浅色下都长一样)。
  渐变 / 裁剪的 id 用 useId 生成,页面上放几枚都不会互相串。
*/

const SHIELD = 'M20 1.6L36.4 7.6V21.6C36.4 32 29.6 40.2 20 44.4C10.4 40.2 3.6 32 3.6 21.6V7.6Z';
const SPARK = 'M12 1.8C12.7 7.4 16.6 11.3 22.2 12C16.6 12.7 12.7 16.6 12 22.2C11.3 16.6 7.4 12.7 1.8 12C7.4 11.3 11.3 7.4 12 1.8Z';
/** 以徽章中心 (20,23) 缩放盾形 —— 珐琅面比外圈小一圈。 */
const FIELD_TRANSFORM = 'translate(20 23) scale(0.78) translate(-20 -23)';

export function KyaBadge({ className }: { className?: string }) {
  const baseId = useId().replace(/:/g, '');
  const id = (name: string) => `${name}-${baseId}`;
  const url = (name: string) => `url(#${id(name)})`;

  return (
    <svg viewBox="0 0 40 46" className={cn('drop-shadow-sm', className)} aria-hidden>
      <defs>
        <linearGradient id={id('metal')} x1="6" y1="3" x2="34" y2="44" gradientUnits="userSpaceOnUse">
          <stop offset="0" stopColor="#fff6dc" />
          <stop offset=".28" stopColor="#efd08a" />
          <stop offset=".55" stopColor="#d7b46a" />
          <stop offset=".8" stopColor="#a8823f" />
          <stop offset="1" stopColor="#6e4e1c" />
        </linearGradient>
        <linearGradient id={id('edge')} x1="4" y1="2" x2="36" y2="44" gradientUnits="userSpaceOnUse">
          <stop offset="0" stopColor="#5c3f12" stopOpacity=".5" />
          <stop offset="1" stopColor="#3a2608" stopOpacity=".85" />
        </linearGradient>
        <linearGradient id={id('spec')} x1="4" y1="2" x2="22" y2="24" gradientUnits="userSpaceOnUse">
          <stop offset="0" stopColor="#fff" stopOpacity=".95" />
          <stop offset="1" stopColor="#fff" stopOpacity="0" />
        </linearGradient>
        <linearGradient id={id('well')} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#05030f" stopOpacity=".85" />
          <stop offset=".5" stopColor="#05030f" stopOpacity=".15" />
          <stop offset="1" stopColor="#f6e7c1" stopOpacity=".3" />
        </linearGradient>
        <radialGradient id={id('enamel')} cx="20" cy="17" r="22" gradientUnits="userSpaceOnUse">
          <stop offset="0" stopColor="#3a2b86" />
          <stop offset=".55" stopColor="#1a1244" />
          <stop offset="1" stopColor="#08061a" />
        </radialGradient>
        <linearGradient id={id('star')} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#fff8e4" />
          <stop offset=".45" stopColor="#f0d38e" />
          <stop offset="1" stopColor="#c39448" />
        </linearGradient>
        <clipPath id={id('shield')}><path d={SHIELD} /></clipPath>
        <clipPath id={id('field')}><path d={SHIELD} transform={FIELD_TRANSFORM} /></clipPath>
        <clipPath id={id('spark')}><path d={SPARK} /></clipPath>
      </defs>

      <path d={SHIELD} fill={url('metal')} />
      <path d={SHIELD} fill="none" stroke={url('edge')} strokeWidth="1" vectorEffect="non-scaling-stroke" />
      <g clipPath={url('shield')}><path d={SHIELD} fill="none" stroke={url('spec')} strokeWidth="2.4" /></g>
      <path d={SHIELD} transform={FIELD_TRANSFORM} fill={url('enamel')} />
      <g clipPath={url('field')}><path d={SHIELD} transform={FIELD_TRANSFORM} fill="none" stroke={url('well')} strokeWidth="3.4" /></g>
      <path d={SHIELD} transform={FIELD_TRANSFORM} fill="none" stroke="#2a1a05" strokeOpacity=".6" strokeWidth=".6" />

      {/* 切面星:光从左上来,左上两面亮、右下两面暗,底下压一层影子显得凸起 */}
      <g transform="translate(9.2 11.2) scale(.9)">
        <path d={SPARK} transform="translate(.5 .9)" fill="#05030f" opacity=".6" />
        <path d={SPARK} fill={url('star')} />
        <g clipPath={url('spark')}>
          <path d="M12 12H0V0H12Z" fill="#fffaf0" opacity=".4" />
          <path d="M12 12L12 0L24 0ZM12 12H24V24H12ZM12 12L0 12L0 24Z" fill="#6b4a17" opacity=".5" />
        </g>
        <path d={SPARK} fill="none" stroke="#fff3cf" strokeOpacity=".55" strokeWidth=".3" />
      </g>
    </svg>
  );
}

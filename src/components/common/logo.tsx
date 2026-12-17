/**
 * 品牌标,矢量走 public/images/logo{,-dark}.svg;别改回内联 SVG(会让首屏 chunk 增大约 63KB)。
 * aspectRatio 不能省,否则图片加载前布局会塌陷。
 */
export function Logo({ height = 34 }: { height?: number }) {
  return (
    <div className="flex items-center" style={{ height }}>
      <img
        src="/images/logo.svg"
        alt="CAMP"
        className="h-full w-auto dark:hidden"
        style={{ aspectRatio: '402 / 104' }}
      />
      <img
        src="/images/logo-dark.svg"
        alt="CAMP"
        className="hidden h-full w-auto dark:block"
        style={{ aspectRatio: '402 / 104' }}
      />
    </div>
  );
}

import { useResponsive } from 'ahooks';

/** 面板此刻是不是手机浮层(< md,看视口 —— 设备形态,不看工作区:浮层本身决定工作区有多宽)。同 portal_v2 */
export function usePaneSheet(): boolean {
  return !useResponsive().md;
}

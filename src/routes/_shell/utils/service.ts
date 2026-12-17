import type { KycState } from '@/lib/kyc';
import { useNavigate } from '@tanstack/react-router';
import { useTranslation } from 'react-i18next';
import { toast } from 'sonner';
import { addNeedRaq, missing, needRaq, nextStep, prevStep, raqAnswered, required } from '@/lib/kyc';
import { useKycStore } from '@/store';
import { useGo } from './nav';

/**
 * 风险认知评估 / 合格投资者两个子页在哪儿被渲染(决定返回到哪、做完去哪、按钮叫什么):
 * - `service`:Service requirements 只需要这一项,直接嵌在 task/service 里;
 * - `service-sub`:task/service 列出两项,点进子页(子页自己的路由);
 * - `add` / `add-sub`:认证通过后的追加服务,同上两种,壳是 addreq。
 */
export type SvcCtx = 'service' | 'service-sub' | 'add' | 'add-sub';

export const inAdd = (ctx: SvcCtx) => ctx === 'add' || ctx === 'add-sub';

/** 子步骤的返回目标(demo 的 svcBack) */
export function svcBack(s: KycState, ctx: SvcCtx): string {
  switch (ctx) {
    case 'service':
      return s.ret || prevStep(s, 'task/service');
    case 'service-sub':
      return 'task/service';
    case 'add':
      return 'addsvc';
    case 'add-sub':
      return 'addreq';
  }
}

/** Service requirements 与追加服务的动作(demo 的 save 的 service 分支 / svcStep / svcNext / addSubmit) */
export function useSvcActions() {
  const { t } = useTranslation();
  const update = useKycStore(st => st.update);
  const go = useGo();
  const navigate = useNavigate();

  /** 存 Service requirements 并去下一步;评估没答完要拦 */
  const saveService = () => {
    const s = useKycStore.getState().s;
    if (needRaq(s) && !raqAnswered(s)) {
      toast.error(t('kycService.raqFirst'));

      return;
    }
    if (missing(s.f, required(s, 'service')).length) {
      toast.error(t('kyc.common.completeHighlighted'));

      return;
    }
    const ret = s.ret;
    update((d) => {
      d.done.service = true;
      d.ret = null;
    });
    go(ret || nextStep(useKycStore.getState().s, 'task/service'));
    toast.success(t('kyc.common.saved'));
  };

  /** 追加服务提交 CRRM 审核 */
  const addSubmit = () => {
    const s = useKycStore.getState().s;
    if (addNeedRaq(s) && !raqAnswered(s)) {
      toast.error(t('kycService.raqFirst'));

      return;
    }
    if (missing(s.f, required(s, 'addsvc')).length) {
      toast.error(t('kyc.common.completeHighlighted'));

      return;
    }
    update((d) => {
      d.add = { ...d.add, sub: [...d.add.sub, ...d.add.sel], sel: [] };
    });
    go('status');
    toast.success(t('kycService.submitted'));
  };

  /** 子步骤做完:嵌在壳里的直接存 / 提交,独立子页回到列表 */
  const finish = (ctx: SvcCtx) => {
    if (ctx === 'service')
      saveService();
    else if (ctx === 'add')
      addSubmit();
    else
      go(svcBack(useKycStore.getState().s, ctx));
  };

  /** 从列表进子步骤;评估从第一题开始。追加服务流程带上 from=addreq,子页据此决定返回与选项 */
  const openStep = (id: 'raq' | 'inv', from: 'task/service' | 'addreq') => {
    if (id === 'raq') {
      update((d) => {
        d.raqI = 0;
      });
    }
    const search = from === 'addreq' ? { from: 'addreq' as const } : {};
    if (id === 'raq')
      void navigate({ to: '/task/service/raq', search });
    else
      void navigate({ to: '/task/service/inv', search });
  };

  return { saveService, addSubmit, finish, openStep };
}

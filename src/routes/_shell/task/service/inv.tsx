import { createFileRoute } from '@tanstack/react-router';
import { InvStep } from '../../components/service-inv';

/** from=addreq:从追加服务的子步骤列表进来(决定返回到哪、做完回哪、给不给「暂不申请」) */
interface Search { from?: 'addreq' }

export const Route = createFileRoute('/_shell/task/service/inv')({
  validateSearch: (q: Record<string, unknown>): Search => q.from === 'addreq' ? { from: 'addreq' } : {},
  component: InvPage,
});

/** 合格投资者认证子页:Service requirements / 追加服务有两项时,从列表点进来 */
function InvPage() {
  const { from } = Route.useSearch();

  return <InvStep ctx={from === 'addreq' ? 'add-sub' : 'service-sub'} />;
}

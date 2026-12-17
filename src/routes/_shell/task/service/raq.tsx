import { createFileRoute } from '@tanstack/react-router';
import { RaqStep } from '../../components/service-raq';

/** from=addreq:从追加服务的子步骤列表进来(决定返回到哪、做完回哪) */
interface Search { from?: 'addreq' }

export const Route = createFileRoute('/_shell/task/service/raq')({
  validateSearch: (q: Record<string, unknown>): Search => q.from === 'addreq' ? { from: 'addreq' } : {},
  component: RaqPage,
});

/** 风险认知评估子页:Service requirements / 追加服务有两项时,从列表点进来 */
function RaqPage() {
  const { from } = Route.useSearch();

  return <RaqStep ctx={from === 'addreq' ? 'add-sub' : 'service-sub'} />;
}

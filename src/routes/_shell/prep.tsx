import type { MatItem } from '@/lib/kyc';
import { createFileRoute } from '@tanstack/react-router';
import { FileTextIcon } from 'lucide-react';
import { Trans, useTranslation } from 'react-i18next';
import { ContentCard, IconTile, InfoStrip } from '@/components/common';
import { Button } from '@/components/ui';
import { IRS, isListed, materials, nextStep, prepCorppass, tasks, tOk, useKycText } from '@/lib/kyc';
import { useKyc, useKycStore } from '@/store';
import { FlowPage, Section } from './components';
import { useGo } from './utils';

export const Route = createFileRoute('/_shell/prep')({
  component: Prep,
});

const ROUTE = 'prep';

/**
 * 材料须知:选完服务、动手之前,先把要准备的材料说一屏。本屏不收任何东西 —— 文件仍在各步骤里交,或者发给 AgentX。
 * 清单由规则层 `materials(s)` 给出(只看公司概况与所选服务,不随后面交了什么而缩短),分「必备」和「视情况才需要」两组。
 */
function Prep() {
  const { t } = useTranslation();
  const s = useKyc();
  const update = useKycStore(st => st.update);
  const go = useGo();
  const mats = materials(s);
  const must = mats.filter(x => !x.cond);
  const maybe = mats.filter(x => x.cond);
  // 已经开始做清单了(或这屏看过了)就是「继续」,否则是「开始」
  const started = !!s.done.prep || tasks(s).some(x => tOk(s, x));

  return (
    <FlowPage
      route={ROUTE}
      title={t('kycStart.prep.title')}
      back="services"
      footer={(
        <Button
          size="lg"
          onClick={() => {
            update((d) => {
              d.done.prep = true;
            });
            go(nextStep(useKycStore.getState().s, ROUTE));
          }}
        >
          {started ? t('kyc.common.continue') : t('kycStart.prep.start')}
        </Button>
      )}
    >
      {prepCorppass(s) && <InfoStrip>{t('kycStart.prep.corppass')}</InfoStrip>}
      {must.length > 0 && (
        <Section title={t('kycStart.prep.must')}>
          <MatList items={must} />
        </Section>
      )}
      {maybe.length > 0 && (
        <Section title={t('kycStart.prep.maybe')}>
          <MatList items={maybe} />
        </Section>
      )}
    </FlowPage>
  );
}

function MatList({ items }: { items: MatItem[] }) {
  return (
    <ContentCard className="flex flex-col divide-y divide-(--border) px-4">
      {items.map(x => <MatRow key={matKey(x)} item={x} />)}
    </ContentCard>
  );
}

const matKey = (x: MatItem) => x.k === 'slot' ? `slot-${x.id}` : x.k === 'irs' ? `irs-${x.form}` : x.k === 'qdoc' ? `qdoc-${x.t}` : x.k === 'qup' ? `qup-${x.q}` : x.k;

/** 一行:图标 + 名称 + 说明(任选其一的文件 / 包含哪些)+ 条件(视情况那一组才有) */
function MatRow({ item }: { item: MatItem }) {
  const { name, desc, cond } = useMatText(item);

  return (
    <div className="flex items-start gap-3 py-3">
      <IconTile icon={FileTextIcon} className="size-8 rounded-lg [&_svg]:size-4" />
      <div className="flex min-w-0 flex-1 flex-col gap-0.5">
        <span className="typo-body font-semibold text-(--text)">{name}</span>
        {desc && <span className="typo-caption text-(--description)">{desc}</span>}
        {cond && <span className="typo-caption text-(--muted)">{cond}</span>}
      </div>
    </div>
  );
}

/** 每一行的三段文字:固定项取页面词条,规则数据里的名称(文件类型、问卷材料)经 `useKycText` 翻译 */
function useMatText(x: MatItem): { name: React.ReactNode; desc: React.ReactNode; cond: string } {
  const { t } = useTranslation();
  const tx = useKycText();
  const s = useKyc();
  const listed = isListed(s);
  const anyOf = (opts?: string[]) => opts?.length ? t('kycStart.prep.anyOf', { list: opts.map(tx).join(t('kycStart.prep.sep')) }) : '';

  switch (x.k) {
    case 'slot': {
      const sub = t(`kycStart.prep.slot.${x.id}.sub`, { defaultValue: t(`kyc.slot.${x.id}.sub`, { defaultValue: '' }) });

      return {
        name: t(`kycStart.prep.slot.${x.id}.name`, { defaultValue: t(`kyc.slot.${x.id}.name`) }),
        desc: [sub, anyOf(x.opts)].filter(Boolean).join(t('kycStart.prep.stop')),
        cond: x.cond ? t('kycStart.prep.cond.notOnCoi') : '',
      };
    }
    case 'selfId':
      return { name: t('kycStart.prep.selfId.name'), desc: t(s.f.coi === 'SG' ? 'kycStart.prep.selfId.descSg' : 'kycStart.prep.selfId.desc'), cond: '' };
    case 'uboId':
    case 'dirId':
      return { name: t(`kycStart.prep.${x.k}.name`), desc: t(`kycStart.prep.${x.k}.desc`), cond: '' };
    case 'poa':
      return { name: t('kycStart.prep.poa.name'), desc: t(listed ? 'kycStart.prep.poa.descListed' : 'kycStart.prep.poa.desc'), cond: '' };
    case 'auth':
      return { name: t('kycStart.prep.auth.name'), desc: t('kycStart.prep.auth.desc'), cond: t(listed ? 'kycStart.prep.cond.notDirector' : 'kycStart.prep.cond.notDirectorOrUbo') };
    case 'inv':
      return { name: t('kycStart.prep.inv.name'), desc: t('kycStart.prep.inv.desc'), cond: t('kycStart.prep.cond.inv') };
    case 'irs': {
      const form = IRS[x.form];

      return {
        name: tx(form[0]),
        // 「从 irs.gov 下载…」里的 irs.gov 是可点的链接,新窗口打开官方表格
        desc: <Trans t={t} i18nKey="kycStart.prep.irs.desc" components={{ a: <a href={form[1]} target="_blank" rel="noopener noreferrer" className="font-semibold text-(--accent-text) hover:underline" /> }} />,
        cond: x.cond ? t(`kycStart.prep.cond.${x.cond}`) : '',
      };
    }
    case 'qdoc':
      return {
        name: tx(x.t),
        desc: x.items.length ? t(x.items.length > 2 ? 'kycStart.prep.includingMore' : 'kycStart.prep.including', { list: x.items.slice(0, 2).map(tx).join(t('kycStart.prep.semi')), count: x.items.length, more: x.items.length - 2 }) : '',
        cond: '',
      };
    case 'qup':
      return { name: tx(x.q), desc: x.sub ? tx(x.sub) : '', cond: x.cond ? t('kycStart.prep.cond.questionnaire') : '' };
  }
}

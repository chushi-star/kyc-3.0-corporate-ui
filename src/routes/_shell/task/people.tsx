import type { ReactNode } from 'react';
import type { PersonDraft } from '../components/people-person-dialog';
import type { KycState, PeopleReq, ResetKind } from '@/lib/kyc';
import { createFileRoute } from '@tanstack/react-router';
import { useMount } from 'ahooks';
import { CheckIcon, PlusIcon } from 'lucide-react';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { toast } from 'sonner';
import { AppBadge, ContentCard } from '@/components/common';
import { Button, Checkbox } from '@/components/ui';
import { applyReset, byLink, ccAs, ccReuse, empty, ensureMe, extractUbo, isListed, me, mockId, needAuthLetter, needContact, nextStep, peopleReq, personStatus, prevStep, required, resetLoss, seedDirectors, titleCase } from '@/lib/kyc';
import { useKyc, useKycStore } from '@/store';
import { FieldRow, SwitchField, TextField } from '../components/fields';
import { FlowPage, Section } from '../components/flow-page';
import { LossDialog } from '../components/loss-dialog';
import { PersonCard } from '../components/people-person-card';
import { PersonDialog } from '../components/people-person-dialog';
import { scrollToFirstError, useStepForm } from '../hooks/use-step-form';
import { useGo } from '../utils/nav';
import { firstName } from '../utils/people';

export const Route = createFileRoute('/_shell/task/people')({
  component: People,
});

const ROUTE = 'task/people';

/** 存盘拦截标红的联系方式:哪个人、缺哪几项 */
type ContactErr = { id: string; fields: ('email' | 'phone')[] } | null;

const uboTotal = (s: KycState) => s.people.reduce((a, p) => a + (p.roles.includes('ubo') ? +p.own || 0 : 0), 0);

/**
 * UBO、董事与授权签署人(A2.2.1 #12/#13/#15、A2.3.1 #16)。
 * 名单在 `s.people`(不在表单值袋里),人员资料走抽屉;表单只管各人名下的上传件与 company contact。
 * 存盘前照 demo 的顺序逐条拦:名单要求 → 本人核验 → 其他人材料 → 验证链接 → 授权书 → 签署人联系方式 → 必填 → 持股合计。
 */
function People() {
  const { t } = useTranslation();
  const s = useKyc();
  const update = useKycStore(st => st.update);
  const go = useGo();
  const listed = isListed(s);
  const [drawer, setDrawer] = useState<{ id: string | null; draft: PersonDraft } | null>(null);
  const [pending, setPending] = useState<ResetKind | null>(null);
  const [contactErr, setContactErr] = useState<ContactErr>(null);

  const reqLabel = (r: PeopleReq) => r.k === 'incomplete' ? t('kycPeople.req.incomplete', { count: r.n }) : t(`kycPeople.req.${r.k}`);

  const { form, submit, resync, markErrors } = useStepForm({
    required: st => required(st, 'people'),
    guard: st => saveGuard(st),
    onValid: (st) => {
      if (uboTotal(st) > 100) {
        toast.error(t('kycPeople.toast.ownOver'));

        return;
      }
      const r = st.ret || nextStep(st, ROUTE);
      update((d) => {
        d.done.people = true;
        d.ret = null;
      });
      go(r);
      toast.success(t('kyc.common.saved'));
    },
  });

  /** 存盘前的拦截(demo `save` 的 people 分支);返回提示即不放行 */
  function saveGuard(st: KycState): string | null {
    const miss = peopleReq(st).filter(r => !r.ok);
    if (miss.length)
      return t('kycPeople.toast.addReq', { list: miss.map(reqLabel).join(', ') });
    const m = me(st);
    if (m && personStatus(st, m) === 'todo')
      return t('kycPeople.toast.meFirst');
    const lack = st.people.find(p => !p.me && personStatus(st, p) === 'todo');
    if (lack) {
      // 还空着的上传件标红
      markErrors(required(st, 'people').filter(k => empty(st.f[k])));

      return t('kycPeople.toast.uploadFor', { name: firstName(lack.name) });
    }
    const inv = st.people.find(p => byLink(p) && p.inv !== 'done');
    if (inv)
      return inv.inv === 'sent' ? t('kycPeople.toast.waitingFor', { name: firstName(inv.name) }) : t('kycPeople.toast.sendLinkTo', { name: firstName(inv.name) });
    const al = st.people.find(p => needAuthLetter(p) && !st.f[`auth_${p.id}`]);
    if (al)
      return al.me ? t('kycPeople.toast.authLetterMe') : t('kycPeople.toast.authLetterFor', { name: firstName(al.name) });
    // A2.2.1 #15(2):授权签署人的邮箱与电话
    const nc = st.people.find(p => needContact(st, p) && !(p.email && p.phone));
    if (nc) {
      setContactErr({ id: nc.id, fields: (['email', 'phone'] as const).filter(x => !nc[x]) });
      scrollToFirstError();

      return nc.me ? t('kycPeople.toast.contactMe') : t('kycPeople.toast.contactFor', { name: firstName(nc.name) });
    }

    return null;
  }

  // 进页面:补上本人、从所有权文件提取 UBO、上市公司预填董事;本人还叫「You」时换成填过的姓名。
  // demo 每次重绘都跑,这几步都防重入,挂载时跑一次效果相同
  useMount(() => {
    update((d) => {
      ensureMe(d);
      extractUbo(d);
      seedDirectors(d);
      const m = me(d);
      if (d.f.fullName && m?.name === 'You')
        m.name = titleCase(d.f.fullName);
    });
    resync();
  });

  /** 所有权声明一改,已申报的 UBO / UEC 与所有权文件全部作废 —— 有东西会丢先确认(规矩 3) */
  const toggleDecl = (kind: ResetKind) => {
    if (resetLoss(s, kind).length) {
      setPending(kind);

      return;
    }
    update(d => applyReset(d, kind));
    resync();
  };

  /** 本人证件传完就读,把姓名 / 生日 / 国籍填进去 —— 收了证件却还让客户手敲一遍,没有道理 */
  const onMeIdUploaded = () => {
    update((d) => {
      const m = mockId(d);
      d.f.idType = d.f.idType || 'passport';
      Object.assign(d.f, { fullName: m.fullName, dob: m.dob, idNo: m.idNo, idExpiry: m.idExpiry, nationality: d.f.nationality || d.f.coi });
      const p0 = me(d);
      if (p0) {
        p0.name = titleCase(m.fullName);
        p0.dob = m.dob;
        p0.nat = p0.nat || d.f.nationality;
        p0.pre = 'your ID';
      }
    });
    resync();
    toast.success(t('kycPeople.toast.readFromId'));
  };

  const openEdit = (id: string) => {
    const p = s.people.find(x => x.id === id);
    if (p)
      setDrawer({ id, draft: structuredClone(p) });
  };

  const req = peopleReq(s);
  const own = uboTotal(s);
  const shareholders: string[] = s.f.lcShareholders ?? [];
  const reqKeys = required(s, 'people');

  return (
    <FlowPage
      route={ROUTE}
      title={listed ? t('kyc.step.people.titleListed') : t('kyc.step.people.title')}
      back={s.ret || prevStep(s, ROUTE)}
      footer={<Button size="lg" onClick={submit}>{t('kyc.common.saveAndContinue')}</Button>}
    >
      {listed && shareholders.length > 0 && (
        // 来源标签挂在小节标题旁(框外),框里只放内容
        <Section title={t('kycPeople.substantialShareholders')} extra={<AppBadge tone="success" size="sm" icon={<CheckIcon />}>{t('kycPeople.fromAnnualReport')}</AppBadge>}>
          <ContentCard className="p-4 typo-body text-(--text)">{shareholders.join(', ')}</ContentCard>
        </Section>
      )}

      {!listed && (
        <Section title={t('kycPeople.ownershipDeclaration')}>
          <div className="flex flex-col gap-2">
            <DeclRow checked={!!s.f.listcoParent} onToggle={() => toggleDecl('listcoParent')}>{t('kycPeople.listcoParent')}</DeclRow>
            {!s.f.listcoParent && <DeclRow checked={!!s.f.noUbo} onToggle={() => toggleDecl('noUbo')}>{t('kycPeople.noUbo')}</DeclRow>}
          </div>
        </Section>
      )}

      <div className="flex flex-wrap gap-2">
        {req.map(r => (
          <AppBadge key={r.k} tone={r.ok ? 'success' : 'neutral'} icon={r.ok ? <CheckIcon /> : <PlusIcon />}>{reqLabel(r)}</AppBadge>
        ))}
        {!listed && own > 0 && <AppBadge tone={own > 100 ? 'danger' : 'neutral'}>{t('kycPeople.ownDeclared', { own })}</AppBadge>}
      </div>

      <div className="flex flex-col gap-3">
        {s.people.map(p => (
          <PersonCard
            key={p.id}
            person={p}
            form={form}
            onEdit={openEdit}
            contactErr={contactErr?.id === p.id ? contactErr.fields : []}
            onContactFix={field => setContactErr(e => e && e.id === p.id ? { ...e, fields: e.fields.filter(x => x !== field) } : e)}
            onMeIdUploaded={onMeIdUploaded}
          />
        ))}
        <button
          type="button"
          onClick={() => setDrawer({ id: null, draft: { roles: [] } })}
          className="flex w-full cursor-pointer items-center justify-center gap-2 rounded-lg border border-dashed border-(--border-strong) px-4 py-3.5 typo-body font-bold text-(--accent) transition-colors hover:bg-(--item-hover-subtle)"
        >
          <PlusIcon className="size-4" />
          {t('kycPeople.addPerson')}
        </button>
      </div>

      {/* BR-07 · company contact:申报的授权签署人就是联系人时默认复用,否则另填 */}
      <Section title={t('kycPeople.cc.title')}>
        {ccAs(s) && <SwitchField form={form} name="ccSame" invert title={t('kycPeople.cc.same')} />}
        {!ccReuse(s) && (
          <FieldRow>
            <TextField form={form} name="ccFirst" label={t('kycPeople.cc.first')} placeholder={t('kycPeople.cc.firstPh')} required={reqKeys.includes('ccFirst')} />
            <TextField form={form} name="ccLast" label={t('kycPeople.cc.last')} placeholder={t('kycPeople.cc.lastPh')} required={reqKeys.includes('ccLast')} />
            <TextField form={form} name="ccEmail" type="email" inputMode="email" label={t('kycPeople.cc.email')} placeholder={t('kycPeople.cc.emailPh')} required={reqKeys.includes('ccEmail')} />
            <TextField form={form} name="ccPhone" type="tel" inputMode="tel" label={t('kycPeople.cc.phone')} placeholder={t('kycPeople.cc.phonePh')} required={reqKeys.includes('ccPhone')} />
          </FieldRow>
        )}
      </Section>

      <PersonDialog id={drawer?.id ?? null} initial={drawer?.draft ?? null} onClose={() => setDrawer(null)} />

      <LossDialog
        open={!!pending}
        onOpenChange={o => !o && setPending(null)}
        title={pending ? t(`kyc.loss.title.${pending}`) : ''}
        intro={t('kyc.loss.intro')}
        items={pending ? resetLoss(s, pending) : []}
        hint={t('kyc.loss.hint')}
        confirmLabel={t('kyc.loss.confirm')}
        cancelLabel={t('kyc.loss.cancel')}
        onConfirm={() => {
          if (!pending)
            return;
          update(d => applyReset(d, pending));
          setPending(null);
          resync();
        }}
      />
    </FlowPage>
  );
}

/** 所有权声明的一行勾选;改动要先过损失确认,所以不直接绑表单 */
function DeclRow({ checked, onToggle, children }: { checked: boolean; onToggle: () => void; children: ReactNode }) {
  return (
    <label className="flex cursor-pointer items-start gap-3 rounded-md border border-(--border) px-3 py-2.5">
      <Checkbox className="mt-0.5" checked={checked} onCheckedChange={onToggle} />
      <span className="typo-body text-(--text)">{children}</span>
    </label>
  );
}

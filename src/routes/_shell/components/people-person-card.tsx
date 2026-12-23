import type { StepForm } from '../hooks/use-step-form';
import type { Need, Person, PersonField, Role } from '@/lib/kyc';
import { AlertTriangleIcon, CheckIcon, ClockIcon, ShieldCheckIcon, Trash2Icon, XIcon } from 'lucide-react';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { toast } from 'sonner';
import { AppBadge, ConfirmDialog, ContentCard, DateInput, FormField, Select, UserAvatar } from '@/components/common';
import { Alert, AlertDescription, Button, Input, InputGroup, InputGroupAddon, InputGroupInput } from '@/components/ui';
import { ageOf, byLink, dirIdOpt, needAuthLetter, needContact, needDob, needNat, needRes, needs, needTitle, OFAC_UBO, parseD, personStatus, pKey, pMissing, removePerson, required, RES_COUNTRIES, roleOpts, syncTitle, uecFormOnCard } from '@/lib/kyc';
import { useCountryName } from '@/lib/use-country-name';
import { cn } from '@/lib/utils';
import { useKyc, useKycStore } from '@/store';
import { useGo } from '../utils/nav';
import { firstName } from '../utils/people';
import { FieldRow, UploadField } from './fields';

/** 模拟对方在自己的链接上完成核验要多久(ms),照 demo */
const INVITE_MS = 3500;

const toStr = (d: Date | null) => d ? `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}` : '';

interface PersonCardProps {
  person: Person;
  form: StepForm;
  /** 存盘拦截标红的联系方式字段(`email` / `phone`) */
  contactErr: string[];
  onContactFix: (field: 'email' | 'phone') => void;
  /** 本人证件传完(读出姓名 / 生日 / 国籍) */
  onMeIdUploaded: () => void;
}

/**
 * 名单里的一张人员卡。12-03 决定:姓名、角色、国籍这些**直接在卡片上改**,不弹抽屉、不先填表单。
 * 顺序照 PRD 4.3:角色 → 这个人要交的材料 → 字段 → 联系方式(只有授权签署人有)。
 */
export function PersonCard({ person: p, form, contactErr, onContactFix, onMeIdUploaded }: PersonCardProps) {
  const { t } = useTranslation();
  const s = useKyc();
  const update = useKycStore(st => st.update);
  const [askDel, setAskDel] = useState(false);
  const go = useGo();
  const countryName = useCountryName();
  const req = required(s, 'people');
  const st = personStatus(s, p);
  const n = needs(s, p);
  const miss = pMissing(s, p);
  const name = p.name === 'You' ? t('kycPeople.you') : p.name;
  const docs = n.filter(x => x !== 'Liveness');
  const needLabel = (x: Need) => t(`kycPeople.need.${x}`);
  const roleLabel = (r: Role) => r === 'ubo' ? t('kycPeople.role.uboOwn', { own: p.own || '' }) : t(`kycPeople.role.${r}`);
  const preLabel = p.pre === 'your ID' ? t('kycPeople.pre.yourId') : p.pre === 'annual report' ? t('kycPeople.pre.annualReport') : t('kycPeople.pre.other', { src: p.pre });
  // 本人的地址证明另有自己的 key(和个人线共用)
  const docKey = (x: Need) => p.me && x === 'Address' ? 'mePoa' : pKey(p, x);
  const countryOptions = RES_COUNTRIES.map(([v, label]) => ({ value: v, label: countryName(v) === v ? label : countryName(v) }));
  const idOpt = dirIdOpt(s, p);
  // 证件有效期:交了(或要交)身份证明的关联人才有这一格;本人的记在 f.idExpiry
  const showIdExp = (n.includes('ID') || idOpt) && !byLink(p) && !p.me;
  const dobDate = parseD(p.dob);
  const under18 = !!dobDate && ageOf(dobDate) < 18;
  const missLabel = (x: PersonField) => t(`kycPeople.missing.${x}`);

  /** 卡片上的字段直接写回这个人 */
  const set = (patch: Partial<Person>) => update((d) => {
    const q = d.people.find(x => x.id === p.id);
    if (q)
      Object.assign(q, patch);
  });

  /** 职位:客户自己改过就不再按角色覆盖;清空则恢复回填(12-16 决定) */
  const setTitle = (v: string) => update((d) => {
    const q = d.people.find(x => x.id === p.id);
    if (!q)
      return;
    q.title = v;
    q.titleAuto = false;
    syncTitle(q);
  });

  const setContact = (field: 'email' | 'phone', v: string) => {
    set({ [field]: v } as Partial<Person>);
    onContactFix(field);
  };

  /** A1.5 #4:UBO / UEC 国籍命中禁止客户名单 → 整份申请不受理(12-16 起上市同样适用) */
  const setNat = (v: string) => {
    set({ nat: v });
    if (p.roles.some(r => r === 'ubo' || r === 'uec') && OFAC_UBO.includes(v)) {
      update((d) => {
        d.rej = { msg: 'ownership', back: 'task/people' };
      });
      go('reject');
    }
  };

  const toggleRole = (r: Role) => {
    if (p.me && r === 'signatory') {
      toast.info(t('kycPeople.toast.youSignatory'));

      return;
    }
    // 12-18（D-50）：每个人至少保留一个角色,取消不到零
    if (p.roles.includes(r) && p.roles.length === 1) {
      toast.info(t('kycPeople.toast.oneRole'));

      return;
    }
    // 角色一变,「职位」按角色回填(客户改过的不覆盖,12-16 决定)
    update((d) => {
      const q = d.people.find(x => x.id === p.id);
      if (!q)
        return;
      q.roles = q.roles.includes(r) ? q.roles.filter(x => x !== r) : [...q.roles, r];
      syncTitle(q);
    });
  };

  /** 不是填表人的授权签署人:材料与活体都在他自己的那条链接上做,这里只发起、只读状态 */
  const sendInvite = () => {
    if (!(p.email && p.phone)) {
      toast.error(t('kycPeople.toast.addContactFirst', { name: firstName(p.name) }));

      return;
    }
    update((d) => {
      const q = d.people.find(x => x.id === p.id);
      if (q)
        q.inv = 'sent';
    });
    toast.success(t('kycPeople.toast.linkSentTo', { email: p.email }));
    setTimeout(() => {
      const q = useKycStore.getState().s.people.find(x => x.id === p.id);
      if (!q || q.inv !== 'sent')
        return;
      useKycStore.getState().update((d) => {
        const r = d.people.find(x => x.id === p.id);
        if (r)
          r.inv = 'done';
      });
      toast.success(t('kycPeople.toast.linkCompleted', { name: firstName(q.name) }));
    }, INVITE_MS);
  };

  /** 本人活体:做完由身份核验那边按 ret / ret2 回到这里 */
  const startLiveness = () => {
    if (!s.f.pid_me) {
      toast.info(t('kycPeople.toast.uploadIdFirst'));

      return;
    }
    update((d) => {
      d.f.idType = d.f.idType || 'passport';
      d.ret2 = d.ret;
      d.ret = 'task/people';
    });
    go('task/identity/face');
  };

  const docList = docs.map(needLabel);
  const docsSentence = docList.length > 1 ? t('kycPeople.and', { a: docList.slice(0, -1).join(', '), b: docList.at(-1) }) : (docList[0] ?? '');

  return (
    <ContentCard className="group flex flex-col gap-4 p-4">
      <div className="flex items-center gap-3">
        <UserAvatar name={name} size="lg" />
        <div className="flex min-w-0 flex-1 flex-col">
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="typo-body-lg font-bold text-(--text)">{p.me && p.name !== 'You' ? t('kycPeople.youSuffix', { name }) : name}</span>
            {st === 'verified' && <AppBadge tone="success" size="sm" icon={<ShieldCheckIcon />}>{t('kycPeople.verified')}</AppBadge>}
            {p.pre && <AppBadge tone="success" size="sm" icon={<CheckIcon />}>{preLabel}</AppBadge>}
          </div>
          <span className="typo-caption text-(--muted)">{p.roles.map(roleLabel).join(' · ')}</span>
        </div>
        {/* 12-23:除本人外每个人都能删 —— 鼠标悬浮在卡片上时右上角出现 ×(窄屏 / 触屏常显),点了先二次确认 */}
        {!p.me && (
          <Button
            variant="ghost"
            size="icon"
            className="self-start text-(--muted) opacity-0 transition-opacity group-hover:opacity-100 focus-visible:opacity-100 hover:text-(--danger) @max-3xl:opacity-100"
            aria-label={t('kycPeople.remove')}
            title={t('kycPeople.remove')}
            onClick={() => setAskDel(true)}
          >
            <XIcon />
          </Button>
        )}
      </div>

      <ConfirmDialog
        open={askDel}
        onOpenChange={setAskDel}
        icon={<Trash2Icon />}
        tone="danger"
        title={t('kycPeople.delAsk.title', { name: p.name || t('kycPeople.delAsk.newPerson') })}
        description={t('kycPeople.delAsk.body')}
        confirmLabel={t('kycPeople.remove')}
        confirmVariant="destructive"
        cancelLabel={t('kycPeople.delAsk.cancel')}
        onConfirm={() => {
          setAskDel(false);
          update(d => removePerson(d, p.id));
          toast.success(t('kycPeople.toast.removed', { name: firstName(p.name) }));
        }}
      />

      {miss.length > 0 && (
        <Alert variant="warning">
          <AlertTriangleIcon />
          <AlertDescription className="block text-(--text)">
            {t('kycPeople.stillNeeded', { list: miss.map(missLabel).join(t('kycPeople.listSep')) })}
          </AlertDescription>
        </Alert>
      )}

      <FormField label={t('kycPeople.sheet.role')} required>
        <div className="flex flex-wrap gap-2">
          {roleOpts(s, p).map((r) => {
            const on = p.roles.includes(r);

            return (
              <button
                key={r}
                type="button"
                aria-pressed={on}
                onClick={() => toggleRole(r)}
                className={cn(
                  'inline-flex cursor-pointer items-center gap-1.5 rounded-full border px-3 py-1.5 typo-body transition-colors',
                  on ? 'border-(--accent) bg-(--accent-subtle) text-(--accent)' : 'border-(--border) text-(--text) hover:bg-(--item-hover)',
                )}
              >
                {on && <CheckIcon className="size-3.5" />}
                {t(`kycPeople.role.${r}`)}
              </button>
            );
          })}
        </div>
      </FormField>

      {/* 材料排在字段之上:先交文件,字段多半能从文件里读出来(PRD 4.3) */}
      {!byLink(p) && docs.map(x => (
        <UploadField
          key={x}
          form={form}
          name={docKey(x)}
          label={needLabel(x)}
          hint={x === 'ID' ? t('kycPeople.idHint') : t('kycPeople.poaHint')}
          required={req.includes(docKey(x))}
          onDone={p.me && x === 'ID' ? onMeIdUploaded : undefined}
        />
      ))}

      {/* 非上市公司的董事证件只要一位,哪一位都可以 —— 其余董事这一格是选填 */}
      {idOpt && !byLink(p) && !p.me && (
        <UploadField form={form} name={pKey(p, 'ID')} label={needLabel('ID')} hint={t('kycPeople.dirIdOptHint')} required={false} />
      )}

      {byLink(p) && (
        <div className="flex flex-col gap-2 rounded-lg border border-(--border) p-3">
          <div className="flex items-center justify-between gap-2">
            <span className="typo-body font-bold text-(--text)">{t('kycPeople.theirVerification')}</span>
            {p.inv === 'done' && <AppBadge tone="success" size="sm" icon={<CheckIcon />}>{t('kycPeople.linkCompleted')}</AppBadge>}
            {p.inv === 'sent' && <AppBadge tone="warning" size="sm" icon={<ClockIcon />}>{t('kycPeople.linkSent')}</AppBadge>}
          </div>
          <p className="typo-caption text-(--muted)">
            {p.inv === 'done'
              ? t('kycPeople.linkDone', { needs: n.map(needLabel).join(' · ') })
              : t('kycPeople.linkIntro', { name: firstName(p.name), docs: docsSentence.toLowerCase() })}
          </p>
          {p.inv !== 'done' && (
            <Button variant="outline" className="self-start" onClick={sendInvite}>
              {p.inv === 'sent' ? t('kycPeople.resendLink') : t('kycPeople.sendLink')}
            </Button>
          )}
        </div>
      )}

      {needAuthLetter(p) && (
        <UploadField form={form} name={`auth_${p.id}`} label={t('kycPeople.authLetter')} hint={t('kycPeople.authLetterHint')} required={req.includes(`auth_${p.id}`)} />
      )}

      {/* 12-17:上市申报 UEC 没有公司文件模块,UEC 声明表收在 UEC 本人的卡片上 */}
      {uecFormOnCard(s, p) && (
        <UploadField form={form} name="doc_uec" label={t('kyc.slot.uec.name')} hint={t('kycPeople.uecFormHint')} required={req.includes('doc_uec')} />
      )}

      {/* 字段:直接在卡片上改,值从证件 / 年报 / 名册读到的照样显示,可以改 */}
      <FieldRow>
        {/* 填表人本人的姓名在「本人核验」那一步从证件读出并确认,不在这里重复一格 */}
        {!p.me && (
          <FormField label={t('kycPeople.sheet.name')} required htmlFor={`p-${p.id}-name`}>
            <Input id={`p-${p.id}-name`} value={p.name} placeholder={t('kycPeople.sheet.namePh')} onChange={e => set({ name: e.target.value })} />
          </FormField>
        )}
        {needDob(s, p) && (
          <FormField label={t('kycPeople.sheet.dob')} required error={under18 ? t('kycPeople.toast.underage') : undefined}>
            <DateInput value={dobDate} onChange={d => set({ dob: toStr(d) })} max={new Date()} />
          </FormField>
        )}
        {needTitle(p) && (
          <FormField label={t('kycPeople.sheet.title')} required htmlFor={`p-${p.id}-title`}>
            <Input id={`p-${p.id}-title`} value={p.title ?? ''} placeholder={t('kycPeople.sheet.titlePh')} onChange={e => setTitle(e.target.value)} />
          </FormField>
        )}
        {showIdExp && (
          <FormField label={t('kycPeople.sheet.idExp')} required={n.includes('ID')} hint={t('kycPeople.sheet.idExpHint')}>
            <DateInput value={parseD(p.idExp)} onChange={d => set({ idExp: toStr(d) })} />
          </FormField>
        )}
        {needNat(s, p) && (
          <FormField label={t('kycPeople.sheet.nat')} required htmlFor={`p-${p.id}-nat`}>
            {/* 刻意不过滤任何国家 —— A1.5 #4 判的就是这个值 */}
            <Select id={`p-${p.id}-nat`} options={countryOptions} value={p.nat ?? ''} placeholder={t('kycPeople.sheet.natPh')} onChange={setNat} searchable />
          </FormField>
        )}
        {needRes(s, p) && (
          <FormField label={t('kycPeople.sheet.res')} required htmlFor={`p-${p.id}-res`}>
            <Select id={`p-${p.id}-res`} options={countryOptions} value={p.res ?? ''} placeholder={t('kycPeople.sheet.natPh')} onChange={v => set({ res: v })} searchable />
          </FormField>
        )}
        {p.roles.includes('ubo') && (
          <FormField label={t('kycPeople.sheet.own')} required htmlFor={`p-${p.id}-own`}>
            <InputGroup>
              <InputGroupInput id={`p-${p.id}-own`} inputMode="numeric" value={p.own ?? ''} placeholder={t('kycPeople.sheet.ownPh')} onChange={e => set({ own: e.target.value })} />
              <InputGroupAddon align="inline-end">%</InputGroupAddon>
            </InputGroup>
          </FormField>
        )}
      </FieldRow>

      {needContact(s, p) && (
        <div className="flex flex-col gap-3">
          <span className="typo-body font-bold text-(--text)">{t('kycPeople.contactDetails')}</span>
          <FieldRow>
            {(['email', 'phone'] as const).map(fld => (
              <FormField key={fld} label={t(`kycPeople.${fld}`)} required htmlFor={`p-${p.id}-${fld}`} error={contactErr.includes(fld) ? t('kyc.common.required') : undefined}>
                <Input
                  id={`p-${p.id}-${fld}`}
                  type={fld === 'email' ? 'email' : 'tel'}
                  inputMode={fld === 'email' ? 'email' : 'tel'}
                  value={p[fld] ?? ''}
                  placeholder={t(`kycPeople.${fld}Ph`)}
                  aria-invalid={contactErr.includes(fld) || undefined}
                  onChange={e => setContact(fld, e.target.value)}
                />
              </FormField>
            ))}
          </FieldRow>
        </div>
      )}

      {/* 活体和上面的材料一样正常往下排,不另起一个框 */}
      {p.me && n.includes('Liveness') && (
        <div className="flex flex-col gap-2">
          <div className="flex items-center justify-between gap-2">
            <span className="typo-body font-bold text-(--text)">
              {t('kycPeople.liveness')}
              <span className="text-(--danger)">*</span>
            </span>
            {/* 活体三次没过:这里也要如实标 Failed,不能还挂着「已通过」 */}
            {s.lv.failed
              ? <AppBadge tone="warning" size="sm" icon={<AlertTriangleIcon />}>{t('kycPeople.liveFailed')}</AppBadge>
              : s.done.identity && <AppBadge tone="success" size="sm" icon={<CheckIcon />}>{t('kycPeople.livePassed')}</AppBadge>}
          </div>
          {s.lv.failed
            ? <p className="typo-caption text-(--muted)">{t('kycPeople.liveFailedDesc')}</p>
            : !s.done.identity && (
                <Button variant="outline" className="self-start" onClick={startLiveness}>{t('kycPeople.liveStart')}</Button>
              )}
        </div>
      )}
    </ContentCard>
  );
}

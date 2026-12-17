import type { StepForm } from '../hooks/use-step-form';
import type { Need, Person, Role } from '@/lib/kyc';
import { AlertTriangleIcon, CheckIcon, ClockIcon, PencilIcon, ShieldCheckIcon, Trash2Icon } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { toast } from 'sonner';
import { AppBadge, ContentCard, FormField, UserAvatar } from '@/components/common';
import { Alert, AlertDescription, Button, Input } from '@/components/ui';
import { byLink, needAuthLetter, needContact, needs, personStatus, pKey, pMissing, required } from '@/lib/kyc';
import { useKyc, useKycStore } from '@/store';
import { useGo } from '../utils/nav';
import { firstName } from '../utils/people';
import { FieldRow, UploadField } from './fields';

/** 模拟对方在自己的链接上完成核验要多久(ms),照 demo */
const INVITE_MS = 3500;

interface PersonCardProps {
  person: Person;
  form: StepForm;
  onEdit: (id: string) => void;
  /** 存盘拦截标红的联系方式字段(`email` / `phone`) */
  contactErr: string[];
  onContactFix: (field: 'email' | 'phone') => void;
  /** 本人证件传完(读出姓名 / 生日 / 国籍) */
  onMeIdUploaded: () => void;
}

/** 名单里的一张人员卡:角色、核验状态、缺的资料、联系方式,以及他名下要传的材料 / 验证链接 / 本人活体 */
export function PersonCard({ person: p, form, onEdit, contactErr, onContactFix, onMeIdUploaded }: PersonCardProps) {
  const { t } = useTranslation();
  const s = useKyc();
  const update = useKycStore(st => st.update);
  const go = useGo();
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

  const setContact = (field: 'email' | 'phone', v: string) => {
    update((d) => {
      const q = d.people.find(x => x.id === p.id);
      if (q)
        q[field] = v;
    });
    onContactFix(field);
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
    <ContentCard className="flex flex-col gap-4 p-4">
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
        <Button variant="ghost" size="icon" aria-label={t('kycPeople.edit')} onClick={() => onEdit(p.id)}>
          <PencilIcon />
        </Button>
        {p.add && (
          <Button
            variant="ghost"
            size="icon"
            className="text-(--danger)"
            aria-label={t('kycPeople.remove')}
            onClick={() => {
              update((d) => {
                d.people = d.people.filter(x => x.id !== p.id);
              });
              toast.success(t('kycPeople.toast.removed', { name: firstName(p.name) }));
            }}
          >
            <Trash2Icon />
          </Button>
        )}
      </div>

      {miss.length > 0 && (
        <Alert variant="warning">
          <AlertTriangleIcon />
          <AlertDescription className="block text-(--text)">
            {t('kycPeople.stillNeeded', { list: miss.map(x => t(`kycPeople.missing.${x}`)).join(t('kycPeople.listSep')) })}
            <button type="button" className="cursor-pointer font-bold text-(--accent) hover:underline" onClick={() => onEdit(p.id)}>
              {t('kycPeople.addDetails')}
            </button>
          </AlertDescription>
        </Alert>
      )}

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

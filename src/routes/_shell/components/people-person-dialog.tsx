import type { Person, Role } from '@/lib/kyc';
import { CheckIcon } from 'lucide-react';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { toast } from 'sonner';
import { AppDialog, AppDialogBody, AppDialogContent, AppDialogFooter, AppDialogHeader, DateInput, FormField, Select } from '@/components/common';
import { Button, Input, InputGroup, InputGroupAddon, InputGroupInput } from '@/components/ui';
import { ageOf, dirNameOnly, isListed, needContact, needDob, needNat, OFAC_UBO, parseD, RES_COUNTRIES, roleOpts } from '@/lib/kyc';
import { useCountryName } from '@/lib/use-country-name';
import { cn } from '@/lib/utils';
import { useKyc, useKycStore } from '@/store';
import { useGo } from '../utils/nav';
import { firstName } from '../utils/people';

/** 弹窗在编辑的人员副本(demo 的 `S.np`);新增时只有空角色 */
export type PersonDraft = Partial<Person> & { roles: Role[] };

interface PersonDialogProps {
  /** 正在编辑的人员 id;新增为 null */
  id: string | null;
  /** 打开时的初始副本;null = 关闭 */
  initial: PersonDraft | null;
  onClose: () => void;
}

const toDate = (s: string | undefined) => parseD(s);
const toStr = (d: Date | null) => d ? `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}` : '';

/**
 * 添加 / 编辑一位关联人(demo 的 person 抽屉;这里只有姓名 / 生日 / 角色 / 国籍几项,用弹窗不用抽屉)。
 * 在副本上改,保存时整体写回 `s.people`;不属于页面的步骤表单。
 * 校验顺序照 demo 的 `saveP`:姓名 → 角色 → UBO 持股 ≥25% → 生日(未满 18 岁就地拦下)→ 国籍 → 非上市 UBO / UEC 国籍命中 OFAC 即整份不受理。
 */
export function PersonDialog({ id, initial, onClose }: PersonDialogProps) {
  return (
    <AppDialog open={!!initial} onOpenChange={o => !o && onClose()}>
      <AppDialogContent size="md">
        {/* 每次打开按 key 重挂,副本从 initial 重新开始 */}
        {initial && <PersonForm key={id ?? 'new'} id={id} initial={initial} onClose={onClose} />}
      </AppDialogContent>
    </AppDialog>
  );
}

function PersonForm({ id, initial, onClose }: { id: string | null; initial: PersonDraft; onClose: () => void }) {
  const { t } = useTranslation();
  const s = useKyc();
  const update = useKycStore(st => st.update);
  const go = useGo();
  const countryName = useCountryName();
  const [n, setN] = useState<PersonDraft>(initial);
  const [today] = useState(() => new Date());
  const set = (patch: Partial<PersonDraft>) => setN(prev => ({ ...prev, ...patch }));
  const roles = n.roles;
  const natOptions = RES_COUNTRIES.map(([v, name]) => ({ value: v, label: countryName(v) === v ? name : countryName(v) }));

  const toggleRole = (r: Role) => {
    if (n.me && r === 'signatory') {
      toast.info(t('kycPeople.toast.youSignatory'));

      return;
    }
    set({ roles: roles.includes(r) ? roles.filter(x => x !== r) : [...roles, r] });
  };

  const save = () => {
    if (!n.name || n.name === 'You')
      return toast.error(t('kycPeople.toast.nameRequired'));
    if (!roles.length)
      return toast.error(t('kycPeople.toast.roleRequired'));
    if (roles.includes('ubo') && !(+(n.own ?? '') >= 25))
      return toast.error(t('kycPeople.toast.uboOwn'));
    // A1.5 #2 Underage Persons:董事 / 签署人 / UBO / UEC / 法定代表人都须满 18 岁,就地拦下,不置为不受理。
    // 上市公司的董事只收名字,没有出生日期可查 —— 年龄这一行交提交后的限制判断按已收到的资料查
    if (needDob(s, n)) {
      const d = parseD(n.dob);
      if (!d)
        return toast.error(t('kycPeople.toast.dobRequired'));
      if (ageOf(d) < 18)
        return toast.error(t('kycPeople.toast.underage'));
    }
    if (needNat(s, n) && !n.nat)
      return toast.error(t('kycPeople.toast.natRequired'));
    // A1.5 #4:非上市企业的 UBO / UEC 国籍命中禁止客户名单(OFAC)→ 整份申请不受理
    if (!isListed(s) && roles.some(r => r === 'ubo' || r === 'uec') && OFAC_UBO.includes(n.nat ?? '')) {
      update((d) => {
        d.rej = { msg: 'ownership', back: 'task/people' };
      });
      onClose();
      go('reject');

      return;
    }
    update((d) => {
      if (id) {
        const p = d.people.find(x => x.id === id);
        if (p)
          Object.assign(p, n);
      }
      else {
        d.people.push({ email: '', phone: '', own: '', name: '', ...n, id: `p${Date.now()}`, add: true });
      }
    });
    onClose();
  };

  const remove = () => {
    if (!id || !n.add)
      return;
    update((d) => {
      d.people = d.people.filter(x => x.id !== id);
    });
    toast.success(t('kycPeople.toast.removed', { name: firstName(n.name) }));
    onClose();
  };

  return (
    <>
      <AppDialogHeader title={n.me ? t('kycPeople.sheet.yourRoles') : id ? t('kycPeople.sheet.edit') : t('kycPeople.sheet.add')} />
      <AppDialogBody>
        <div className="flex flex-col gap-5">
          <FormField label={t('kycPeople.sheet.name')} required htmlFor="np-name">
            <Input id="np-name" value={n.name === 'You' ? '' : (n.name ?? '')} placeholder={t('kycPeople.sheet.namePh')} onChange={e => set({ name: e.target.value })} />
          </FormField>
          {!needContact(s, n) && !n.me && (
            <FormField label={t('kycPeople.sheet.email')} htmlFor="np-email">
              <Input id="np-email" type="email" value={n.email ?? ''} placeholder={t('kycPeople.sheet.emailPh')} onChange={e => set({ email: e.target.value })} />
            </FormField>
          )}
          {needDob(s, n) && (
            <FormField label={t('kycPeople.sheet.dob')} required>
              <DateInput value={toDate(n.dob)} onChange={d => set({ dob: toStr(d) })} max={today} />
            </FormField>
          )}
          <FormField label={t('kycPeople.sheet.role')} required>
            <div className="flex flex-wrap gap-2">
              {roleOpts(s).map((r) => {
                const on = roles.includes(r);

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
          {needNat(s, n) && (
            <FormField label={t('kycPeople.sheet.nat')} required htmlFor="np-nat">
              {/* 刻意不过滤任何国家 —— A1.5 #4 判的就是这个值 */}
              <Select id="np-nat" options={natOptions} value={n.nat ?? ''} placeholder={t('kycPeople.sheet.natPh')} onChange={v => set({ nat: v })} searchable />
            </FormField>
          )}
          {dirNameOnly(s, n) && <p className="typo-caption text-(--muted)">{t('kycPeople.sheet.dirNameOnly')}</p>}
          {roles.includes('ubo') && (
            <FormField label={t('kycPeople.sheet.own')} required htmlFor="np-own">
              <InputGroup>
                <InputGroupInput id="np-own" inputMode="numeric" value={n.own ?? ''} placeholder={t('kycPeople.sheet.ownPh')} onChange={e => set({ own: e.target.value })} />
                <InputGroupAddon align="inline-end">%</InputGroupAddon>
              </InputGroup>
            </FormField>
          )}
        </div>
      </AppDialogBody>
      {/* 能删的人:删除靠左、保存靠右;否则主按钮靠右 */}
      <AppDialogFooter variant={id && n.add ? 'split' : 'end'}>
        {id && n.add && <Button variant="ghost" className="text-(--danger-text)" onClick={remove}>{t('kycPeople.sheet.remove')}</Button>}
        <Button onClick={save}>{id ? t('kycPeople.sheet.save') : t('kycPeople.sheet.addBtn')}</Button>
      </AppDialogFooter>
    </>
  );
}

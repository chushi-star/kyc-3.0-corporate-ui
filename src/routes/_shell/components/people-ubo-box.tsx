import { ShieldCheckIcon } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { AppBadge } from '@/components/common';
import { hkOnly, pDocs, personStatus, slots, slotType, useKycText } from '@/lib/kyc';
import { useKyc } from '@/store';
import { useGo } from '../utils/nav';

/**
 * 公司文件页「所有权(UBO)」那一格传齐后,下面挂的 UBO / UEC 小结(demo 的 `uboBox()`):
 * 从所有权文件识别出的人、各自的核验状态,外加去人员页管理的入口。由 docs 页引用。
 */
export function UboBox() {
  const { t } = useTranslation();
  const tx = useKycText();
  const s = useKyc();
  const go = useGo();
  const uec = !!s.f.noUbo;
  const ps = s.people.filter(p => p.roles.includes(uec ? 'uec' : 'ubo'));
  const own = slots(s).find(x => x.id === 'own');
  const ownType = own ? slotType(s, own) : null;

  return (
    <div className="flex flex-col gap-2 rounded-lg bg-(--neutral-bg) p-3">
      <span className="typo-caption text-(--muted)">
        {uec ? t('kycPeople.ubo.noUbo') : t('kycPeople.ubo.fromDoc', { doc: tx(ownType) })}
      </span>
      {ps.length
        ? ps.map((p) => {
            const ok = personStatus(s, p) === 'verified';
            // 已核验的列出交了哪些文件(活体不算文件;本人活体在 pDocs 里记的是 'passed')
            const provided = pDocs(s, p).filter(x => x[0] !== 'Liveness').map(x => x[1] === 'byLink' ? t('kycPeople.ubo.byLink') : x[1]).filter(Boolean).join(' · ');

            return (
              <div key={p.id} className="flex items-center justify-between gap-2 py-1">
                <div className="flex min-w-0 flex-col">
                  <span className="typo-body font-bold text-(--text)">
                    {!uec && p.own ? t('kycPeople.ubo.ownSuffix', { name: p.name, own: p.own }) : p.name}
                  </span>
                  <span className="truncate typo-caption text-(--muted)">
                    {ok ? provided : hkOnly(s) ? t('kycPeople.ubo.needsId') : t('kycPeople.ubo.needsIdPoa')}
                  </span>
                </div>
                {ok
                  ? <AppBadge tone="success" size="sm" icon={<ShieldCheckIcon />}>{t('kycPeople.verified')}</AppBadge>
                  : <AppBadge size="sm">{t('kycPeople.needed')}</AppBadge>}
              </div>
            );
          })
        : (
            <span className="typo-caption text-(--muted)">
              {t(uec ? 'kycPeople.ubo.addEachUec' : 'kycPeople.ubo.addEachUbo', { need: hkOnly(s) ? t('kycPeople.ubo.needId') : t('kycPeople.ubo.needIdPoa') })}
            </span>
          )}
      <button type="button" className="cursor-pointer self-start typo-body font-bold text-(--accent) hover:underline" onClick={() => go('task/people')}>
        {uec ? t('kycPeople.ubo.manageUec') : t('kycPeople.ubo.manageUbo')}
      </button>
    </div>
  );
}

import { getLocale, getTranslations } from 'next-intl/server';
import { revokeBotAction } from './actions';
import { CreateBotForm } from '@/components/admin/create-bot-form';
import { Alert } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import { formatWhen } from '@/lib/dates';
import { getStore } from '@/lib/store';

export const dynamic = 'force-dynamic';

export default async function BotsPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const sp = await searchParams;
  const t = await getTranslations('admin');
  const locale = await getLocale();
  const keys = await getStore().listBotKeys();
  return (
    <div className="space-y-6">
      <header>
        <h1 className="text-2xl font-bold">{t('botTitle')}</h1>
        <p className="mt-2 text-[15px] text-teks-redup">{t('botBody')}</p>
      </header>
      {sp.status === 'revoked' && <Alert tone="success">{t('revoked')}</Alert>}
      <CreateBotForm locale={locale} />
      {keys.length === 0 ? <p className="text-teks-redup">{t('noBots')}</p> : (
        <ul className="space-y-3">
          {keys.map((item) => (
            <li key={item.id} className="rounded-2xl border border-garis bg-kertas p-4">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <p className="font-bold">{item.name}</p>
                  <p className="text-[13px] text-teks-redup tabular">{item.prefix}…</p>
                </div>
                <Badge tone={item.revokedAt ? 'neutral' : 'success'}>{item.revokedAt ? t('revoked') : t('active')}</Badge>
              </div>
              <p className="mt-2 text-[13px] text-teks-redup">{item.scopes.join(', ')}</p>
              <p className="text-[13px] text-teks-redup">{item.lastUsedAt ? t('lastUsed', { when: formatWhen(item.lastUsedAt, locale) }) : t('neverUsed')}</p>
              {!item.revokedAt && (
                <form action={revokeBotAction} className="mt-2">
                  <input type="hidden" name="id" value={item.id} />
                  <input type="hidden" name="locale" value={locale} />
                  <button type="submit" className="inline-flex min-h-11 items-center font-bold text-bahaya">{t('revoke')}</button>
                </form>
              )}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

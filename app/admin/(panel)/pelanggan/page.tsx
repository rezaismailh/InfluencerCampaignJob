import { getLocale, getTranslations } from 'next-intl/server';
import { Badge } from '@/components/ui/badge';
import { getStore } from '@/lib/store';
import { tierRange } from '@/lib/tiers';

export const dynamic = 'force-dynamic';

export default async function SubscribersPage() {
  const t = await getTranslations('admin');
  const tTier = await getTranslations('tier');
  const locale = await getLocale();
  const people = await getStore().listSubscribers();
  return (
    <div>
      <h1 className="mb-4 text-2xl font-bold">{t('subscribers')}</h1>
      {people.length === 0 ? <p className="text-teks-redup">{t('emptySubscribers')}</p> : (
        <ul className="space-y-3">
          {people.map((person) => {
            const state = person.unsubscribedAt ? 'unsubscribed' : person.confirmedAt ? 'confirmed' : 'pending';
            return (
              <li key={person.id} className="rounded-2xl border border-garis bg-kertas p-4 text-[15px]">
                <div className="flex items-start justify-between gap-3">
                  <p className="font-bold break-all">{person.email}</p>
                  <Badge tone={state === 'confirmed' ? 'success' : state === 'unsubscribed' ? 'neutral' : 'warning'}>{t(state)}</Badge>
                </div>
                <p className="mt-1 text-teks-redup">{person.country}{person.region ? ` · ${person.region}` : ''} · {tTier(person.tier, { range: tierRange(person.tier, locale) })}</p>
                <p>{person.platforms.map((item) => `${item.platform} @${item.username}`).join(', ')}</p>
                <p className="text-teks-redup">{person.niches.join(', ')}</p>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}

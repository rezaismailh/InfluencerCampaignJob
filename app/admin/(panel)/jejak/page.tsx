import { getLocale, getTranslations } from 'next-intl/server';
import { formatWhen } from '@/lib/dates';
import { getStore } from '@/lib/store';

export const dynamic = 'force-dynamic';

export default async function AuditPage() {
  const t = await getTranslations('admin');
  const locale = await getLocale();
  const events = await getStore().listAudit(100);
  return (
    <div>
      <h1 className="mb-4 text-2xl font-bold">{t('auditTitle')}</h1>
      {events.length === 0 ? <p className="text-teks-redup">{t('noAudit')}</p> : (
        <ul className="space-y-3">
          {events.map((event) => (
            <li key={event.id} className="rounded-2xl border border-garis bg-kertas p-4 text-[15px]">
              <p className="font-bold">{event.action}{event.target ? ` · ${event.target}` : ''}</p>
              <p className="text-[13px] text-teks-redup">{event.botName} · {formatWhen(event.createdAt, locale)} · {event.ok ? 'ok' : 'error'}</p>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

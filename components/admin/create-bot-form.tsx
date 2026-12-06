'use client';

import { useActionState } from 'react';
import { useTranslations } from 'next-intl';
import { createBotAction, type BotCreateState } from '@/app/admin/(panel)/bot/actions';
import { Alert } from '@/components/ui/alert';
import { Field, Input } from '@/components/ui/field';

const initial: BotCreateState = {};

export function CreateBotForm({ locale }: { locale: string }) {
  const t = useTranslations('admin');
  const tErr = useTranslations('errors');
  const [state, action, pending] = useActionState(createBotAction, initial);
  return (
    <form action={action} className="space-y-4" data-testid="create-bot">
      <input type="hidden" name="locale" value={locale} />
      {state.error && <Alert tone="danger">{tErr.has(state.error as 'generic') ? tErr(state.error as 'generic') : tErr('generic')}</Alert>}
      {state.secret && (
        <Alert tone="success">
          <p className="font-bold">{t('botSecret')}</p>
          <p className="mt-2 break-all font-bold tabular" data-testid="bot-secret">{state.secret}</p>
        </Alert>
      )}
      <Field htmlFor="bot-name" label={t('botName')}>
        <Input id="bot-name" name="name" required minLength={2} maxLength={80} />
      </Field>
      <fieldset className="space-y-1">
        <legend className="font-bold">{t('botScopes')}</legend>
        <input type="hidden" name="scopes" value="read" />
        <label className="flex min-h-11 items-center gap-3">
          <input type="checkbox" defaultChecked disabled className="size-5 accent-nila-800" />
          {t('scopeRead')}
        </label>
        <label className="flex min-h-11 items-center gap-3">
          <input type="checkbox" name="scopes" value="write" className="size-5 accent-nila-800" />
          {t('scopeWrite')}
        </label>
        <label className="flex min-h-11 items-center gap-3">
          <input type="checkbox" name="scopes" value="notify" className="size-5 accent-nila-800" />
          {t('scopeNotify')}
        </label>
      </fieldset>
      <button type="submit" disabled={pending} className="inline-flex min-h-11 items-center rounded-[14px] bg-nila-800 px-5 font-bold text-gading">{t('createBot')}</button>
    </form>
  );
}

import { createTranslator } from 'next-intl';
import { pickLocale } from '@/lib/copy';
import { formatDay } from '@/lib/dates';
import type { Locale } from '@/i18n/config';
import en from '@/messages/en.json';
import id from '@/messages/id.json';
import type { Job, Subscriber } from '@/lib/types';
import { emailDocument, type EmailMessage } from './template';

function t(locale: string) {
  return createTranslator({ locale: locale === 'en' ? 'en' : 'id', messages: locale === 'en' ? en : id });
}

function unsub(tr: ReturnType<typeof t>, href: string) {
  return { href, label: tr('email.unsubscribeLabel'), note: tr('email.unsubscribeNote') };
}

export function confirmEmail(subscriber: Subscriber, confirmUrl: string, unsubscribeUrl: string): EmailMessage {
  const tr = t(subscriber.locale);
  const doc = emailDocument({
    paragraphs: [tr('email.confirmBody')],
    cta: { href: confirmUrl, label: tr('email.confirmCta') },
    unsubscribe: unsub(tr, unsubscribeUrl),
  });
  return { to: subscriber.email, subject: tr('email.confirmSubject'), ...doc, unsubscribeUrl };
}

export function editCodeEmail(subscriber: Subscriber, code: string, editUrl: string, unsubscribeUrl: string): EmailMessage {
  const tr = t(subscriber.locale);
  const doc = emailDocument({
    paragraphs: [tr('email.editBody')],
    code,
    cta: { href: editUrl, label: tr('email.editCta') },
    unsubscribe: unsub(tr, unsubscribeUrl),
  });
  return { to: subscriber.email, subject: tr('email.editSubject'), ...doc, unsubscribeUrl };
}

export function adminCodeEmail(to: string, code: string, locale: Locale, loginUrl: string): EmailMessage {
  const tr = t(locale);
  const doc = emailDocument({
    paragraphs: [tr('email.adminBody')],
    code,
    cta: { href: loginUrl, label: tr('email.adminCta') },
    unsubscribe: { href: loginUrl, label: tr('email.adminIgnore'), note: tr('email.adminIgnoreNote') },
  });
  return { to, subject: tr('email.adminSubject'), ...doc };
}

export function jobAlertEmail(subscriber: Subscriber, job: Job, jobUrl: string, unsubscribeUrl: string): EmailMessage {
  const tr = t(subscriber.locale);
  const locale = subscriber.locale;
  const lines = [
    tr('email.jobBody', { brand: job.brand, title: pickLocale(job.title, locale) }),
  ];
  const compensation = pickLocale(job.compensation, locale);
  if (compensation) lines.push(tr('email.jobCompensation', { compensation }));
  if (job.deadline) lines.push(tr('email.jobDeadline', { deadline: formatDay(job.deadline, locale) }));
  const doc = emailDocument({
    paragraphs: lines,
    cta: { href: jobUrl, label: tr('email.jobCta') },
    unsubscribe: unsub(tr, unsubscribeUrl),
  });
  return { to: subscriber.email, subject: tr('email.jobSubject', { brand: job.brand }), ...doc, unsubscribeUrl };
}

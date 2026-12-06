import { describe, expect, it } from 'vitest';
import { confirmEmail, jobAlertEmail } from '@/lib/email/compose';
import type { Job, Subscriber } from '@/lib/types';
import { emptyCriteria } from '@/lib/types';

const subscriber: Subscriber = {
  id: 'sub',
  email: 'rani@example.com',
  country: 'ID',
  region: '',
  niches: ['beauty'],
  platforms: [{ platform: 'instagram', username: 'rani' }],
  tier: 'nano',
  gender: 'female',
  locale: 'id',
  consentAt: '2026-01-01',
  confirmedAt: '2026-01-02',
  unsubscribedAt: null,
};

const job: Job = {
  id: 'job',
  slug: 'ulasan-skincare',
  status: 'published',
  title: { id: 'Ulasan', en: 'Review' },
  description: { id: '', en: '' },
  brand: 'Nila',
  deadline: '2026-12-31',
  compensation: { id: 'Rp 500.000', en: 'Rp 500,000' },
  form: [],
  criteria: emptyCriteria(),
  sheetId: null,
  sheetUrl: null,
  publishedAt: null,
  createdAt: '',
  updatedAt: '',
};

describe('emails', () => {
  it('includes an unsubscribe link in Indonesian and English', () => {
    const idMail = confirmEmail(subscriber, 'http://tali.test/confirm', 'http://tali.test/stop');
    const enMail = confirmEmail({ ...subscriber, locale: 'en' }, 'http://tali.test/confirm', 'http://tali.test/stop');
    expect(idMail.html).toContain('http://tali.test/stop');
    expect(idMail.text).toContain('http://tali.test/stop');
    expect(idMail.subject).not.toBe(enMail.subject);
    expect(idMail.html).not.toContain('<script');
  });

  it('escapes job text and keeps the unsubscribe link on a job alert', () => {
    const mail = jobAlertEmail(subscriber, { ...job, brand: 'A & B <lab>' }, 'http://tali.test/job/x', 'http://tali.test/stop');
    expect(mail.html).toContain('A &amp; B &lt;lab&gt;');
    expect(mail.html).toContain('http://tali.test/stop');
    expect(mail.text).toContain('Ulasan');
  });
});

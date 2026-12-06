import type { Tier } from './tiers';

export type Locale = 'id' | 'en';
export type Localized = { id: string; en: string };

export const PLATFORMS = ['instagram', 'tiktok', 'youtube'] as const;
export type Platform = (typeof PLATFORMS)[number];

export const GENDERS = ['female', 'male', 'nonbinary', 'undisclosed'] as const;
export type Gender = (typeof GENDERS)[number];

export const FIELD_TYPES = [
  'short_text',
  'long_text',
  'single_choice',
  'multiple_choice',
  'dropdown',
  'number',
  'url',
  'email',
  'phone',
  'file',
] as const;
export type FieldType = (typeof FIELD_TYPES)[number];

export const CHOICE_TYPES: readonly FieldType[] = ['single_choice', 'multiple_choice', 'dropdown'];

export type FieldOption = { value: string; label: Localized };

export type FormField = {
  id: string;
  type: FieldType;
  label: Localized;
  help: Localized;
  required: boolean;
  options: FieldOption[];
};

export type JobCriteria = {
  niches: string[];
  platforms: Platform[];
  tiers: Tier[];
  genders: Gender[];
  countries: string[];
};

export type JobStatus = 'draft' | 'published' | 'closed';

export type Job = {
  id: string;
  slug: string;
  status: JobStatus;
  title: Localized;
  description: Localized;
  brand: string;
  deadline: string | null;
  compensation: Localized;
  form: FormField[];
  criteria: JobCriteria;
  sheetId: string | null;
  sheetUrl: string | null;
  publishedAt: string | null;
  createdAt: string;
  updatedAt: string;
};

/** What a visitor can see. No sheet id, no targeting list. */
export type PublicJob = {
  id: string;
  slug: string;
  title: Localized;
  description: Localized;
  brand: string;
  deadline: string | null;
  compensation: Localized;
  form: FormField[];
  accepting: boolean;
};

export type FileLink = { fieldId: string; url: string; name: string };

export type SheetStatus = 'pending' | 'written' | 'failed';

export type ResponseRow = {
  id: string;
  jobId: string;
  answers: Record<string, string | string[]>;
  fileLinks: FileLink[];
  locale: string;
  sheetStatus: SheetStatus;
  sheetError: string | null;
  sheetAttempts: number;
  createdAt: string;
};

export type PlatformAccount = { platform: Platform; username: string };

export type Subscriber = {
  id: string;
  email: string;
  country: string;
  region: string;
  niches: string[];
  platforms: PlatformAccount[];
  tier: Tier;
  gender: Gender;
  locale: Locale;
  consentAt: string;
  confirmedAt: string | null;
  unsubscribedAt: string | null;
};

export type NotifyStatus = 'pending' | 'sending' | 'sent' | 'failed' | 'skipped';

export type NotificationRow = {
  id: string;
  jobId: string;
  subscriberId: string;
  channel: 'email' | 'whatsapp';
  status: NotifyStatus;
  attempts: number;
  lastError: string | null;
  createdAt: string;
  sentAt: string | null;
  claimedAt: string | null;
};

export function isPlatform(value: string): value is Platform {
  return (PLATFORMS as readonly string[]).includes(value);
}

export function isGender(value: string): value is Gender {
  return (GENDERS as readonly string[]).includes(value);
}

export function isFieldType(value: string): value is FieldType {
  return (FIELD_TYPES as readonly string[]).includes(value);
}

export function emptyCriteria(): JobCriteria {
  return { niches: [], platforms: [], tiers: [], genders: [], countries: [] };
}

/** Every dimension empty means "match every confirmed subscriber". */
export function criteriaIsOpen(criteria: JobCriteria): boolean {
  return (
    criteria.niches.length === 0 &&
    criteria.platforms.length === 0 &&
    criteria.tiers.length === 0 &&
    criteria.genders.length === 0 &&
    criteria.countries.length === 0
  );
}

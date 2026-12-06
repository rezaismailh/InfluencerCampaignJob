import { env } from './env';

/** Comma, semicolon, or whitespace separated admin emails. */
export function adminEmails(): string[] {
  const raw = env('ADMIN_EMAILS') ?? '';
  const seen = new Set<string>();
  for (const part of raw.split(/[,;\s]+/)) {
    const email = part.trim().toLowerCase();
    if (email) seen.add(email);
  }
  return [...seen];
}

export function isAllowlisted(email: string): boolean {
  return adminEmails().includes(email.trim().toLowerCase());
}

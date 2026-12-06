import type { JobCriteria, Subscriber } from './types';

/**
 * A confirmed subscriber matches a job when every non-empty criterion matches.
 * Inside one dimension, any overlap is enough (niches, platforms).
 * An empty dimension does not filter. A job with every dimension empty matches
 * every confirmed, still-subscribed person.
 * Unconfirmed and unsubscribed people never match.
 */
export function matchesCriteria(subscriber: Subscriber, criteria: JobCriteria): boolean {
  if (!subscriber.confirmedAt || subscriber.unsubscribedAt) return false;
  if (criteria.countries.length && !criteria.countries.includes(subscriber.country)) return false;
  if (criteria.tiers.length && !criteria.tiers.includes(subscriber.tier)) return false;
  if (criteria.genders.length && !criteria.genders.includes(subscriber.gender)) return false;
  if (criteria.niches.length && !subscriber.niches.some((n) => criteria.niches.includes(n))) return false;
  if (criteria.platforms.length && !subscriber.platforms.some((p) => criteria.platforms.includes(p.platform))) return false;
  return true;
}

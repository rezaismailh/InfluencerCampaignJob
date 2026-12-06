export function slugify(input: string, suffix = Math.random().toString(36).slice(2, 6)): string {
  const base = input
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 48);
  return `${base || 'job'}-${suffix}`;
}

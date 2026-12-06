/** Read env at runtime. Dynamic access so Next does not inline the value at build time. */
export function env(name: string): string | undefined {
  const value = process.env[name];
  if (value == null) return undefined;
  const trimmed = value.trim();
  return trimmed.length ? trimmed : undefined;
}

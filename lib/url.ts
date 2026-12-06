export function withQuery(path: string, params: Record<string, string | number | undefined | null>): string {
  const url = new URL(path, 'http://local');
  for (const [key, value] of Object.entries(params)) {
    if (value == null || value === '') continue;
    url.searchParams.set(key, String(value));
  }
  const q = url.searchParams.toString();
  return q ? `${url.pathname}?${q}` : url.pathname;
}

export function localeParam(formData: FormData): 'id' | 'en' {
  return formData.get('locale') === 'en' ? 'en' : 'id';
}

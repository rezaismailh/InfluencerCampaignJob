import { escapeHtml } from '@/lib/html';

// Hex colors mirror styles/tokens.css. Email clients do not read CSS variables.
const NILA = '#24206B';
const GADING = '#F7F5EF';
const TEKS = '#1A174F';
const MUTED = '#4A4870';

export type EmailMessage = {
  to: string;
  subject: string;
  html: string;
  text: string;
  unsubscribeUrl?: string;
};

export function emailDocument(input: {
  paragraphs: string[];
  code?: string;
  cta?: { href: string; label: string };
  unsubscribe: { href: string; label: string; note: string };
}): { html: string; text: string } {
  const parts = input.paragraphs.map((p) => `<p style="margin:0 0 16px">${escapeHtml(p)}</p>`).join('');
  const code = input.code
    ? `<p style="margin:0 0 16px;font-size:32px;font-weight:800;letter-spacing:6px;color:${NILA}">${escapeHtml(input.code)}</p>`
    : '';
  const cta = input.cta
    ? `<p style="margin:0 0 16px"><a href="${escapeHtml(input.cta.href)}" style="display:inline-block;background:${NILA};color:${GADING};padding:12px 20px;border-radius:14px;text-decoration:none;font-weight:700">${escapeHtml(input.cta.label)}</a></p>`
    : '';
  const html = `<div style="font-family:sans-serif;font-size:16px;line-height:24px;color:${TEKS};max-width:480px">
${parts}${code}${cta}
<p style="margin:24px 0 0;font-size:13px;line-height:18px;color:${MUTED}">${escapeHtml(input.unsubscribe.note)} <a href="${escapeHtml(input.unsubscribe.href)}" style="color:${MUTED}">${escapeHtml(input.unsubscribe.label)}</a></p>
</div>`;
  const text = [
    ...input.paragraphs,
    input.code ?? '',
    input.cta ? `${input.cta.label}: ${input.cta.href}` : '',
    '',
    `${input.unsubscribe.note} ${input.unsubscribe.href}`,
  ].filter((line, i, arr) => line !== '' || arr[i - 1] !== '').join('\n');
  return { html, text };
}

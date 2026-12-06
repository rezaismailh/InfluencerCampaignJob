import type { FormField, ResponseRow } from '@/lib/types';
import type { SheetClient } from './google';
import { desiredHeaders, mergeHeaders, responseRecord, rowForHeaders } from './rows';

/**
 * Append one response. Columns already on the sheet stay put; new fields are added at the end
 * so older rows do not shift.
 */
export async function appendResponse(client: SheetClient, spreadsheetId: string, fields: FormField[], response: ResponseRow): Promise<void> {
  const desired = desiredHeaders(fields);
  const existing = await client.readHeaders(spreadsheetId);
  const headers = existing.length ? mergeHeaders(existing, desired) : desired;
  if (headers.join('\n') !== existing.join('\n')) await client.writeHeaders(spreadsheetId, headers);
  await client.append(spreadsheetId, rowForHeaders(headers, responseRecord(response, fields)));
}

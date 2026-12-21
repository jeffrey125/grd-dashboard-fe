import { type ApiClient, ApiError } from '@api/api';
import { z } from 'zod';
import { copies, type Entry, labelPdfFilename, type Slots } from './batch';

const sample = z.object({
  sampleNumber: z.string(),
  ingredients: z.array(z.object({ id: z.string(), name: z.string() })),
});
function message(status: number, body: unknown) {
  if (body instanceof ArrayBuffer) {
    try {
      body = JSON.parse(new TextDecoder().decode(body));
    } catch {
      return;
    }
  }
  const parsed = z.object({ message: z.string() }).safeParse(body);
  if (parsed.success) return new ApiError(status, parsed.data.message);
}
export async function lookup(client: ApiClient, number: string) {
  return sample.parse(
    await client.request({
      timeout: 60_000,
      url: `/admin/sample-labels/samples/${encodeURIComponent(number)}`,
      mapError: message,
    }),
  );
}
export async function renderPdf(
  client: ApiClient,
  rows: Entry[],
  slots: Slots,
  sheets: number,
  compact: boolean,
) {
  const pages = [...new Set(Object.values(slots).map((n) => Math.floor(n / 10)))].sort(
    (a, b) => a - b,
  );
  const layout = copies(rows).map(({ key }) => {
    const pos = slots[key];
    if (pos === undefined) throw new Error('Choose a slot for every copy.');
    const page = Math.floor(pos / 10);
    return { page: compact ? pages.indexOf(page) : page, slot: (pos % 10) + 1 };
  });
  const bytes = await client.request<ArrayBuffer>({
    url: '/admin/sample-labels/pdf',
    method: 'POST',
    responseType: 'arraybuffer',
    mapError: message,
    data: {
      batch: rows.map(({ original: _original, ...item }) => item),
      layout,
      sheetCount: compact ? pages.length : sheets,
    },
  });
  return new File([bytes], labelPdfFilename(rows), { type: 'application/pdf' });
}

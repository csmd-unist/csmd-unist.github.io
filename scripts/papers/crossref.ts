/** Reads the bibliographic data of one DOI from Crossref. No personal data is sent. */
import { z } from 'zod';

const API_ADDRESS = 'https://api.crossref.org/works/';
const API_HOST = 'api.crossref.org';
const USER_AGENT = 'lab-homepage-add-paper/1.0';
const TIMEOUT = 30_000; // ms
const MAX_RESPONSE_LENGTH = 20_000_000;

const text_list = z.array(z.string()).nullish().transform((value) => value ?? []);
/** Crossref writes a missing date as [[null]]. */
const crossref_date = z
  .object({ 'date-parts': z.array(z.array(z.number().int().nullable())) })
  .nullish()
  .transform((value) => (value?.['date-parts'][0] ?? []).filter((part) => part !== null));

const crossref_work = z.object({
  DOI: z.string(),
  type: z.string(),
  title: text_list,
  subtitle: text_list,
  author: z
    .array(z.object({ given: z.string().optional(), family: z.string().optional(), suffix: z.string().optional(), name: z.string().optional() }))
    .nullish()
    .transform((value) => value ?? []),
  'container-title': text_list,
  'short-container-title': text_list,
  volume: z.string().optional(),
  page: z.string().optional(),
  'article-number': z.string().optional(),
  abstract: z.string().optional(),
  'published-print': crossref_date,
  'published-online': crossref_date,
  published: crossref_date,
  issued: crossref_date,
  event: z
    .object({ name: z.string().optional(), location: z.string().optional(), start: crossref_date, end: crossref_date })
    .nullish(),
});

export type CrossrefWork = z.output<typeof crossref_work>;

export function parse_crossref_response(value: unknown): CrossrefWork {
  const result = z.object({ message: crossref_work }).safeParse(value);
  if (!result.success) throw new Error('Crossref 의 응답을 읽을 수 없습니다. 예시 파일 (scripts/templates) 을 복사해 직접 적습니다.');
  return result.data.message;
}

function describe_status(status: number, doi: string): string {
  if (status === 404) return `Crossref 에 없는 DOI 입니다: ${doi}. 철자를 확인합니다. 맞으면 예시 파일 (scripts/templates) 을 복사해 직접 적습니다.`;
  if (status === 429) return 'Crossref 가 요청이 많다고 답했습니다. 몇 분 뒤에 다시 실행합니다.';
  return `Crossref 가 오류로 답했습니다 (${status}). 잠시 뒤에 다시 실행합니다.`;
}

export async function fetch_crossref_work(doi: string): Promise<CrossrefWork> {
  let response: Response;
  try {
    response = await fetch(`${API_ADDRESS}${encodeURIComponent(doi)}`, {
      headers: { 'User-Agent': USER_AGENT, Accept: 'application/json' },
      signal: AbortSignal.timeout(TIMEOUT),
    });
  } catch {
    throw new Error('Crossref 에 연결하지 못했습니다. 인터넷 연결을 확인하고 다시 실행합니다.');
  }
  if (!response.ok) throw new Error(describe_status(response.status, doi));
  if (new URL(response.url).host !== API_HOST) throw new Error('Crossref 가 아닌 곳에서 답이 왔습니다. 사용하지 않습니다.');
  const body = await response.text();
  if (body.length > MAX_RESPONSE_LENGTH) throw new Error('Crossref 의 응답이 너무 큽니다. 사용하지 않습니다.');
  try {
    return parse_crossref_response(JSON.parse(body));
  } catch (error) {
    if (error instanceof SyntaxError) throw new Error('Crossref 의 응답을 읽을 수 없습니다. 잠시 뒤에 다시 실행합니다.');
    throw error;
  }
}

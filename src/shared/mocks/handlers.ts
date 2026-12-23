import { delay, http, HttpResponse } from 'msw';

import { env } from '@/shared/config/env';
import type { ExportFormat, ItemsQuery } from '@/shared/api/types';
import {
  buildProductsCsv,
  cancelMockRun,
  createMockRun,
  findMockRun,
  getMockLogs,
  listMockRuns,
  mockSources,
  queryMockItems,
} from './db';

const api = env.apiUrl;
const MOCK_TOKEN = 'mock-admin-token';

function isAuthorized(request: Request): boolean {
  return request.headers.get('Authorization') === `Bearer ${MOCK_TOKEN}`;
}

function unauthorized(): Response {
  return HttpResponse.json({ detail: 'Требуется авторизация' }, { status: 401 });
}

function parseBoundedInt(value: string | null, fallback: number, min: number, max: number): number {
  if (value === null || value.trim() === '') return fallback;
  const parsed = Number(value);
  if (!Number.isFinite(parsed)) return fallback;
  return Math.min(max, Math.max(min, Math.trunc(parsed)));
}

function parseOptionalId(value: string | null): number | undefined {
  if (!value || value.trim() === '') return undefined;
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : undefined;
}

function buildItemsQuery(url: URL, runId?: number): ItemsQuery {
  const query: ItemsQuery = {
    limit: parseBoundedInt(url.searchParams.get('limit'), 50, 1, 500),
    offset: parseBoundedInt(url.searchParams.get('offset'), 0, 0, 1_000_000),
  };
  if (runId !== undefined) {
    query.run_id = runId;
  } else {
    const queryRunId = parseOptionalId(url.searchParams.get('run_id'));
    if (queryRunId !== undefined) query.run_id = queryRunId;
  }
  const sourceId = parseOptionalId(url.searchParams.get('source_id'));
  if (sourceId !== undefined) query.source_id = sourceId;
  const q = url.searchParams.get('q');
  if (q && q.trim()) query.q = q.trim();
  return query;
}

function attachmentResponse(content: string, filename: string, format: ExportFormat): Response {
  const contentType =
    format === 'csv'
      ? 'text/csv; charset=utf-8'
      : 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';
  return new HttpResponse(content, {
    status: 200,
    headers: {
      'Content-Type': contentType,
      'Content-Disposition': `attachment; filename="${filename}"`,
    },
  });
}

export const handlers = [
  http.post(`${api}/auth/login`, async ({ request }) => {
    await delay(450);
    const body = (await request.json()) as { username?: string; password?: string };
    if (body.username === 'admin' && body.password === 'admin') {
      return HttpResponse.json({ access_token: MOCK_TOKEN, token_type: 'bearer' });
    }
    return HttpResponse.json({ detail: 'Неверный логин или пароль' }, { status: 401 });
  }),

  http.get(`${api}/auth/me`, async ({ request }) => {
    await delay(200);
    if (!isAuthorized(request)) return unauthorized();
    return HttpResponse.json({ id: 1, username: 'admin' });
  }),

  http.get(`${api}/sources`, async ({ request }) => {
    await delay(280);
    if (!isAuthorized(request)) return unauthorized();
    return HttpResponse.json(mockSources);
  }),

  http.get(`${api}/runs`, async ({ request }) => {
    await delay(380);
    if (!isAuthorized(request)) return unauthorized();
    const url = new URL(request.url);
    const limit = parseBoundedInt(url.searchParams.get('limit'), 20, 1, 100);
    const offset = parseBoundedInt(url.searchParams.get('offset'), 0, 0, 1_000_000);
    return HttpResponse.json(listMockRuns(limit, offset));
  }),

  http.post(`${api}/runs`, async ({ request }) => {
    await delay(500);
    if (!isAuthorized(request)) return unauthorized();
    const run = createMockRun();
    return HttpResponse.json(run, { status: 201 });
  }),

  http.get(`${api}/runs/:id`, async ({ request, params }) => {
    await delay(300);
    if (!isAuthorized(request)) return unauthorized();
    const run = findMockRun(Number(params.id));
    if (!run) return HttpResponse.json({ detail: 'Run not found' }, { status: 404 });
    return HttpResponse.json(run);
  }),

  http.post(`${api}/runs/:id/cancel`, async ({ request, params }) => {
    await delay(320);
    if (!isAuthorized(request)) return unauthorized();
    const run = cancelMockRun(Number(params.id));
    if (!run) return HttpResponse.json({ detail: 'Run not found' }, { status: 404 });
    return HttpResponse.json(run);
  }),

  http.get(`${api}/runs/:id/logs`, async ({ request, params }) => {
    await delay(240);
    if (!isAuthorized(request)) return unauthorized();
    const id = Number(params.id);
    if (!findMockRun(id)) return HttpResponse.json({ detail: 'Run not found' }, { status: 404 });
    const url = new URL(request.url);
    const limit = parseBoundedInt(url.searchParams.get('limit'), 200, 1, 1000);
    return HttpResponse.json(getMockLogs(id, limit));
  }),

  http.get(`${api}/runs/:id/items`, async ({ request, params }) => {
    await delay(340);
    if (!isAuthorized(request)) return unauthorized();
    const id = Number(params.id);
    if (!findMockRun(id)) return HttpResponse.json({ detail: 'Run not found' }, { status: 404 });
    const url = new URL(request.url);
    return HttpResponse.json(queryMockItems(buildItemsQuery(url, id)));
  }),

  http.get(`${api}/runs/:id/export`, async ({ request, params }) => {
    await delay(650);
    if (!isAuthorized(request)) return unauthorized();
    const id = Number(params.id);
    if (!findMockRun(id)) return HttpResponse.json({ detail: 'Run not found' }, { status: 404 });
    const url = new URL(request.url);
    const format: ExportFormat = url.searchParams.get('format') === 'xlsx' ? 'xlsx' : 'csv';
    const result = queryMockItems({ run_id: id, limit: 1000, offset: 0 });
    const csv = buildProductsCsv(result.items);
    return attachmentResponse(csv, `run_${id}.${format}`, format);
  }),

  http.get(`${api}/items/export`, async ({ request }) => {
    await delay(750);
    if (!isAuthorized(request)) return unauthorized();
    const url = new URL(request.url);
    const format: ExportFormat = url.searchParams.get('format') === 'xlsx' ? 'xlsx' : 'csv';
    const query = buildItemsQuery(url);
    const result = queryMockItems({ ...query, limit: 1000, offset: 0 });
    const csv = buildProductsCsv(result.items);
    return attachmentResponse(csv, `products.${format}`, format);
  }),

  http.get(`${api}/items`, async ({ request }) => {
    await delay(420);
    if (!isAuthorized(request)) return unauthorized();
    const url = new URL(request.url);
    return HttpResponse.json(queryMockItems(buildItemsQuery(url)));
  }),
];

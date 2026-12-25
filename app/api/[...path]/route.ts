import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { database } from '../../../lib/db';
import { authorized, login, logout } from '../../../lib/auth';
export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
const headers = { 'Cache-Control': 'no-store, max-age=0', 'X-Content-Type-Options': 'nosniff' };
const json = (body: unknown, status = 200) => NextResponse.json(body, { status, headers });
const uuid = z.string().uuid();
const count = (s: string) => Array.from(new Intl.Segmenter('id', { granularity: 'grapheme' }).segment(s)).length;
const text = z.string().min(1).max(8192).refine(s => s.trim().length > 0 && Buffer.byteLength(s, 'utf8') <= 8192 && !/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/.test(s) && count(s) <= 300);
const name = z.string().trim().max(80).transform(s => s || null);
const submission = z.object({ token: uuid, text, name, consent: z.literal(true) });
const approval = z.object({ id: uuid, text });
const deletion = z.object({ id: uuid });
const control = z.object({ form: z.boolean().optional(), stage: z.boolean().optional() }).refine(x => x.form !== undefined || x.stage !== undefined);
function sameOrigin(req: NextRequest) {
  const origin = req.headers.get('origin');
  if (!origin) return false;
  try {
    const supplied = new URL(origin);
    if (!['http:', 'https:'].includes(supplied.protocol)) return false;
    if (supplied.host !== req.headers.get('host')) return false;
    if (supplied.origin === 'https://review.muslimberdedikasi.com') return true;
    if (process.env.APP_ORIGIN) {
      const canonical = new URL(process.env.APP_ORIGIN);
      if (supplied.origin === canonical.origin) return true;
      // Netlify draft URLs have a deployment prefix on the configured site host.
      const suffix = '--' + canonical.hostname;
      const prefix = supplied.hostname.endsWith(suffix)
        ? supplied.hostname.slice(0, -suffix.length) : '';
      return canonical.protocol === 'https:' && canonical.hostname.endsWith('.netlify.app')
        && supplied.protocol === 'https:' && supplied.port === canonical.port
        && /^[a-z0-9-]{1,80}$/.test(prefix);
    }
    return supplied.protocol === new URL(req.url).protocol;
  } catch { return false; }
}
async function body(req: NextRequest) {
  if (Number(req.headers.get('content-length') || 0) > 65536) throw new Error('body');
  const raw = await req.text();
  if (raw.length > 65536) throw new Error('body');
  return JSON.parse(raw);
}
export async function GET(req: NextRequest, context: { params: Promise<{ path: string[] }> }) {
  const path = (await context.params).path.join('/');
  try {
    const db = await database();
    if (path === 'form') {
      const [s] = await db.query('SELECT form_open FROM event_settings WHERE singleton');
      return json({ open: s.form_open });
    }
    if (path === 'stage') {
      const version = req.nextUrl.searchParams.get('version') || '';
      if (version && !/^\d{1,18}$/.test(version)) return json({ error: 'Versi tidak valid.' }, 400);
      const [s] = await db.query(`SELECT stage_on, stage_version::text AS version,
        CASE WHEN stage_on AND stage_version::text <> $1 THEN
          (SELECT coalesce(json_agg(json_build_object('text', stage_text, 'name', nickname) ORDER BY submitted_at DESC, id DESC), '[]'::json)
           FROM submissions WHERE approved_at IS NOT NULL)
        ELSE NULL END AS queue
        FROM event_settings WHERE singleton`, [version]);
      return json({ enabled: s.stage_on, version: s.version, queue: s.queue });
    }
    if (path === 'admin') {
      if (!await authorized(req)) return json({ error: 'Silakan masuk kembali.' }, 401);
      const cursor = req.nextUrl.searchParams.get('cursor');
      const status = req.nextUrl.searchParams.get('status') || 'all';
      if (!['all', 'pending', 'approved'].includes(status)) return json({ error: 'Status tidak valid.' }, 400);
      let stamp: string | null = null, id: string | null = null;
      if (cursor) {
        try {
          const parsed = z.tuple([z.string().datetime({ offset: true }), uuid]).parse(JSON.parse(Buffer.from(cursor, 'base64url').toString()));
          [stamp, id] = parsed;
        } catch { return json({ error: 'Cursor tidak valid.' }, 400); }
      }
      const rows = await db.query(`SELECT id, to_char(submitted_at AT TIME ZONE 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.US"Z"') AS submitted_at, consent_at::text, original_text, nickname, stage_text, approved_at::text
        FROM submissions WHERE ($1::timestamptz IS NULL OR (submitted_at, id) < ($1::timestamptz, $2::uuid))
          AND ($3::text = 'all' OR ($3 = 'pending' AND approved_at IS NULL) OR ($3 = 'approved' AND approved_at IS NOT NULL))
        ORDER BY submitted_at DESC, id DESC LIMIT 21`, [stamp, id, status]);
      const more = rows.length > 20;
      const items = rows.slice(0, 20);
      const last = items.at(-1);
      const next = more && last ? Buffer.from(JSON.stringify([last.submitted_at, last.id])).toString('base64url') : null;
      const [settings] = await db.query('SELECT form_open, stage_on FROM event_settings WHERE singleton');
      return json({ items, next, settings });
    }
    return json({ error: 'Tidak ditemukan.' }, 404);
  } catch { return json({ error: 'Layanan belum tersedia.' }, 503); }
}
export async function POST(req: NextRequest, context: { params: Promise<{ path: string[] }> }) {
  const path = (await context.params).path.join('/');
  if (!sameOrigin(req)) return json({ error: 'Asal permintaan tidak diizinkan.' }, 403);
  let input: unknown;
  try { input = await body(req); } catch { return json({ error: 'Permintaan tidak valid.' }, 400); }
  try {
    if (path === 'login') {
      const parsed = z.object({ email: z.string().max(254), password: z.string().min(1).max(256) }).safeParse(input);
      if (!parsed.success) return json({ error: 'Isi data masuk.' }, 400);
      const response = json({ ok: true });
      if (!await login(parsed.data.email, parsed.data.password, response)) return json({ error: 'Data masuk tidak sesuai.' }, 401);
      return response;
    }
    if (path === 'logout') { const response = json({ ok: true }); logout(response); return response; }
    if (path === 'submit') {
      const parsed = submission.safeParse(input);
      if (!parsed.success) return json({ error: 'Periksa kesan, nama, dan persetujuan.' }, 400);
      const db = await database(), p = parsed.data;
      const [r] = await db.query('SELECT submit_feedback($1, $2, $3) AS result', [p.token, p.text, p.name]);
      if (r.result === 'closed') return json({ error: 'Formulir sudah ditutup.' }, 409);
      if (r.result !== 'saved') return json({ error: 'Kode kiriman sudah digunakan.' }, 409);
      return json({ ok: true }, 201);
    }
    if (path === 'approve' || path === 'control' || path === 'delete') {
      if (!await authorized(req)) return json({ error: 'Silakan masuk kembali.' }, 401);
      const db = await database();
      if (path === 'delete') {
        const parsed = deletion.safeParse(input);
        if (!parsed.success) return json({ error: 'Kode kiriman tidak valid.' }, 400);
        const [r] = await db.query('SELECT delete_feedback($1) AS deleted', [parsed.data.id]);
        if (!r.deleted) return json({ error: 'Kiriman tidak ditemukan.' }, 404);
      } else if (path === 'approve') {
        const parsed = approval.safeParse(input);
        if (!parsed.success) return json({ error: 'Kutipan harus 1–300 karakter.' }, 400);
        const [r] = await db.query('SELECT approve_feedback($1, $2) AS result', [parsed.data.id, parsed.data.text]);
        if (r.result === 'missing') return json({ error: 'Kiriman tidak ditemukan.' }, 404);
        if (r.result === 'full_bytes') return json({ error: 'Ukuran antrean tayang sudah mencapai batas.' }, 409);
        if (r.result === 'full') return json({ error: 'Batas 1.000 kutipan tayang tercapai.' }, 409);
      } else {
        const parsed = control.safeParse(input);
        if (!parsed.success) return json({ error: 'Kontrol tidak valid.' }, 400);
        await db.query('SELECT set_event_control($1, $2)', [parsed.data.form ?? null, parsed.data.stage ?? null]);
      }
      return json({ ok: true });
    }
    return json({ error: 'Tidak ditemukan.' }, 404);
  } catch { return json({ error: 'Layanan belum tersedia. Coba lagi.' }, 503); }
}

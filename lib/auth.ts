import 'server-only';
import { createClient } from '@supabase/supabase-js';
import { createHmac, timingSafeEqual } from 'node:crypto';
import type { NextRequest, NextResponse } from 'next/server';
import { localMode } from './db';
const cookie = 'mb_curator';
const options = { httpOnly: true, sameSite: 'lax' as const, secure: process.env.NODE_ENV === 'production', path: '/', maxAge: 3600 };
function equal(a: string, b: string) {
  const x = Buffer.from(a), y = Buffer.from(b);
  return x.length === y.length && timingSafeEqual(x, y);
}
function sign(value: string) {
  if (!process.env.LOCAL_SESSION_SECRET) throw new Error('Sesi lokal belum dikonfigurasi');
  return createHmac('sha256', process.env.LOCAL_SESSION_SECRET).update(value).digest('hex');
}
function supabase() {
  if (!process.env.SUPABASE_URL || !process.env.SUPABASE_ANON_KEY) throw new Error('Auth belum dikonfigurasi');
  return createClient(process.env.SUPABASE_URL, process.env.SUPABASE_ANON_KEY, { auth: { persistSession: false, autoRefreshToken: false } });
}
let verifier: ReturnType<typeof supabase> | undefined;
export async function login(email: string, password: string, response: NextResponse) {
  if (localMode()) {
    if (!process.env.LOCAL_ADMIN_PASSWORD || !equal(password, process.env.LOCAL_ADMIN_PASSWORD)) return false;
    const value = String(Date.now() + 3600000);
    response.cookies.set(cookie, value + '.' + sign(value), options);
    return true;
  }
  if (!process.env.CURATOR_USER_ID) return false;
  const { data, error } = await supabase().auth.signInWithPassword({ email, password });
  if (error || !data.session || data.user?.id !== process.env.CURATOR_USER_ID) return false;
  response.cookies.set(cookie, data.session.access_token, options);
  return true;
}
export async function authorized(request: NextRequest) {
  const value = request.cookies.get(cookie)?.value;
  if (!value) return false;
  if (localMode()) {
    const [expiry, signature] = value.split('.');
    return !!expiry && !!signature && Number(expiry) > Date.now() && equal(signature, sign(expiry));
  }
  if (!process.env.CURATOR_USER_ID) return false;
  try {
    verifier ??= supabase();
    const { data, error } = await verifier.auth.getClaims(value);
    if (error || !data) return false;
    const claims = data.claims;
    return claims.sub === process.env.CURATOR_USER_ID
      && claims.iss === process.env.SUPABASE_URL + '/auth/v1'
      && claims.aud === 'authenticated' && claims.role === 'authenticated';
  } catch { return false; }
}
export function logout(response: NextResponse) { response.cookies.set(cookie, '', { ...options, maxAge: 0 }); }

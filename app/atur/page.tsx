'use client';
import { useEffect, useState } from 'react';
import { api, graphemes } from '../../lib/client';
import { StageCard } from '../../components/StageCard';
import { StageCanvas } from '../../components/StageCanvas';
type Item = { id: string; submitted_at: string; original_text: string; nickname: string | null; stage_text: string | null; approved_at: string | null };
type Panel = { items: Item[]; next: string | null; settings: { form_open: boolean; stage_on: boolean } };
type Tab = 'pending' | 'approved';
export default function Curator() {
  const [panel, setPanel] = useState<Panel | null>(null), [ready, setReady] = useState(false);
  const [email, setEmail] = useState(''), [password, setPassword] = useState('');
  const [error, setError] = useState(''), [busy, setBusy] = useState(false);
  const [edits, setEdits] = useState<Record<string,string>>({});
  const [deleteId, setDeleteId] = useState<string | null>(null);
  const [tab, setTab] = useState<Tab>('pending');
  async function load(cursor?: string, status: Tab = tab) {
    const query = new URLSearchParams({ status });
    if (cursor) query.set('cursor', cursor);
    const p = await api<Panel>('admin?' + query);
    setPanel(old => cursor && old ? { ...p, items: [...old.items, ...p.items] } : p);
  }
  function changeTab(next: Tab) {
    if (next === tab || busy) return;
    void action(async () => {
      await load(undefined, next);
      setTab(next);
      setDeleteId(null);
    });
  }
  useEffect(() => { load().catch(() => {}).finally(() => setReady(true)); }, []);
  async function action(fn: () => Promise<void>) {
    setBusy(true); setError('');
    try { await fn(); } catch (e) { setError((e as Error).message); } finally { setBusy(false); }
  }
  return <><header className="event admin-event"><img className="event__photo" src="/brand/suasana-acara.jpg" alt=""/>
    <div className="event__identity"><img className="event__logo" src="/brand/logo-mb9.png" alt=""/><div><p className="event__name">Muslim<br/>Berdedikasi 9</p><p className="event__detail">Panel kurator</p></div></div></header>
    <main className="admin"><h1>Panel kurator</h1>
      {error && <p className="error" role="alert">{error}</p>}
      {!ready ? <p>Memuat panel…</p> : !panel ? <form className="admin-login" onSubmit={e => { e.preventDefault(); void action(async () => {
        await api('login', { email, password }); setPassword(''); await load();
      }); }}>
        <label>Email kurator<input type="email" required value={email} onChange={e => setEmail(e.target.value)} autoComplete="username"/></label>
        <label>Kata sandi<input type="password" required value={password} onChange={e => setPassword(e.target.value)} autoComplete="current-password"/></label>
        <button className="submit" disabled={busy}>Masuk</button>
      </form> : <>
        <section className="controls"><h2>Kendali acara</h2>
          <p className="review-meta">Formulir dan tayangan dapat dikendalikan secara terpisah.</p>
          <button disabled={busy} onClick={() => void action(async () => {await api('control', { form: !panel.settings.form_open }); await load();})}>Formulir {panel.settings.form_open ? 'buka · Tutup' : 'tutup · Buka'}</button>
          <button disabled={busy} onClick={() => void action(async () => {await api('control', { stage: !panel.settings.stage_on }); await load();})}>Tayangan {panel.settings.stage_on ? 'aktif · Matikan' : 'nonaktif · Nyalakan'}</button>
          <button disabled={busy} onClick={() => void action(async () => {await api('logout', {}); setPanel(null); setEdits({});})}>Keluar</button>
        </section>
        <section><h2>Antrean kiriman</h2>
          <div className="review-tabs" role="tablist" aria-label="Status kiriman" onKeyDown={e => {
            if (!['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(e.key) || busy) return;
            e.preventDefault();
            const next = e.key === 'Home' ? 'pending' : e.key === 'End' ? 'approved' : tab === 'pending' ? 'approved' : 'pending';
            e.currentTarget.querySelector<HTMLButtonElement>('#tab-' + next)?.focus();
            changeTab(next);
          }}>
            <button id="tab-pending" role="tab" aria-selected={tab === 'pending'} aria-controls="review-panel" tabIndex={tab === 'pending' ? 0 : -1} aria-disabled={busy} onClick={() => changeTab('pending')}>Menunggu</button>
            <button id="tab-approved" role="tab" aria-selected={tab === 'approved'} aria-controls="review-panel" tabIndex={tab === 'approved' ? 0 : -1} aria-disabled={busy} onClick={() => changeTab('approved')}>Disetujui</button>
          </div>
          <div id="review-panel" role="tabpanel" aria-labelledby={'tab-' + tab} aria-busy={busy}>
          {!panel.items.length && <p>{tab === 'pending' ? 'Tidak ada kiriman yang menunggu.' : 'Belum ada kiriman yang disetujui.'}</p>}
          {panel.items.map(item => {
            const value = edits[item.id] ?? item.stage_text ?? item.original_text;
            return <article className="review" key={item.id}>
              <p className="review-meta">{new Date(item.submitted_at).toLocaleString('id-ID')} · {item.approved_at ? 'Disetujui' : 'Menunggu'}{item.nickname ? ' · ' + item.nickname : ''}</p>
              <p><strong>Teks asli</strong></p><p className="original">{item.original_text}</p>
              <label>Versi tayang<textarea rows={4} value={value} onChange={e => setEdits(old => ({...old, [item.id]: e.target.value}))}/></label>
              <p className="review-meta">{graphemes(value)} / 300</p>
              <details className="review-preview"><summary>Pratinjau tayangan</summary>
                <div className="stage-preview"><StageCanvas><StageCard text={value} name={item.nickname}/></StageCanvas></div>
              </details>
              <div className="review-actions">
              <button disabled={busy || !value.trim() || graphemes(value)>300} onClick={() => void action(async () => {
                await api('approve', { id: item.id, text: value }); setEdits(old => { const copy = {...old}; delete copy[item.id]; return copy; }); await load();
              })}>Simpan &amp; Tayangkan</button>
              <button className="delete-button" disabled={busy} onClick={() => setDeleteId(item.id)}>Hapus kiriman</button>
              </div>
              {deleteId === item.id && <div className="delete-confirm" role="group" aria-label="Konfirmasi hapus kiriman">
                <p>Hapus kiriman ini secara permanen? Jika sudah disetujui, kiriman juga akan hilang dari tayangan.</p>
                <div className="review-actions">
                  <button className="delete-button" disabled={busy} onClick={() => void action(async () => {
                    await api('delete', { id: item.id });
                    setDeleteId(null);
                    setEdits(old => { const copy = {...old}; delete copy[item.id]; return copy; });
                    await load();
                  })}>Ya, hapus</button>
                  <button disabled={busy} onClick={() => setDeleteId(null)}>Batal</button>
                </div>
              </div>}
            </article>;
          })}
          {panel.next && <button disabled={busy} onClick={() => void action(() => load(panel.next!))}>Muat berikutnya</button>}
          </div>
        </section>
      </>}
    </main></>;
}

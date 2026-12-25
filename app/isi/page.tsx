'use client';
import { useEffect, useRef, useState } from 'react';
import { api, graphemes } from '../../lib/client';
export default function Visitor() {
  const [status, setStatus] = useState<'loading'|'open'|'closed'|'error'|'sent'>('loading');
  const [text, setText] = useState(''), [name, setName] = useState(''), [consent, setConsent] = useState(true);
  const [errors, setErrors] = useState<Record<string,string>>({}), [busy, setBusy] = useState(false);
  const token = useRef('');
  const load = () => api<{open:boolean}>('form').then(r => setStatus(r.open ? 'open' : 'closed')).catch(() => setStatus('error'));
  useEffect(() => { void load(); }, []);
  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (busy) return;
    const err: Record<string,string> = {};
    if (!text.trim()) err.text = 'Tulis kesanmu terlebih dahulu.';
    else if (graphemes(text) > 300) err.text = 'Persingkat kesanmu hingga maksimal 300 karakter.';
    if (name.trim().length > 80) err.name = 'Nama maksimal 80 karakter.';
    if (!consent) err.consent = 'Centang persetujuan tayang untuk mengirim kesanmu.';
    setErrors(err);
    if (Object.keys(err).length) { document.getElementById(Object.keys(err)[0])?.focus(); return; }
    setBusy(true);
    if (!token.current) token.current = crypto.randomUUID();
    try { await api('submit', { token: token.current, text, name, consent }); setStatus('sent'); }
    catch (error) {
      const message = (error as Error).message;
      if (message.includes('ditutup')) setStatus('closed');
      else setErrors({ general: message });
    } finally { setBusy(false); }
  }
  const edit = () => { token.current = ''; setErrors({}); };
  return <>
    <header className="event"><img className="event__photo" src="/brand/suasana-acara.jpg" alt=""/>
      <div className="event__identity"><img className="event__logo" src="/brand/logo-mb9.png" alt=""/>
      <div><p className="event__name">Muslim<br/>Berdedikasi 9</p><p className="event__detail">23–27 Desember 2026 · Medan</p></div></div>
    </header>
    <main className="page"><div className="page__content">
      {status === 'open' && <><h1>Bagikan kesanmu</h1><form onSubmit={submit} noValidate>
        <fieldset disabled={busy}>
          <div className="field"><label className="question" htmlFor="text">Apa kesanmu selama mengikuti Muslim Berdedikasi kali ini?</label>
            <p className="help" id="help">Ceritakan satu hal yang berkesan buatmu. Maksimal 300 karakter.</p>
            <textarea id="text" rows={4} value={text} onChange={e => { setText(e.target.value); edit(); }} aria-describedby="help text-error" aria-invalid={!!errors.text}/>
            <div className="field__meta"><p className="error" id="text-error">{errors.text}</p><span className="count" data-limit={graphemes(text)>300?'over':'within'}>{graphemes(text)} / 300</span></div>
          </div>
          <div className="field"><label className="nickname" htmlFor="name">Nama panggilan <span>(opsional)</span></label>
          <input id="name" type="text" autoComplete="nickname" value={name} onChange={e => {setName(e.target.value); edit();}}/>{errors.name && <p className="error">{errors.name}</p>}</div>
          <div className="permission"><label><input id="consent" type="checkbox" checked={consent} onChange={e => {setConsent(e.target.checked); edit();}}/><span>Saya setuju kesan saya dan nama panggilan, jika diisi, ditampilkan di videotron bila dipilih panitia.</span></label>
          {errors.consent && <p className="error">{errors.consent}</p>}</div>
          {errors.general && <p role="alert" className="error">{errors.general}</p>}
          <button className="submit" type="submit">{busy ? 'Mengirim…' : 'Kirim kesan'}</button>
        </fieldset></form></>}
      {status === 'sent' && <section className="message" role="status"><h1>Terima kasih sudah berbagi kesan.</h1><p>Panitia akan membaca kirimanmu.</p></section>}
      {status === 'closed' && <section className="message"><h1>Formulir sudah ditutup</h1><p>Terima kasih sudah mengikuti Muslim Berdedikasi.</p></section>}
      {status === 'loading' && <p>Memuat formulir…</p>}
      {status === 'error' && <><h1>Formulir belum tersedia</h1><button className="submit" onClick={() => {setStatus('loading'); void load();}}>Coba lagi</button></>}
    </div></main>
  </>;
}

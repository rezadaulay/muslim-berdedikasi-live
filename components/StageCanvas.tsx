'use client';
import { useEffect, useState, type ReactNode } from 'react';
import { QRCodeSVG } from 'qrcode.react';

export function StageCanvas({ children }: { children: ReactNode }) {
  const [formUrl, setFormUrl] = useState('');
  useEffect(() => { setFormUrl(new URL('/isi', window.location.origin).href); }, []);
  return <div className="stage">
    <aside className="stage__qr" aria-label="Kode QR formulir pengunjung">
      <div className="stage__qr-code">
        {formUrl && <QRCodeSVG value={formUrl} level="M" marginSize={4} title="Buka formulir pengunjung"/>}
      </div>
      <p>Pindai untuk menulis kesan</p>
    </aside>
    {children}
    <img className="stage__sponsors" src="/brand/cover-kajian-sponsors.webp" alt="Logo sponsor dan pendukung"/>
  </div>;
}

'use client';
import { useLayoutEffect, useRef } from 'react';
export function StageCard({ text, name, animate = false, phase = 'enter' }: { text: string; name?: string | null; animate?: boolean; phase?: 'enter' | 'exit' }) {
  const card = useRef<HTMLElement>(null);
  useLayoutEffect(() => {
    const element = card.current;
    if (!element) return;
    const quote = element.querySelector<HTMLElement>('blockquote');
    const caption = element.querySelector<HTMLElement>('figcaption');
    const heading = element.querySelector<HTMLElement>('h1');
    if (!quote || !heading) return;
    let active = true;
    const fit = () => {
      if (!active || !element.clientHeight) return;
      quote.style.fontSize = '';
      if (caption) caption.style.fontSize = '';
      let q = parseFloat(getComputedStyle(quote).fontSize);
      let n = caption ? parseFloat(getComputedStyle(caption).fontSize) : 0;
      const style = getComputedStyle(element);
      const available = element.clientHeight - parseFloat(style.paddingTop) - parseFloat(style.paddingBottom);
      const figure = quote.parentElement!;
      const gap = parseFloat(style.rowGap) || 0;
      for (let i = 0; i < 80 && heading.getBoundingClientRect().height + figure.getBoundingClientRect().height + gap > available; i++) {
        q *= .96; n *= .96;
        quote.style.fontSize = q + 'px';
        if (caption) caption.style.fontSize = n + 'px';
      }
    };
    fit();
    const observer = new ResizeObserver(fit);
    observer.observe(element);
    void document.fonts.ready.then(fit);
    return () => { active = false; observer.disconnect(); };
  }, [text, name]);
  return <><p className="stage__brand">Muslim Berdedikasi 9</p>
    <section className={'stage__testimony' + (animate ? ' stage__animate stage__' + phase : '')}>
    <article className="stage__card" ref={card}>
      <h1>Kesan Pengunjung</h1>
      <figure><blockquote data-length={Array.from(text).length > 185 ? 'long' : Array.from(text).length > 100 ? 'medium' : 'short'}>“{text}”</blockquote>
      {name && <figcaption>{name}</figcaption>}</figure>
    </article>
  </section></>;
}
export function IdleCard() {
  return <section className="stage__idle"><h1>Muslim<br/>Berdedikasi 9</h1></section>;
}

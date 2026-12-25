'use client';
import { useEffect, useRef, useState } from 'react';
import { StageCard, IdleCard } from '../components/StageCard';
import { StageCanvas } from '../components/StageCanvas';
import { api } from '../lib/client';
type Quote = { text: string; name: string | null };
type Stage = { enabled: boolean; version: string; queue: Quote[] | null };
export default function Tayang() {
  const [queue, setQueue] = useState<Quote[]>([]), [index, setIndex] = useState(0);
  const version = useRef(''), lastGood = useRef(0);
  const [online, setOnline] = useState(false);
  const [phase, setPhase] = useState<'enter' | 'exit' | 'steady'>('enter');
  useEffect(() => {
    let stopped = false, timer: ReturnType<typeof setTimeout>;
    let watchdog: ReturnType<typeof setTimeout>;
    const fallback = () => { setOnline(false); setQueue([]); version.current = ''; };
    async function poll() {
      const started = Date.now();
      try {
        const r = await api<Stage>('stage?version=' + version.current, undefined, AbortSignal.timeout(1500));
        if (stopped) return;
        lastGood.current = Date.now(); setOnline(true);
        clearTimeout(watchdog); watchdog = setTimeout(fallback, 4500);
        if (r.version !== version.current || !r.enabled) {
          version.current = r.version;
          setQueue(r.enabled ? r.queue || [] : []); setIndex(0); setPhase('enter');
        }
      } catch {
        if (!stopped && Date.now() - lastGood.current > 4500) { setOnline(false); setQueue([]); version.current = ''; }
      } finally { if (!stopped) timer = setTimeout(poll, Math.max(0, 2000 - (Date.now() - started))); }
    }
    void poll();
    const offline = fallback;
    window.addEventListener('offline', offline);
    return () => { stopped = true; clearTimeout(timer); clearTimeout(watchdog); window.removeEventListener('offline', offline); };
  }, []);
  useEffect(() => {
    if (!online || queue.length < 2) return;
    let timer: ReturnType<typeof setTimeout>;
    const schedule = () => {
      const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      timer = setTimeout(() => {
        if (reduced) {
          setIndex(i => (i + 1) % queue.length); setPhase('steady'); schedule();
        } else {
          setPhase('exit');
          timer = setTimeout(() => {
            setIndex(i => (i + 1) % queue.length); setPhase('enter'); schedule();
          }, 240);
        }
      }, reduced ? 12000 : 11760);
    };
    schedule();
    return () => clearTimeout(timer);
  }, [online, queue]);
  return <><link rel="preload" href="/brand/cover-kajian-landscape.webp" as="image"/>
    <link rel="preload" href="/brand/cover-kajian-sponsors.webp" as="image"/>
    <main className="stage-page"><StageCanvas>
      {online && queue[index] ? <StageCard key={index} {...queue[index]} animate={phase !== 'steady'} phase={phase === 'exit' ? 'exit' : 'enter'}/> : <IdleCard/>}
    </StageCanvas></main></>;
}

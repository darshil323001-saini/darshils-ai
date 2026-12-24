import { useEffect, useState } from 'react';
import { ROTATING_SUBTITLES } from '../data/aureviaContent';

interface PreloaderProps {
  visible: boolean;
  onEnter: () => void;
}

/**
 * 100vh dark obsidian splash overlay. Luminous WebGL insects converge into
 * giant centered "AUREVIA" text above the tagline and glowing ENTER trigger.
 */
export function Preloader({ visible, onEnter }: PreloaderProps) {
  const [revealed, setRevealed] = useState(false);
  const [exiting, setExiting] = useState(false);
  const [subIdx, setSubIdx] = useState(0);

  useEffect(() => {
    const timer = window.setTimeout(() => setRevealed(true), 1200);
    return () => window.clearTimeout(timer);
  }, []);

  useEffect(() => {
    if (!visible) return;
    const id = window.setInterval(() => {
      setSubIdx((i) => (i + 1) % ROTATING_SUBTITLES.length);
    }, 3000);
    return () => window.clearInterval(id);
  }, [visible]);

  const handleEnter = () => {
    if (exiting || !visible) return;
    setExiting(true);
    onEnter();
  };

  useEffect(() => {
    if (!visible || !revealed) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        handleEnter();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  if (!visible && !exiting) return null;

  return (
    <div
      className={`fixed inset-0 z-15 flex flex-col items-center justify-center transition-all duration-700 ease-out ${
        exiting ? 'opacity-0 pointer-events-none scale-[1.03]' : 'opacity-100'
      }`}
      style={{
        background:
          'radial-gradient(ellipse 75% 55% at 50% 42%, #111E36 0%, #070C17 70%)',
      }}
      aria-hidden={!visible}
    >
      <div className="pointer-events-none absolute inset-x-6 sm:inset-x-8 top-7 flex items-center justify-between text-[11px] font-medium tracking-[0.22em] text-slate-400 uppercase">
        <span className="flex items-center gap-2">
          <span className="h-1.5 w-1.5 rounded-full bg-[#F5C451] shadow-[0_0_8px_#F5C451]" />
          An Interactive World of Mind
        </span>
        <span className="hidden sm:inline tabular-nums">9 Features • Privacy-First</span>
      </div>

      {/* Empty visual landing zone for luminous WebGL particle "AUREVIA" text */}
      <div
        className="relative flex flex-col items-center justify-center w-full max-w-5xl px-6"
        style={{ paddingTop: 'clamp(145px, 24vh, 235px)' }}
      >
        <h1 className="sr-only">AUREVIA</h1>

        <div
          className={`flex flex-col items-center text-center transition-all duration-700 ease-out ${
            revealed && !exiting
              ? 'opacity-100 translate-y-0'
              : 'opacity-0 translate-y-4 pointer-events-none'
          }`}
        >
          <p className="font-display text-lg sm:text-2xl font-medium tracking-[-0.015em] text-slate-200">
            Untangle Your Mind,{' '}
            <span className="font-bold text-[#F5C451]">One Calm Step at a Time.</span>
          </p>

          <p className="mt-2.5 h-5 text-xs font-semibold tracking-[0.16em] uppercase text-sky-300/80">
            {ROTATING_SUBTITLES[subIdx]}
          </p>

          <button
            type="button"
            onClick={handleEnter}
            className="group relative mt-8 flex flex-col items-center gap-3 px-9 py-3 cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-[#F5C451] rounded-full"
          >
            <span className="text-xs font-bold tracking-[0.34em] text-[#F5C451] group-hover:text-white transition-colors">
              ENTER
            </span>
            <svg
              width="58"
              height="18"
              viewBox="0 0 58 18"
              fill="none"
              className="text-[#F5C451]/75 group-hover:text-white transition-colors animate-arc-breathe"
            >
              <path
                d="M4 3C16.5 14 41.5 14 54 3"
                stroke="currentColor"
                strokeWidth="1.75"
                strokeLinecap="round"
              />
              <path
                d="M25 11.5L29 15.5L33 11.5"
                stroke="currentColor"
                strokeWidth="1.5"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </svg>
          </button>
        </div>
      </div>

      <div className="pointer-events-none absolute bottom-6 inset-x-6 flex flex-col sm:flex-row items-center justify-between gap-2 text-[11px] text-slate-400">
        <span className="hidden sm:inline tracking-[0.16em] uppercase text-[#F5C451]/75">
          Move the honeycomb to lead the column
        </span>
        <span>
          Not a doctor or emergency service • India: <strong className="text-slate-200">112</strong> / Tele-MANAS <strong className="text-slate-200">14416</strong>
        </span>
      </div>
    </div>
  );
}

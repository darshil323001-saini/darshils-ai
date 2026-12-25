import { Download, Trash2, ShieldAlert, ArrowUpRight, Lock, Cpu } from 'lucide-react';
import { HELPLINES } from '../data/aureviaContent';
import type { WellnessTab } from '../types';

interface ClosingSectionProps {
  onExportData: () => void;
  onDeleteAllData: () => void;
  onOpenAnalytics: () => void;
  onNavigate: (sectionId: string, tab?: WellnessTab) => void;
}

export function ClosingSection({
  onExportData,
  onDeleteAllData,
  onOpenAnalytics,
  onNavigate,
}: ClosingSectionProps) {
  return (
    <section
      id="closing"
      className="relative flex min-h-screen w-full flex-col justify-between px-3.5 sm:px-8 pt-14 pb-[calc(7.5rem+env(safe-area-inset-bottom))] sm:pt-28 sm:pb-12"
    >
      <div className="mx-auto my-auto grid w-full max-w-7xl grid-cols-1 lg:grid-cols-12 items-center gap-7 sm:gap-12">
        <div className="lg:col-span-7 relative z-10 space-y-4 sm:space-y-6">
          <span className="inline-flex items-center gap-2 text-[10px] sm:text-[11px] font-bold tracking-[0.18em] sm:tracking-[0.22em] text-[#F5C451] uppercase">
            <span className="h-1.5 w-1.5 rounded-full bg-[#F5C451]" />
            FEATURE 10 • PRIVACY, SAFETY & HOW AUREVIA WORKS
          </span>

          <h2 className="font-display text-3xl sm:text-5xl md:text-6xl font-extrabold leading-[1.04] tracking-[-0.035em] text-white">
            Your mind matters.
            <br />
            Let’s understand
            <br />
            <span className="text-[#F5C451]">it together.</span>
          </h2>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2">
            <div className="rounded-2xl border border-white/10 bg-[#0E1626]/92 p-5 shadow-xl">
              <div className="flex items-center gap-2 text-[#F5C451]">
                <Lock className="h-4 w-4" />
                <h3 className="font-display text-sm font-bold text-white">Your Data & Controls</h3>
              </div>
              <ul className="mt-2.5 space-y-1.5 text-xs text-slate-300 leading-relaxed">
                <li>• <strong className="text-white">No account required:</strong> Use AUREVIA anonymously.</li>
                <li>• <strong className="text-white">Local storage only:</strong> Moods, habits & chats stay in your browser.</li>
                <li>• <strong className="text-white">Minimal anonymous telemetry:</strong> Only device type & session duration are counted — never chat text or mood contents.</li>
                <li>• <strong className="text-white">Full control:</strong> Export JSON or erase everything anytime.</li>
              </ul>
              <div className="mt-4 grid grid-cols-2 sm:flex sm:flex-wrap gap-2">
                <button
                  type="button"
                  onClick={onExportData}
                  className="inline-flex items-center justify-center gap-1.5 rounded-full border border-[#F5C451]/35 bg-[#F5C451]/12 px-3.5 py-2.5 sm:py-1.5 text-[11px] font-semibold text-[#F5C451] hover:bg-[#F5C451]/22 cursor-pointer"
                >
                  <Download className="h-3 w-3" />
                  Export JSON
                </button>
                <button
                  type="button"
                  onClick={onDeleteAllData}
                  className="inline-flex items-center justify-center gap-1.5 rounded-full border border-rose-500/40 bg-rose-500/12 px-3.5 py-2.5 sm:py-1.5 text-[11px] font-semibold text-rose-300 hover:bg-rose-500/22 cursor-pointer"
                >
                  <Trash2 className="h-3 w-3" />
                  Delete All
                </button>
              </div>
            </div>

            <div className="rounded-2xl border border-rose-500/35 bg-[#0E1626]/92 p-5 shadow-xl">
              <div className="flex items-center gap-2 text-rose-400">
                <ShieldAlert className="h-4 w-4" />
                <h3 className="font-display text-sm font-bold text-white">Urgent Support & Helplines</h3>
              </div>
              <p className="mt-2 text-[11px] text-slate-400 leading-relaxed">
                AUREVIA is a reflection companion inspired by CBT, ACT & mindfulness—not a medical tool.
              </p>
              <ul className="mt-2.5 space-y-1.5 text-[11px] sm:text-xs">
                {HELPLINES.map((h) => (
                  <li key={h.label} className="flex flex-wrap items-center justify-between gap-x-2 gap-y-0.5">
                    <span className="text-slate-400">{h.label}</span>
                    <strong className="tabular-nums text-white whitespace-nowrap">{h.value}</strong>
                  </li>
                ))}
              </ul>
              <a
                href="https://findahelpline.com"
                target="_blank"
                rel="noopener noreferrer"
                className="mt-3 inline-flex items-center gap-1 text-[11px] font-bold text-[#F5C451] hover:underline"
              >
                Global: findahelpline.com
                <ArrowUpRight className="h-3 w-3" />
              </a>
            </div>
          </div>

          {/* Transparent How AI Works strip */}
          <div className="flex items-start gap-3 rounded-2xl border border-sky-400/20 bg-sky-500/8 p-4 text-xs text-slate-300">
            <Cpu className="h-4 w-4 shrink-0 text-sky-300 mt-0.5" />
            <p className="leading-relaxed">
              <strong className="text-white">How AUREVIA Works:</strong> Chat & voice replies use your backend AI model (<code className="text-sky-300">/api/chat</code>). Breathe & Ground, Mood Check-In, Daily Habits, and Tesla Frequency Audio run <strong className="text-sky-300">100% offline</strong> directly inside your browser.
            </p>
          </div>
        </div>

        {/* Right: Luminous WebGL insect carrying the veined golden leaf */}
        <div className="lg:col-span-5 flex items-center justify-center">
          <div
            data-swarm-anchor="closing"
            className="relative h-[185px] sm:h-[310px] md:h-[400px] w-full max-w-[540px]"
            aria-hidden="true"
          />
        </div>
      </div>

      <footer className="relative z-10 mx-auto mt-10 sm:mt-16 flex w-full max-w-7xl flex-col sm:flex-row items-center justify-between gap-3 sm:gap-4 border-t border-white/10 pt-6 sm:pt-8 text-[11px] sm:text-xs text-slate-400">
        <div className="flex items-center gap-2.5 font-display font-extrabold tracking-[0.14em] text-white">
          <span className="h-2 w-2 rounded-full bg-[#F5C451]" />
          AUREVIA
        </div>
        <div className="text-center">Built for educational & personal wellness use • Not a clinical tool</div>
        <div className="flex items-center gap-5 pb-4 sm:pb-0 sm:pr-60">
          <button type="button" onClick={() => onNavigate('features')} className="hover:text-[#F5C451] cursor-pointer">
            Features
          </button>
          <button type="button" onClick={() => onNavigate('workflow')} className="hover:text-[#F5C451] cursor-pointer">
            Chat
          </button>
          <button type="button" onClick={() => onNavigate('showcase', 'frequency')} className="hover:text-[#F5C451] cursor-pointer">
            Frequency
          </button>
          <button type="button" onClick={onOpenAnalytics} className="hover:text-sky-300 cursor-pointer">
            Stats
          </button>
        </div>
      </footer>
    </section>
  );
}

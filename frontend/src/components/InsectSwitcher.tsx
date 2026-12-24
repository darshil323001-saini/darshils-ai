import type { InsectType } from '../types';
import { INSECT_OPTIONS } from '../data/aureviaContent';

interface InsectSwitcherProps {
  value: InsectType;
  onChange: (type: InsectType) => void;
}

export function InsectSwitcher({ value, onChange }: InsectSwitcherProps) {
  return (
    <div
      className="fixed bottom-5 right-5 z-40 max-w-[calc(100vw-2.5rem)]"
      role="group"
      aria-label="Swarm insect species selector"
    >
      <div className="flex items-center gap-0.5 overflow-x-auto rounded-full border border-[#F5C451]/25 bg-[#0E1626]/92 p-1 shadow-xl shadow-black/50 backdrop-blur-md">
        {INSECT_OPTIONS.map((opt) => {
          const active = value === opt.id;
          return (
            <button
              key={opt.id}
              type="button"
              onClick={() => onChange(opt.id)}
              aria-pressed={active}
              className={`relative whitespace-nowrap rounded-full px-3 sm:px-3.5 py-1.5 text-[11px] sm:text-xs font-semibold tracking-[-0.01em] transition-all duration-200 cursor-pointer ${
                active
                  ? 'bg-[#F5C451] text-[#070C17] shadow-sm shadow-[#F5C451]/35'
                  : 'text-slate-300 hover:text-white hover:bg-white/10'
              }`}
            >
              {opt.label}
            </button>
          );
        })}
      </div>
    </div>
  );
}

import type { Store } from '@prisma/client';
import { siEpicgames, siGogdotcom, siSteam } from 'simple-icons';

// Ícones de marca do simple-icons (CC0). A Amazon não tem ícone livre lá: usamos um monograma.
const BRAND: Record<Store, { bg: string; fg: string; path?: string; label: string }> = {
  STEAM: { bg: '#171d25', fg: '#ffffff', path: siSteam.path, label: 'Steam' },
  GOG: { bg: '#86328a', fg: '#ffffff', path: siGogdotcom.path, label: 'GOG' },
  EPIC: { bg: '#2a2a2a', fg: '#ffffff', path: siEpicgames.path, label: 'Epic Games' },
  AMAZON: { bg: '#ff9900', fg: '#1a1306', label: 'Amazon' },
};

export function storeLabel(store: Store) {
  return BRAND[store].label;
}

export function StoreLogo({ store, size = 24, className = '' }: { store: Store; size?: number; className?: string }) {
  const b = BRAND[store];
  const inner = Math.round(size * 0.62);
  return (
    <span
      role="img"
      aria-label={b.label}
      title={b.label}
      className={`inline-grid shrink-0 place-items-center rounded-[28%] ring-1 ring-white/15 ${className}`}
      style={{ width: size, height: size, background: b.bg, color: b.fg }}
    >
      {b.path ? (
        <svg viewBox="0 0 24 24" width={inner} height={inner} fill="currentColor" aria-hidden>
          <path d={b.path} />
        </svg>
      ) : (
        <span aria-hidden style={{ fontSize: size * 0.58, fontWeight: 800, lineHeight: 1 }}>
          a
        </span>
      )}
    </span>
  );
}

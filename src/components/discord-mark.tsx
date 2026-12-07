import { siDiscord } from 'simple-icons';

/** Logo do Discord (simple-icons, CC0), na cor do texto. */
export function DiscordMark({ size = 16, className = '' }: { size?: number; className?: string }) {
  return (
    <svg viewBox="0 0 24 24" width={size} height={size} fill="currentColor" aria-hidden className={`shrink-0 ${className}`}>
      <path d={siDiscord.path} />
    </svg>
  );
}

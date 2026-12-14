import type { SeasonId } from "@/data/seasonal";

// Enfeite sobre o logo: gorrinho no Natal, estrela dourada no Ano Novo.
export function LogoOrnament({ season, className = "" }: { season: SeasonId; className?: string }) {
  if (season === "natal") {
    return (
      <svg viewBox="0 0 44 36" aria-hidden="true" className={`pointer-events-none ${className}`}>
        <path
          d="M7 27c1.8-9.6 8.4-18.7 18.6-21.2 6.3-1.5 11.3 2.4 11.2 8.4-2.9-2.4-7.2-2.4-9.4 1.6L24.2 27Z"
          fill="#d63b4d"
        />
        <path d="M14.5 26.5c2.4-7.6 6.6-13.8 12.5-17.3-3.6 5-6 10.6-6.9 17.3Z" fill="#a82436" opacity="0.55" />
        <rect x="3.5" y="24" width="25" height="8" rx="4" fill="#f6f0e6" />
        <circle cx="37.4" cy="15" r="4.4" fill="#f6f0e6" />
      </svg>
    );
  }

  return (
    <svg viewBox="0 0 32 32" aria-hidden="true" className={`pointer-events-none ${className}`}>
      <path
        d="M16 2.5 18.9 12.6 29 16l-10.1 3.4L16 29.5l-2.9-10.1L3 16l10.1-3.4Z"
        fill="#f3d27a"
        stroke="#d7a948"
        strokeWidth="1"
        strokeLinejoin="round"
      />
      <circle cx="26" cy="6" r="1.6" fill="#fff4d6" />
      <circle cx="6.5" cy="25.5" r="1.2" fill="#fff4d6" />
    </svg>
  );
}

import type { SeasonId } from "@/data/seasonal";

// Pisca-pisca pendurado na borda do header. Três camadas repetidas na
// horizontal (fio + duas famílias de lâmpadas) piscam em fases diferentes;
// o desenho fica no CSS (.dna-lights), sem JavaScript.
export function FestiveLights({ season, className = "" }: { season: SeasonId; className?: string }) {
  return (
    <div aria-hidden="true" data-lights={season} className={`dna-lights pointer-events-none ${className}`}>
      <span className="dna-lights-wire" />
      <span className="dna-lights-a" />
      <span className="dna-lights-b" />
    </div>
  );
}

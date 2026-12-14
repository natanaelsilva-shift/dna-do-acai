"use client";

import { createContext, useContext, useMemo, type ReactNode } from "react";
import { buildSeason, type Season, type SeasonState } from "@/data/seasonal";

const SeasonContext = createContext<Season | null>(null);

// O servidor decide o tema pela data da requisição (ou pela pré-visualização
// `?festas=`) e o cliente só monta os textos. Sem tema, tudo volta ao normal.
export function SeasonProvider({ season, children }: { season: SeasonState | null; children: ReactNode }) {
  const id = season?.id;
  const year = season?.year;
  const value = useMemo(() => (id && year ? buildSeason({ id, year }) : null), [id, year]);
  return <SeasonContext.Provider value={value}>{children}</SeasonContext.Provider>;
}

/** Tema de festas ativo, ou null fora da temporada. */
export function useSeason() {
  return useContext(SeasonContext);
}

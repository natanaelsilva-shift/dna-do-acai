// Tema de festas da loja (Natal e Ano Novo). Liga e desliga sozinho pela data,
// no horário de São Paulo, e não altera catálogo, preços nem pedidos.
//
// Natal:    1º a 25 de dezembro
// Ano Novo: 26 de dezembro a 6 de janeiro (Dia de Reis)
//
// Para desligar antes da hora, troque SEASONAL_THEME_ENABLED para false.
// Para pré-visualizar: /?festas=natal, /?festas=ano-novo ou /?festas=off.

export const SEASONAL_THEME_ENABLED = true;

export type SeasonId = "natal" | "ano-novo";

export type SeasonState = {
  id: SeasonId;
  // Ano do Natal (o Réveillon de dezembro de 2026 para 2027 usa 2026).
  year: number;
};

export type SeasonIdea = {
  productId: string;
  title: string;
  text: string;
};

export type Season = SeasonState & {
  name: string;
  navLabel: string;
  eyebrow: string;
  heroLede: string;
  countdownTarget: number;
  countdownLabel: string;
  countdownDone: string;
  sectionEyebrow: string;
  sectionTitle: string;
  sectionLede: string;
  ideas: SeasonIdea[];
  favoritesTitle: string;
  combosLede: string;
  finalTitle: string;
  finalLede: string;
  finalCta: string;
  footerGreeting: string;
  successGreeting: string;
  metaTitle: string;
  metaDescription: string;
  // Aviso opcional de funcionamento nas datas especiais (24, 25, 31 e 1º).
  // Fica escondido enquanto for null. Ex.: "Dia 24 e 31 abrimos das 14h às 20h."
  holidayNotice: string | null;
};

// O Brasil não tem horário de verão desde 2019: São Paulo é sempre UTC-3.
const SAO_PAULO_OFFSET_MS = 3 * 60 * 60 * 1000;

function saoPauloDate(now: number) {
  const date = new Date(now - SAO_PAULO_OFFSET_MS);
  return { year: date.getUTCFullYear(), month: date.getUTCMonth() + 1, day: date.getUTCDate() };
}

/** Converte uma data/hora de São Paulo em timestamp. */
export function saoPauloTime(year: number, month: number, day: number, hour = 0) {
  return Date.UTC(year, month - 1, day, hour) + SAO_PAULO_OFFSET_MS;
}

/** Qual tema vale agora, pela data de São Paulo. */
export function getSeasonForDate(now: number): SeasonState | null {
  const { year, month, day } = saoPauloDate(now);
  if (month === 12 && day <= 25) return { id: "natal", year };
  if (month === 12) return { id: "ano-novo", year };
  if (month === 1 && day <= 6) return { id: "ano-novo", year: year - 1 };
  return null;
}

/**
 * Resolve o tema da página: respeita a chave geral e a pré-visualização
 * `?festas=`. A pré-visualização usa o próximo Natal/Réveillon como referência.
 */
export function resolveSeason(now: number, preview?: string | string[] | null): SeasonState | null {
  const value = Array.isArray(preview) ? preview[0] : preview;
  if (value === "off") return null;
  if (value === "natal" || value === "ano-novo") {
    const current = getSeasonForDate(now);
    if (current?.id === value) return current;
    const { year, month } = saoPauloDate(now);
    // Em janeiro o Réveillon de referência é o que acabou de passar.
    return { id: value, year: value === "ano-novo" && month === 1 ? year - 1 : year };
  }
  return SEASONAL_THEME_ENABLED ? getSeasonForDate(now) : null;
}

export function isSeasonId(value: unknown): value is SeasonId {
  return value === "natal" || value === "ano-novo";
}

/** Textos e datas do tema. Os produtos são indicados só pelo ID do catálogo. */
export function buildSeason(state: SeasonState): Season {
  const nextYear = state.year + 1;

  if (state.id === "natal") {
    return {
      ...state,
      name: "Natal DNA",
      navLabel: "Natal",
      eyebrow: "Natal DNA do Açaí",
      heroLede: "No calor do Natal, monte o copo da ceia, da família ou só seu.",
      countdownTarget: saoPauloTime(state.year, 12, 25),
      countdownLabel: "pro Natal",
      countdownDone: "Feliz Natal! Hoje é dia de açaí.",
      sectionEyebrow: "Natal DNA",
      sectionTitle: "Natal com açaí? Combina.",
      sectionLede:
        "Dezembro no Brasil é calor, família reunida e mesa cheia. A gente cuida da sobremesa gelada.",
      ideas: [
        {
          productId: "combo-triplo-supremo",
          title: "Pra ceia em família",
          text: "Três copões de 500ml: dois montados do jeito de cada um e um puro.",
        },
        {
          productId: "dna-extra-supremo-700ml",
          title: "Pro calor de dezembro",
          text: "O copão de 700ml com até 5 complementos. Natal brasileiro pede gelado.",
        },
        {
          productId: "combo-supremo-dna",
          title: "Pra dividir a dois",
          text: "Dois copos de 500ml, cada um montado do seu jeito.",
        },
      ],
      favoritesTitle: "Os favoritos do Natal.",
      combosLede: "Dois ou três copos no mesmo pedido, cada um do seu jeito. Perfeito pra reunir a família.",
      finalTitle: "Feliz Natal com açaí.",
      finalLede: "Monte agora o seu DNA e deixe a sobremesa da ceia com a gente.",
      finalCta: "Quero meu açaí de Natal",
      footerGreeting: "Boas festas da família DNA do Açaí!",
      successGreeting: "Feliz Natal! Obrigado por escolher a DNA do Açaí.",
      metaTitle: "DNA do Açaí | Natal do seu jeito",
      metaDescription:
        "Natal com açaí: monte seu copo, peça combos pra família e receba açaí cremoso da DNA do Açaí.",
      holidayNotice: null,
    };
  }

  return {
    ...state,
    name: "Réveillon DNA",
    navLabel: "Ano Novo",
    eyebrow: `Feliz ${nextYear} · DNA do Açaí`,
    heroLede: `Comece ${nextYear} do seu jeito: monte o seu e brinde com açaí.`,
    countdownTarget: saoPauloTime(nextYear, 1, 1),
    countdownLabel: `pra ${nextYear}`,
    countdownDone: `Feliz ${nextYear}! Que o ano venha do seu jeito.`,
    sectionEyebrow: "Réveillon DNA",
    sectionTitle: `${nextYear} começa gelado.`,
    sectionLede: "Virada com a galera, praia, piscina ou sofá: o açaí acompanha a festa.",
    ideas: [
      {
        productId: "combo-triplo-supremo",
        title: "Pra virada com a galera",
        text: "Três copões de 500ml: dois montados e um puro pra quem gosta raiz.",
      },
      {
        productId: "dna-extra-supremo-700ml",
        title: `O primeiro açaí de ${nextYear}`,
        text: "Comece o ano com o copão de 700ml e até 5 complementos.",
      },
      {
        productId: "combo-supremo-dna",
        title: "Pra brindar a dois",
        text: "Dois copos de 500ml, cada um montado do seu jeito.",
      },
    ],
    favoritesTitle: "Os favoritos da virada.",
    combosLede: "Dois ou três copos no mesmo pedido, cada um do seu jeito. Ideal pra virada com a galera.",
    finalTitle: `Que ${nextYear} venha do seu jeito.`,
    finalLede: "Monte agora o seu DNA e comece o ano com o pé direito (e um copão na mão).",
    finalCta: "Quero meu açaí",
    footerGreeting: `Feliz ${nextYear}! Obrigado por fazer parte da família DNA do Açaí.`,
    successGreeting: `Feliz ${nextYear}! Obrigado por escolher a DNA do Açaí.`,
    metaTitle: `DNA do Açaí | Feliz ${nextYear} do seu jeito`,
    metaDescription:
      "Réveillon com açaí: combos pra galera, copões de 700ml e açaí cremoso montado do seu jeito na DNA do Açaí.",
    holidayNotice: null,
  };
}

export type Countdown = { done: boolean; days: number; hours: number; minutes: number };

export function getCountdown(target: number, now: number): Countdown {
  const remaining = target - now;
  if (remaining <= 0) return { done: true, days: 0, hours: 0, minutes: 0 };
  const totalMinutes = Math.ceil(remaining / 60_000);
  return {
    done: false,
    days: Math.floor(totalMinutes / 1440),
    hours: Math.floor((totalMinutes % 1440) / 60),
    minutes: totalMinutes % 60,
  };
}

/** "Faltam 10 dias pro Natal", "Faltam 5 horas pro Natal" ou a mensagem final. */
export function formatCountdown(season: Season, now: number) {
  const left = getCountdown(season.countdownTarget, now);
  if (left.done) return season.countdownDone;
  if (left.days >= 2) return `Faltam ${left.days} dias ${season.countdownLabel}`;
  if (left.days === 1) return `Falta 1 dia ${season.countdownLabel}`;
  if (left.hours >= 1) return `Faltam ${left.hours}h${left.minutes ? String(left.minutes).padStart(2, "0") : ""} ${season.countdownLabel}`;
  return `Faltam ${Math.max(1, left.minutes)} min ${season.countdownLabel}`;
}

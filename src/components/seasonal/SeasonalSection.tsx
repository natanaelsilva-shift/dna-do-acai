"use client";

import type { Product } from "@/data/menu";
import { getCountdown, type Season, type SeasonId } from "@/data/seasonal";
import { useCustomizer } from "@/components/builder/CustomizerProvider";
import { ProductArt } from "@/components/product/ProductArt";
import { SeasonalParticles } from "@/components/seasonal/SeasonalParticles";
import { useSeason } from "@/components/seasonal/SeasonProvider";
import { usePromotionClock } from "@/components/store/PromotionProvider";
import { useStore } from "@/components/store/StoreProvider";
import { getEffectivePrice } from "@/lib/catalog/pricing";
import { isComboProduct } from "@/lib/catalog/customization";
import { formatCurrency } from "@/lib/format/currency";

// Vitrine das festas: contagem regressiva e sugestões de pedido que apontam
// para produtos que já existem no catálogo (preço e regras vêm de lá). Produto
// desativado ou removido no painel some daqui automaticamente.
export function SeasonalSection() {
  const season = useSeason();
  const { products } = useStore();
  const { addProduct } = useCustomizer();
  const { now } = usePromotionClock();

  if (!season) return null;

  const ideas = season.ideas
    .map((idea) => ({ idea, product: products.find((item) => item.id === idea.productId && item.active !== false) }))
    .filter((entry): entry is { idea: (typeof season.ideas)[number]; product: Product } => Boolean(entry.product));

  return (
    <section
      id="festas"
      aria-labelledby="festas-title"
      data-season={season.id}
      className="dna-festive relative isolate overflow-hidden py-section"
    >
      <SeasonalParticles season={season.id} density={0.7} className="absolute inset-0 -z-10 size-full" />

      <div className="dna-shell">
        <div className="grid gap-10 lg:grid-cols-[minmax(0,1.15fr)_minmax(0,0.85fr)] lg:items-end lg:gap-16">
          <header>
            <p className="dna-festive-eyebrow">
              <Sparkle className="size-3.5" />
              {season.sectionEyebrow}
            </p>
            <h2 id="festas-title" className="dna-display mt-5 text-[clamp(3rem,9vw,8rem)] uppercase">
              {season.sectionTitle}
            </h2>
            <p className="dna-lede mt-5 text-dna-cream/75">{season.sectionLede}</p>
            {season.holidayNotice ? (
              <p className="mt-6 w-fit rounded-[var(--radius-field)] border border-dna-gold/30 bg-dna-gold/10 px-4 py-3 text-sm font-semibold text-[#f3d27a]">
                {season.holidayNotice}
              </p>
            ) : null}
          </header>

          <SeasonCountdown season={season} now={now} />
        </div>

        {ideas.length > 0 ? (
          <ul className="mt-12 grid gap-x-6 gap-y-4 sm:grid-cols-2 lg:mt-16 lg:grid-cols-3">
            {ideas.map(({ idea, product }) => {
              const combo = isComboProduct(product);
              return (
                <li key={idea.productId} className="flex h-full flex-col pt-14">
                  <article className="dna-card dna-gift group flex flex-1 flex-col transition-transform duration-500 ease-[var(--ease-dna)] hover:-translate-y-1">
                    <CardOrnament season={season.id} />
                    <div className="pointer-events-none relative -mt-14 h-64 shrink-0 transition-transform duration-500 ease-[var(--ease-dna)] group-hover:-translate-y-2 group-hover:scale-[1.03] motion-reduce:transform-none">
                      <ProductArt product={product} className="relative h-full" />
                    </div>
                    <div className="flex flex-1 flex-col p-5 pt-4 sm:p-6 sm:pt-5">
                      <p className="text-sm font-semibold text-[#f3d27a]">{idea.title}</p>
                      <h3 className="dna-title mt-1 text-2xl">{product.name}</h3>
                      <p className="mt-2 text-[0.95rem] leading-relaxed text-dna-cream/70">{idea.text}</p>
                      <div className="mt-auto flex items-end justify-between gap-3 pt-6">
                        <p className="dna-price text-2xl">{formatCurrency(getEffectivePrice(product, now))}</p>
                        <button
                          type="button"
                          onClick={() => addProduct(product)}
                          aria-label={`${combo ? "Montar" : "Personalizar"} ${product.name}`}
                          className="dna-btn dna-btn-cream shrink-0"
                        >
                          {combo ? "Montar combo" : "Personalizar"}
                        </button>
                      </div>
                    </div>
                  </article>
                </li>
              );
            })}
          </ul>
        ) : null}
      </div>
    </section>
  );
}

function SeasonCountdown({ season, now }: { season: Season; now: number }) {
  const left = getCountdown(season.countdownTarget, now);

  if (left.done) {
    return (
      <p className="dna-countdown-done dna-title text-[clamp(1.8rem,3.4vw,2.8rem)]">
        {season.countdownDone}
      </p>
    );
  }

  const units = [
    { value: left.days, label: left.days === 1 ? "dia" : "dias" },
    { value: left.hours, label: left.hours === 1 ? "hora" : "horas" },
    { value: left.minutes, label: "min" },
  ];

  return (
    <div className="dna-countdown" role="group" aria-label={`Contagem regressiva ${season.countdownLabel}`}>
      <p className="text-sm font-semibold uppercase tracking-[0.12em] text-dna-cream/60">
        Contagem {season.countdownLabel}
      </p>
      <ol className="mt-4 grid grid-cols-3 gap-3">
        {units.map((unit) => (
          <li key={unit.label} className="dna-countdown-cell">
            <span className="dna-price block text-[clamp(2.4rem,6vw,3.6rem)] leading-none">
              {String(unit.value).padStart(2, "0")}
            </span>
            <span className="mt-2 block text-sm text-dna-cream/65">{unit.label}</span>
          </li>
        ))}
      </ol>
    </div>
  );
}

function CardOrnament({ season }: { season: SeasonId }) {
  if (season === "natal") {
    return (
      <svg viewBox="0 0 64 50" aria-hidden="true" className="dna-gift-ornament">
        <path d="M30 25 19 46l6-2 3 5 4-22Z" fill="#a82436" />
        <path d="M34 25 45 46l-6-2-3 5-4-22Z" fill="#a82436" />
        <path d="M32 23C22 6 5 6 7.5 18.5 9 26 22 27 32 23Z" fill="#d63b4d" />
        <path d="M32 23C42 6 59 6 56.5 18.5 55 26 42 27 32 23Z" fill="#d63b4d" />
        <path d="M29 20c-6-7-14-9-16-4" fill="none" stroke="#f08a96" strokeWidth="2" strokeLinecap="round" opacity="0.7" />
        <path d="M35 20c6-7 14-9 16-4" fill="none" stroke="#f08a96" strokeWidth="2" strokeLinecap="round" opacity="0.7" />
        <ellipse cx="32" cy="23.5" rx="5.5" ry="5" fill="#b52a3c" />
      </svg>
    );
  }

  return <Sparkle className="dna-gift-ornament dna-gift-ornament-star" />;
}

function Sparkle({ className = "" }: { className?: string }) {
  return (
    <svg viewBox="0 0 32 32" aria-hidden="true" className={className}>
      <path d="M16 1.5 19.2 12.8 30.5 16l-11.3 3.2L16 30.5l-3.2-11.3L1.5 16l11.3-3.2Z" fill="currentColor" />
    </svg>
  );
}

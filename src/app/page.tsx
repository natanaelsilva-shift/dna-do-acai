import type { Metadata } from "next";
import { connection } from "next/server";
import { SiteFooter } from "@/components/footer/SiteFooter";
import { AcaiExperience } from "@/components/acai-experience/AcaiExperience";
import { SiteHeader } from "@/components/navigation/SiteHeader";
import { SeasonProvider } from "@/components/seasonal/SeasonProvider";
import { SeasonalSection } from "@/components/seasonal/SeasonalSection";
import { StoreOverlays } from "@/components/store/StoreOverlays";
import { StoreProvider } from "@/components/store/StoreProvider";
import { buildSeason, resolveSeason } from "@/data/seasonal";
import { baseOpenGraph, baseTwitter } from "@/data/site";
import { getStoreStatus } from "@/lib/store-status/server";
import { BrandSection } from "@/sections/BrandSection";
import { DnaWave } from "@/sections/DnaWave";
import { FinalCta } from "@/sections/FinalCta";
import { MenuSection } from "@/sections/MenuSection";
import { MonteSection } from "@/sections/MonteSection";

export const dynamic = "force-dynamic";

type HomeProps = { searchParams: Promise<Record<string, string | string[] | undefined>> };

async function getRequestTime() {
  await connection();
  return Date.now();
}

// Tema de festas pela data de São Paulo; `?festas=natal|ano-novo|off` pré-visualiza.
async function getSeason(searchParams: HomeProps["searchParams"]) {
  const [now, params] = await Promise.all([getRequestTime(), searchParams]);
  return resolveSeason(now, params.festas);
}

export async function generateMetadata({ searchParams }: HomeProps): Promise<Metadata> {
  const season = await getSeason(searchParams);
  if (!season) return {};
  const { metaTitle: title, metaDescription: description } = buildSeason(season);
  return {
    title,
    description,
    openGraph: { ...baseOpenGraph, title, description },
    twitter: { ...baseTwitter, title, description },
  };
}

// Esconde a cena da intro antes do primeiro paint (só quando há movimento).
const introPendingScript =
  "try{if(!matchMedia('(prefers-reduced-motion: reduce)').matches){document.documentElement.classList.add('dna-intro-pending')}}catch(e){}";

// Dados estruturados só com informações confirmadas da loja (sem endereço ou
// horário de fechamento, que não estão cadastrados).
const storeJsonLd = {
  "@context": "https://schema.org",
  "@type": "FoodEstablishment",
  name: "DNA do Açaí",
  slogan: "Açaí de verdade, do seu jeito.",
  url: "https://dnadoacai.com.br",
  image: "https://dnadoacai.com.br/images/og-dna-acai.png",
  logo: "https://dnadoacai.com.br/images/logo-dna-acai.png",
  telephone: "+55 62 99110-2715",
  servesCuisine: ["Açaí"],
  hasMenu: "https://dnadoacai.com.br/#cardapio",
  sameAs: ["https://www.instagram.com/dnadoacai/"],
};

export default async function Home({ searchParams }: HomeProps) {
  const [initialStoreStatus, season] = await Promise.all([
    getStoreStatus().catch(() => undefined),
    getSeason(searchParams),
  ]);

  return (
    <SeasonProvider season={season}>
      <StoreProvider initialStoreStatus={initialStoreStatus}>
        <main className="dna-store min-h-screen overflow-x-clip" data-season={season?.id}>
          <script dangerouslySetInnerHTML={{ __html: introPendingScript }} />
          <script
            type="application/ld+json"
            dangerouslySetInnerHTML={{ __html: JSON.stringify(storeJsonLd) }}
          />
          <SiteHeader />
          <AcaiExperience />
          <DnaWave className="z-30 -mt-[42svh] lg:-mt-[56svh]" />
          <MonteSection />
          <SeasonalSection />
          <MenuSection />
          <BrandSection />
          <FinalCta season={season} />
          <SiteFooter season={season} />
          <StoreOverlays />
        </main>
      </StoreProvider>
    </SeasonProvider>
  );
}

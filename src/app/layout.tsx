import type { Metadata, Viewport } from "next";
import { Bricolage_Grotesque } from "next/font/google";
import "./globals.css";
import { PromotionProvider } from "@/components/store/PromotionProvider";
import { connection } from "next/server";
import { baseOpenGraph, baseTwitter, siteDescription, siteTitle, socialImage } from "@/data/site";

async function getRequestTime() {
  await connection();
  return Date.now();
}

// Uma família variável com dois papéis: títulos pesados e condensados (wdth)
// e texto corrido na largura normal. Aplicada só na loja via
// `.dna-store`; o painel admin mantém a fonte do sistema.
const bricolage = Bricolage_Grotesque({
  subsets: ["latin"],
  // Sem o eixo opsz: a fonte cai de ~128 KB para ~76 KB (latin) e o
  // condensado dos títulos (wdth) continua igual.
  axes: ["wdth"],
  display: "swap",
  variable: "--font-bricolage",
});

const siteUrl =
  process.env.NEXT_PUBLIC_SITE_URL ??
  (process.env.VERCEL_URL
    ? `https://${process.env.VERCEL_URL}`
    : "http://localhost:3000");

const title = siteTitle;
const description = siteDescription;

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl),
  applicationName: "DNA do Açaí",
  title,
  description,
  manifest: "/manifest.json",
  icons: {
    icon: [
      { url: "/favicon.ico", sizes: "any" },
      { url: "/icons/icon-192.png", sizes: "192x192", type: "image/png" },
      { url: "/icons/icon-512.png", sizes: "512x512", type: "image/png" },
    ],
    shortcut: "/favicon.ico",
    apple: [
      { url: "/apple-touch-icon.png", sizes: "180x180", type: "image/png" },
    ],
  },
  appleWebApp: {
    capable: true,
    title: "DNA do Açaí",
    statusBarStyle: "black-translucent",
  },
  openGraph: { ...baseOpenGraph, title, description },
  twitter: { ...baseTwitter, title, description },
  other: {
    "whatsapp:image": socialImage,
    "instagram:image": socialImage,
    "facebook:image": socialImage,
  },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: "#1a0a1f",
};

export default async function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const initialNow = await getRequestTime();
  return (
    <html lang="pt-BR" className={bricolage.variable} suppressHydrationWarning>
      <body><PromotionProvider initialNow={initialNow}>{children}</PromotionProvider></body>
    </html>
  );
}

// Textos e imagem de compartilhamento da loja, usados pelo layout e pela
// página (que troca título e descrição durante o tema de festas).

export const siteTitle = "DNA do Açaí | Açaí de verdade, do seu jeito";
export const siteDescription =
  "Monte seu pedido na DNA do Açaí e aproveite copos bem servidos, açaí cremoso e combinações caprichadas.";
export const socialImage = "/images/og-dna-acai.png";

export const baseOpenGraph = {
  siteName: "DNA do Açaí",
  locale: "pt_BR",
  type: "website" as const,
  images: [
    {
      url: socialImage,
      width: 1200,
      height: 630,
      alt: "Logo da DNA do Açaí",
    },
  ],
};

export const baseTwitter = {
  card: "summary_large_image" as const,
  images: [socialImage],
};

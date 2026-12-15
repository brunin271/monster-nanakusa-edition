import type { Metadata, Viewport } from "next";
import { Archivo, Geist_Mono, Instrument_Serif } from "next/font/google";

import { SmoothScroll } from "@/components/effects/SmoothScroll";
import { PackProvider } from "@/components/catalog/PackProvider";
import { SITE } from "@/data/site";

import "./globals.css";

/* Display e texto — Archivo variável com eixo de largura: expandida e pesada
   nos títulos (o "grito" da Monster), normal no texto corrido. */
const archivo = Archivo({
  subsets: ["latin", "latin-ext"],
  axes: ["wdth"],
  display: "swap",
  variable: "--ff-archivo",
});

/* Acento editorial — Instrument Serif itálica: a parte "noite" da marca. */
const serif = Instrument_Serif({
  subsets: ["latin", "latin-ext"],
  weight: "400",
  style: ["normal", "italic"],
  display: "swap",
  variable: "--ff-serif",
});

/* Números e rótulos técnicos — Geist Mono. */
const mono = Geist_Mono({
  subsets: ["latin", "latin-ext"],
  display: "swap",
  variable: "--ff-mono",
});

export const metadata: Metadata = {
  title: "Monster Energy × Nazuna — Edição Nanakusa",
  description:
    "Unleash the Night: os sabores Monster Energy saindo da mão da Nazuna Nanakusa. Zero Ultra, Original, Ultra, Juice, Rehab, Java e as novidades 2025–26 num catálogo interativo.",
  openGraph: {
    title: SITE.name,
    description: "Fique acordado. A noite é sua.",
    images: ["/images/hero/nazuna.webp"],
    locale: "pt_BR",
    type: "website",
  },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: "#07050b",
  viewportFit: "cover",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="pt-BR" className={`${archivo.variable} ${serif.variable} ${mono.variable}`}>
      {/* extensões do navegador injetam atributos no body */}
      <body suppressHydrationWarning>
        <SmoothScroll />
        <PackProvider>{children}</PackProvider>
      </body>
    </html>
  );
}

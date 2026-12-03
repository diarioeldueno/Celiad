import type { Metadata } from "next";
import { Inter, Playfair_Display } from "next/font/google";
import type { ReactNode } from "react";
import { getSiteUrl } from "@/lib/site-url";
import "./globals.css";

const inter = Inter({
  variable: "--font-inter",
  subsets: ["latin"],
  display: "swap",
});

const playfair = Playfair_Display({
  variable: "--font-playfair",
  subsets: ["latin"],
  display: "swap",
});

const siteUrl = getSiteUrl();
const siteDescription =
  "Noticias de política, economía, internacional, deportes, sociedad, cultura, educación, salud, tecnología, ciencia e informes especiales. Opinión y periodismo independiente desde Buenos Aires.";
const googleVerification = process.env.GOOGLE_SITE_VERIFICATION?.trim();

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl),
  title: {
    default: "Celiad | Noticias de Argentina y el mundo",
    template: "%s | Celiad",
  },
  description: siteDescription,
  applicationName: "Celiad",
  openGraph: {
    type: "website",
    locale: "es_AR",
    siteName: "Celiad",
    title: "Celiad | Noticias de Argentina y el mundo",
    description: siteDescription,
    images: [
      {
        url: "/images/hero-congreso.jpg",
        alt: "Celiad, periodismo independiente desde Buenos Aires",
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: "Celiad | Noticias de Argentina y el mundo",
    description: siteDescription,
    images: ["/images/hero-congreso.jpg"],
  },
  // Pegá el código de Google Search Console en GOOGLE_SITE_VERIFICATION
  // (.env.local o variables de entorno de Vercel) y este bloque lo publica.
  ...(googleVerification
    ? { verification: { google: googleVerification } }
    : {}),
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html
      lang="es"
      data-scroll-behavior="smooth"
      className={`${inter.variable} ${playfair.variable} h-full antialiased`}
    >
      <body className="flex min-h-full flex-col bg-paper text-ink">
        {children}
      </body>
    </html>
  );
}

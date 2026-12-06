import type { Metadata } from "next";
import { Inter, Playfair_Display } from "next/font/google";
import type { ReactNode } from "react";
import { getSiteUrl } from "@/lib/site-url";
import { SOCIAL_LINKS } from "@/lib/site-config";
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
    default: "CELIAD | Noticias de Argentina y el mundo",
    template: "%s | CELIAD",
  },
  description: siteDescription,
  applicationName: "CELIAD",
  icons: {
    icon: [
      // icon.png se genera desde logo-celiad.png y conserva el fondo
      // transparente para que se vea limpio en la pestaña del navegador.
      { url: "/icon.png", type: "image/png", sizes: "512x512" },
      {
        url: "/logo-celiad.png",
        type: "image/png",
        sizes: "1024x1024",
      },
    ],
    shortcut: "/icon.png",
    apple: [{ url: "/icon.png", type: "image/png", sizes: "512x512" }],
  },
  openGraph: {
    type: "website",
    locale: "es_AR",
    siteName: "CELIAD",
    title: "CELIAD | Noticias de Argentina y el mundo",
    description: siteDescription,
    images: [
      {
        url: "/logo-celiad.png",
        width: 1024,
        height: 1024,
        alt: "CELIAD, periodismo independiente desde Buenos Aires",
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: "CELIAD | Noticias de Argentina y el mundo",
    description: siteDescription,
    images: ["/logo-celiad.png"],
  },
  // Pegá el código de Google Search Console en GOOGLE_SITE_VERIFICATION
  // (.env.local o variables de entorno de Vercel) y este bloque lo publica.
  ...(googleVerification
    ? { verification: { google: googleVerification } }
    : {}),
};

const organizationJsonLd = {
  "@context": "https://schema.org",
  "@type": "NewsMediaOrganization",
  "@id": `${siteUrl}/#organization`,
  name: "CELIAD",
  alternateName: "Celiad",
  url: siteUrl,
  description: siteDescription,
  logo: {
    "@type": "ImageObject",
    "@id": `${siteUrl}/#logo`,
    url: `${siteUrl}/logo-celiad.png`,
    contentUrl: `${siteUrl}/logo-celiad.png`,
    width: 1024,
    height: 1024,
    caption: "CELIAD",
  },
  image: `${siteUrl}/logo-celiad.png`,
  sameAs: [SOCIAL_LINKS.x, SOCIAL_LINKS.instagram],
  publishingPrinciples: `${siteUrl}/quienes-somos`,
  ethicsPolicy: `${siteUrl}/quienes-somos`,
  masthead: `${siteUrl}/equipo`,
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html
      lang="es"
      data-scroll-behavior="smooth"
      className={`${inter.variable} ${playfair.variable} h-full antialiased`}
    >
      <body className="flex min-h-full flex-col bg-paper text-ink">
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{
            __html: JSON.stringify(organizationJsonLd).replace(
              /</g,
              "\\u003c",
            ),
          }}
        />
        {children}
      </body>
    </html>
  );
}

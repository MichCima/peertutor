import type { Metadata, Viewport } from "next";
import { Bricolage_Grotesque, Geist } from "next/font/google";
import type { ReactNode } from "react";
import { SiteFooter } from "@/components/site-footer";
import { SiteHeader } from "@/components/site-header";
import "./globals.css";

const body = Geist({ variable: "--font-body", subsets: ["latin"] });
const display = Bricolage_Grotesque({
  variable: "--font-display-face",
  subsets: ["latin"],
  weight: ["600", "700", "800"],
});

const description =
  "Ripasso è il tutoring tra studenti universitari: prepara l'esame con chi l'ha appena passato. Scegli un orario, paga in sicurezza, ricevi conferma e promemoria in automatico.";

export const metadata: Metadata = {
  metadataBase: new URL(process.env.APP_URL || "http://localhost:3000"),
  title: {
    default: "Ripasso — Prepara l'esame con chi l'ha appena passato",
    template: "%s · Ripasso",
  },
  description,
  applicationName: "Ripasso",
  openGraph: {
    type: "website",
    locale: "it_IT",
    siteName: "Ripasso",
    title: "Ripasso — Prepara l'esame con chi l'ha appena passato",
    description,
  },
  twitter: { card: "summary_large_image" },
};

export const viewport: Viewport = {
  themeColor: "#faf7f0",
  width: "device-width",
  initialScale: 1,
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="it" className={`${body.variable} ${display.variable}`}>
      <body className="flex min-h-dvh flex-col">
        <a
          href="#contenuto"
          className="btn btn-primary sr-only focus:not-sr-only focus:absolute focus:top-2 focus:left-2 focus:z-50"
        >
          Vai al contenuto
        </a>
        <SiteHeader />
        <main id="contenuto" className="flex-1">
          {children}
        </main>
        <SiteFooter />
      </body>
    </html>
  );
}

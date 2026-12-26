import type { Metadata } from "next";
import { Manrope, Playfair_Display } from "next/font/google";
import { Analytics } from "@vercel/analytics/react";
import { SpeedInsights } from "@vercel/speed-insights/next";
import "./globals.css";
import { ScrollProvider } from "@/components/motion/ScrollProvider";
import { CursorLoader } from "@/components/motion/CursorLoader";
import { CompareBar } from "@/components/CompareBar";
import { FloatingContact } from "@/components/FloatingContact";
import { CookieConsent } from "@/components/CookieConsent";
import { ScrollProgress } from "@/components/ScrollProgress";
import { FavoritesProvider } from "@/lib/favorites";
import { CompareProvider } from "@/lib/compare";
import { CurrencyProvider } from "@/lib/currency";
import { ToastProvider } from "@/lib/toast";
import { SITE_URL } from "@/lib/site";
import { sceneOg } from "@/lib/scenes";

const manrope = Manrope({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-manrope",
  display: "swap",
});

const playfair = Playfair_Display({
  subsets: ["latin"],
  weight: ["500", "600", "700"],
  variable: "--font-playfair",
  display: "swap",
});

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: "Tner — Build Your Future, One Property at a Time",
  description:
    "Concept website for a real-estate agency in Armenia, by Vardan Sahakyan. Search sample homes to buy or rent in Yerevan, Dilijan, Sevan and Gyumri.",
  openGraph: {
    type: "website",
    siteName: "Tner",
    locale: "en_US",
    url: "./", // the page's own address, not the home page's
    images: [sceneOg("villa")],
  },
  twitter: {
    card: "summary_large_image",
    images: [sceneOg("villa")],
  },
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  // Runs before paint: sets the theme class (no flash of the wrong theme) and, until the visitor
  // has answered it, the class that shows the storage notice.
  const themeScript = `(function(){try{var t=localStorage.getItem('theme');var m=window.matchMedia('(prefers-color-scheme: dark)').matches;if(t==='dark'||(t!=='light'&&m)){document.documentElement.classList.add('dark');}if(!localStorage.getItem('tner:cookie')){document.documentElement.classList.add('cookie-ask');}}catch(e){}})();`;

  return (
    <html lang="en" className={`${manrope.variable} ${playfair.variable}`} suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeScript }} />
      </head>
      <body>
        <a href="#main-content" className="skip-link">Skip to content</a>
        <CookieConsent />
        <ScrollProgress />
        <FavoritesProvider>
          <CompareProvider>
            <CurrencyProvider>
              <ToastProvider>
                <ScrollProvider>{children}</ScrollProvider>
                <CompareBar />
                <FloatingContact />
                <CursorLoader />
              </ToastProvider>
            </CurrencyProvider>
          </CompareProvider>
        </FavoritesProvider>
        <Analytics />
        <SpeedInsights />
      </body>
    </html>
  );
}

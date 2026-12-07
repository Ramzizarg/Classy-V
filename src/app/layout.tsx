import type { Metadata, Viewport } from "next";
import { Gelasio, Instrument_Serif } from "next/font/google";
import { StoreProvider } from "@/components/StoreProvider";
import { StoreShell } from "@/components/StoreShell";
import { DeferredChrome } from "@/components/DeferredChrome";
import { SiteBackground } from "@/components/SiteBackground";
import { SiteEntryGate } from "@/components/SiteEntryGate";
import { SiteLoadSplash } from "@/components/SiteLoadSplash";
import { SiteIntroVideo } from "@/components/SiteIntroVideo";
import { InAppScrollFix } from "@/components/InAppScrollFix";
import { ScrollToTop } from "@/components/ScrollToTop";
import { ProductPageThemeSync } from "@/components/ProductPageThemeSync";
import { SiteThemeSync } from "@/components/SiteThemeSync";
import { MetaPixel } from "@/components/MetaPixel";
import { META_PIXEL_BOOT_SCRIPT, META_PIXEL_ID } from "@/lib/metaPixel";
import { getHomeContentServer } from "@/lib/homeContent";
import { getShippingRate } from "@/lib/shipping.server";
import { jsonLdHtml } from "@/lib/jsonLd";
import { SITE } from "@/lib/site";
import { SITE_THEME_BOOT_SCRIPT } from "@/lib/siteTheme";
import "./globals.css";

const gelasio = Gelasio({
  subsets: ["latin"],
  weight: ["400", "600", "700"],
  style: ["normal", "italic"],
  variable: "--font-gelasio",
  display: "swap",
  preload: true,
  adjustFontFallback: true,
});

/** Editorial italic serif — matches illicitbloc product titles. */
const instrumentSerif = Instrument_Serif({
  subsets: ["latin"],
  weight: "400",
  style: ["normal", "italic"],
  variable: "--font-instrument",
  display: "swap",
  /* Don’t compete with LCP — Gelasio is the primary UI face. */
  preload: false,
  adjustFontFallback: true,
});

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  maximumScale: 1,
  userScalable: false,
  viewportFit: "cover",
  themeColor: "#ffffff",
  colorScheme: "light",
};

export const metadata: Metadata = {
  metadataBase: new URL(SITE.url),
  applicationName: SITE.name,
  title: {
    default: SITE.title,
    template: `%s | ${SITE.name}`,
  },
  description: SITE.description,
  keywords: [
    "CLASSY V",
    "streetwear Tunisia",
    "hoodie",
    "cropped hoodie",
    "N4E",
    "not for everyone",
  ],
  authors: [{ name: SITE.name, url: SITE.url }],
  creator: SITE.name,
  publisher: SITE.name,
  alternates: {
    canonical: SITE.url,
  },
  icons: {
    icon: [
      { url: "/favicon.ico", sizes: "48x48" },
      { url: "/favicon-48.png", type: "image/png", sizes: "48x48" },
      { url: "/favicon-32.png", type: "image/png", sizes: "32x32" },
      { url: "/icon.png", type: "image/png", sizes: "512x512" },
    ],
    apple: [{ url: "/apple-icon.png", sizes: "180x180", type: "image/png" }],
    shortcut: ["/favicon.ico"],
  },
  appleWebApp: {
    capable: true,
    statusBarStyle: "black-translucent",
    title: SITE.name,
  },
  other: {
    "mobile-web-app-capable": "yes",
    "apple-mobile-web-app-status-bar-style": "black-translucent",
  },
  openGraph: {
    type: "website",
    locale: "en_GB",
    url: SITE.url,
    siteName: SITE.name,
    title: SITE.title,
    description: SITE.description,
    images: [
      {
        url: "/opengraph-image.png",
        width: 1200,
        height: 630,
        alt: `${SITE.name} — streetwear`,
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: SITE.title,
    description: SITE.description,
    images: ["/twitter-image.png"],
  },
  robots: {
    index: true,
    follow: true,
    googleBot: {
      index: true,
      follow: true,
      "max-image-preview": "large",
      "max-snippet": -1,
      "max-video-preview": -1,
    },
  },
};

const SITE_LD = [
  {
    "@context": "https://schema.org",
    "@type": "Organization",
    "@id": `${SITE.url}/#organization`,
    name: SITE.name,
    legalName: SITE.legalName,
    url: SITE.url,
    logo: {
      "@type": "ImageObject",
      url: `${SITE.url}${SITE.logoPath}`,
      width: 512,
      height: 512,
    },
    image: `${SITE.url}${SITE.logoPath}`,
    email: SITE.email,
    description: SITE.description,
    sameAs: [SITE.instagram],
  },
  {
    "@context": "https://schema.org",
    "@type": "WebSite",
    "@id": `${SITE.url}/#website`,
    name: SITE.name,
    url: SITE.url,
    description: SITE.description,
    inLanguage: "en",
    publisher: { "@id": `${SITE.url}/#organization` },
    potentialAction: {
      "@type": "SearchAction",
      target: { "@type": "EntryPoint", urlTemplate: `${SITE.url}/collection?q={search_term_string}` },
      "query-input": "required name=search_term_string",
    },
  },
];

export default async function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  const [shippingRate, homeContent] = await Promise.all([getShippingRate(), getHomeContentServer()]);

  return (
    <html
      lang="en"
      data-theme="day"
      className={`min-h-dvh antialiased ${gelasio.variable} ${instrumentSerif.variable}`}
      suppressHydrationWarning
    >
      <head>
        <script dangerouslySetInnerHTML={{ __html: SITE_THEME_BOOT_SCRIPT }} />
        <script dangerouslySetInnerHTML={{ __html: META_PIXEL_BOOT_SCRIPT }} />
        <noscript>
          <img
            height={1}
            width={1}
            style={{ display: "none" }}
            src={`https://www.facebook.com/tr?id=${META_PIXEL_ID}&ev=PageView&noscript=1`}
            alt=""
          />
        </noscript>
        <script
          dangerouslySetInnerHTML={{
            __html: `(function(){try{if("scrollRestoration"in history)history.scrollRestoration="manual";}catch(e){}window.scrollTo(0,0);var p=location.pathname;var skip=/^\\/(dashboard|admin|api|backoffice|login)(\\/|$)/i.test(p);if(skip){document.documentElement.setAttribute("data-entry-ok","1");return;}var K="classyv-entry-gate";var passed=false;try{if(localStorage.getItem(K)==="yes"||sessionStorage.getItem(K)==="yes")passed=true;}catch(e){}if(p!=="/"){document.documentElement.setAttribute("data-entry-ok","1");return;}var introSeen=false;try{introSeen=sessionStorage.getItem("classyv-intro-seen")==="1";}catch(e){}function warmIntro(){try{if(introSeen)return;var a=document.createElement("link");a.rel="preload";a.as="video";a.href="/media/classy-v-intro.mp4";a.type="video/mp4";document.head.appendChild(a);var b=document.createElement("link");b.rel="preload";b.as="image";b.href="/media/classy-v-intro-poster.jpg";document.head.appendChild(b);var v=document.createElement("video");v.muted=true;v.playsInline=true;v.preload="auto";v.setAttribute("playsinline","");v.src="/media/classy-v-intro.mp4";v.load();window.__cvIntroWarm=v;}catch(e){}}warmIntro();function fitSplash(){var vv=window.visualViewport;var viewH=Math.round(vv&&vv.height?vv.height:(window.innerHeight||document.documentElement.clientHeight||0));var off=Math.round(vv&&vv.offsetTop?vv.offsetTop:0);var d=document.documentElement;d.style.setProperty("--splash-top",Math.max(0,off)+"px");d.style.setProperty("--splash-h",Math.max(viewH,1)+"px");}if(passed){document.documentElement.setAttribute("data-entry-ok","1");if(!introSeen){document.documentElement.setAttribute("data-intro-pending","1");return;}document.documentElement.setAttribute("data-boot-splash","1");fitSplash();setTimeout(function(){document.documentElement.setAttribute("data-splash-reveal","1");},900);setTimeout(function(){var d=document.documentElement;d.removeAttribute("data-boot-splash");d.removeAttribute("data-splash-on");d.style.removeProperty("--splash-top");d.style.removeProperty("--splash-h");var b=document.getElementById("boot-splash");if(b)b.remove();},1500);if(!document.getElementById("boot-splash")){var s=document.createElement("div");s.id="boot-splash";s.setAttribute("data-source","boot");s.setAttribute("aria-hidden","true");s.innerHTML='<span class="boot-splash-mark"></span>';document.documentElement.appendChild(s);}var vv=window.visualViewport;if(vv){vv.addEventListener("resize",fitSplash);vv.addEventListener("scroll",fitSplash);}window.addEventListener("resize",fitSplash);}else{document.documentElement.setAttribute("data-entry-gate","1");}})();`,
          }}
        />
        <style
          dangerouslySetInnerHTML={{
            __html: `html[data-boot-splash="1"],html[data-splash-on="1"]{background:#000!important}html[data-boot-splash="1"]:not([data-splash-reveal]) body,html[data-splash-on="1"]:not([data-splash-reveal]) body{background:#000!important;visibility:hidden!important}html[data-boot-splash="1"]::before{content:"";position:fixed;inset:0;z-index:2147483645;width:100%;height:100%;background:#000;pointer-events:none;animation:boot-splash-cover 1500ms ease-in-out both}#boot-splash,.splash{visibility:visible!important;position:fixed;top:var(--splash-top,0px);left:0;right:0;z-index:2147483646;display:flex;align-items:center;justify-content:center;width:100%;height:var(--splash-h,100dvh);min-height:var(--splash-h,100svh);background:#000;pointer-events:none;animation:boot-splash-cover 1500ms ease-in-out both}#boot-splash .boot-splash-mark,.splash-mark{position:relative;top:auto;left:auto;display:block;width:min(46vw,200px);aspect-ratio:1;margin:0;background:url("/images/logo-mark.png") center/contain no-repeat;filter:brightness(0) invert(1);transform-origin:center center;animation:boot-splash-mark 1500ms cubic-bezier(0.22,1,0.36,1) both}@media(min-width:1024px){#boot-splash .boot-splash-mark,.splash-mark{width:min(42vw,280px)}}@keyframes boot-splash-mark{0%{transform:scale(0.55);opacity:0}34%{transform:scale(1);opacity:1}64%{transform:scale(1);opacity:1}100%{transform:scale(1.6);opacity:0}}@keyframes boot-splash-cover{0%,68%{opacity:1}100%{opacity:0;visibility:hidden}}`,
          }}
        />
        <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLdHtml(SITE_LD) }} />
      </head>
      {/* Extensions inject inline styles here before React loads, so ignore body attr drift. */}
      <body className="flex min-h-dvh flex-col" suppressHydrationWarning>
        <SiteBackground />
        <StoreProvider shippingRate={shippingRate}>
          <ScrollToTop />
          <InAppScrollFix />
          <ProductPageThemeSync />
          <SiteThemeSync />
          <MetaPixel />
          <StoreShell announcements={homeContent.bannerPhrases}>{children}</StoreShell>
          <DeferredChrome />
          <SiteLoadSplash />
          <SiteIntroVideo />
          <SiteEntryGate />
        </StoreProvider>
      </body>
    </html>
  );
}

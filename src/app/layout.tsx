import type { Metadata, Viewport } from "next";
import { Poppins, Work_Sans } from "next/font/google";
import { Footer } from "@/components/footer";
import { Header } from "@/components/header";
import { MobileBar } from "@/components/mobile-bar";
import { services, site } from "@/lib/site";
import "./globals.css";

const poppins = Poppins({ variable: "--font-poppins", subsets: ["latin"], weight: ["600", "700"] });
const poppinsItalic = Poppins({ variable: "--font-poppins-italic", subsets: ["latin"], weight: "800", style: "italic" });
const workSans = Work_Sans({ variable: "--font-work-sans", subsets: ["latin"] });

export const metadata: Metadata = {
  metadataBase: new URL(site.url),
  title: { default: "Triton Exterior Cleaning | Pressure Washing in Shrewsbury", template: "%s | Triton Exterior Cleaning" },
  description: "Pressure washing, gutter clearance, soft washing and window cleaning for homes and small businesses in Shrewsbury and across Shropshire. Free quotes.",
  openGraph: { type: "website", locale: "en_GB", siteName: site.name },
  twitter: { card: "summary_large_image" },
};
export const viewport: Viewport = { themeColor: "#ffffff" };

const jsonLd = {
  "@context": "https://schema.org", "@type": "HomeAndConstructionBusiness",
  name: site.name, url: site.url, telephone: "+447585172895", email: site.email,
  image: `${site.url}/img/van-1200.webp`, logo: `${site.url}/logo.webp`,
  address: { "@type": "PostalAddress", addressLocality: "Shrewsbury", addressRegion: "Shropshire", addressCountry: "GB" },
  areaServed: "Shropshire", sameAs: site.socials.map((s) => s.href),
  makesOffer: services.map((s) => ({ "@type": "Offer", itemOffered: { "@type": "Service", name: s.title, description: s.text } })),
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en-GB" className={`${poppins.variable} ${poppinsItalic.variable} ${workSans.variable} antialiased`}>
      <body>
        <a href="#main" className="btn fixed top-3 left-3 z-[60] -translate-y-24 focus:translate-y-0">Skip to content</a>
        <Header />
        <main id="main">{children}</main>
        <Footer />
        <MobileBar />
        <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }} />
      </body>
    </html>
  );
}

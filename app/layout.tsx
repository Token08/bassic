import type { Metadata, Viewport } from "next";
import { PublicInteractions } from '@public/components/public-interactions';
import "@fontsource-variable/noto-sans-jp";
import "./globals.css";
import { absoluteUrl, site } from "@public/lib/site";
import { languageAlternates } from "@public/lib/seo";
import { assetPath } from "@public/lib/assets";
import { brandIcons } from "@public/lib/brand-icons";

const defaultTitle = "public bar Bassic. | 福岡 天神 親不孝通りのミュージックバー";

export const metadata: Metadata = {
  metadataBase: new URL(site.siteUrl),
  title: {
    default: defaultTitle,
    template: "%s | public bar Bassic."
  },
  description: site.description,
  robots: process.env.NEXT_PUBLIC_NOINDEX === "true" ? { index: false, follow: false } : undefined,
  keywords: [...site.keywords, "Bassic", "渡辺圭一"],
  alternates: {
    canonical: absoluteUrl("/"),
    languages: languageAlternates("/")
  },
  openGraph: {
    type: "website",
    url: absoluteUrl("/"),
    siteName: site.name,
    title: defaultTitle,
    description: site.description,
    images: [
      {
        url: absoluteUrl("/ogp.png"),
        width: 1200,
        height: 630,
        alt: "public bar Bassic. 福岡 天神 親不孝通りのミュージックバー"
      }
    ],
    locale: "ja_JP"
  },
  twitter: {
    card: "summary_large_image",
    title: defaultTitle,
    description: site.description,
    images: [absoluteUrl("/ogp.png")]
  },
  icons: {
    icon: assetPath(brandIcons.icon),
    apple: assetPath(brandIcons.apple)
  }
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: "#15120f"
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="ja">
      <body>{children}<PublicInteractions /></body>
    </html>
  );
}

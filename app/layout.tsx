import type { Metadata, Viewport } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import { Analytics } from "@vercel/analytics/next";
import { PwaProvider } from "@/components/PwaProvider";
import "./globals.css";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

const siteUrl =
  process.env.NEXT_PUBLIC_SITE_URL?.trim() || "https://dilwise.vercel.app";

const defaultDescription =
  "Stop overthinking mixed signals. Dilwise separates facts from assumptions, tracks relationship patterns over time, and helps you make wiser love-life decisions — privately, in English & Hinglish.";

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl),
  title: {
    default: "Dilwise — AI Relationship Clarity & Signal Decoder",
    template: "%s | Dilwise",
  },
  description: defaultDescription,
  keywords: [
    "Dilwise",
    "AI relationship advice",
    "mixed signals",
    "red flag checker",
    "relationship clarity app",
    "Hinglish dating advice",
    "text message analyzer",
    "attachment patterns",
  ],
  alternates: {
    canonical: "/",
  },
  openGraph: {
    title: "Dilwise — AI Relationship Clarity & Signal Decoder",
    description: defaultDescription,
    url: "/",
    siteName: "Dilwise",
    type: "website",
    locale: "en_IN",
  },
  twitter: {
    card: "summary_large_image",
    title: "Dilwise — Read the signals. Protect your peace.",
    description: defaultDescription,
  },
};

export const viewport: Viewport = {
  themeColor: "#E11D48",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="en"
      className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`}
    >
      <body className="min-h-full flex flex-col">
        <PwaProvider />
        {children}
        <Analytics />
      </body>
    </html>
  );
}

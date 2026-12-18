import { LandingPage } from "@/components/LandingPage";

const siteUrl = (
  process.env.NEXT_PUBLIC_SITE_URL?.trim() || "https://dilwise.vercel.app"
).replace(/\/+$/, "");

const softwareApplicationJsonLd = {
  "@context": "https://schema.org",
  "@type": "SoftwareApplication",
  name: "Dilwise",
  applicationCategory: "LifestyleApplication",
  operatingSystem: "Web, Android, iOS",
  url: `${siteUrl}/`,
  description:
    "Stop overthinking mixed signals. Dilwise separates facts from assumptions, tracks relationship patterns over time, and helps you make wiser love-life decisions — privately, in English & Hinglish.",
  offers: {
    "@type": "Offer",
    price: "0",
    priceCurrency: "INR",
  },
};

export default function Home() {
  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify(softwareApplicationJsonLd),
        }}
      />
      <LandingPage />
    </>
  );
}

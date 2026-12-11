import type { Metadata } from "next";
import "@fontsource-variable/inter/wght.css";
import "./globals.css";
import { Header } from "@/components/layout/header";
import { Footer } from "@/components/layout/footer";
import { Toaster } from "@/components/ui/toaster";
import siteMetadata from "@/lib/seo";
import { personalDetails } from "@/lib/personal-details";

export const metadata: Metadata = siteMetadata;

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "Person",
    name: personalDetails.name,
    url: "https://www.jgmancilla.com/",
    jobTitle: personalDetails.title,
    sameAs: [personalDetails.linkedInUrl, personalDetails.githubUrl],
  };

  return (
    <html lang="en" suppressHydrationWarning>
      <head>
        <meta name="viewport" content="width=device-width, initial-scale=1.0" />
      </head>
      <body className="font-body antialiased flex flex-col min-h-screen" suppressHydrationWarning>
        <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }} />
        <Header />
        <main className="flex-grow flex flex-col pt-10 sm:pt-20">{children}</main>
        <Footer />
        <Toaster />
      </body>
    </html>
  );
}

import type { Metadata } from "next";
import { Syne, Plus_Jakarta_Sans, Baloo_2 } from "next/font/google";
import "./globals.css";

const syne = Syne({
  subsets: ["latin"],
  weight: ["600", "700", "800"],
  variable: "--font-syne",
  display: "swap",
});

const jakarta = Plus_Jakarta_Sans({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-jakarta",
  display: "swap",
});

const baloo2 = Baloo_2({
  subsets: ["latin"],
  weight: ["800"],
  variable: "--font-baloo2",
  display: "swap",
  preload: false,
});

export const metadata: Metadata = {
  title: {
    default: "Aptivio AI — Discover. Develop. Advance.",
    template: "%s | Aptivio AI",
  },
  description:
    "An AI career platform that helps students, graduates, professionals and career switchers discover jobs, internships, scholarships, competitions and learning opportunities — then prepare and apply with confidence.",
  icons: {
    icon: [
      { url: "/icons/favicon-32x32.png", sizes: "32x32", type: "image/png" },
      { url: "/icons/icon-192x192.png", sizes: "192x192", type: "image/png" },
      { url: "/icons/icon-512x512.png", sizes: "512x512", type: "image/png" },
    ],
    apple: [
      {
        url: "/icons/apple-touch-icon.png",
        sizes: "180x180",
        type: "image/png",
      },
    ],
  },
  manifest: "/manifest.json",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className={`${jakarta.variable} ${syne.variable} ${baloo2.variable}`}>
      <body className="min-h-screen bg-[#F8FAFC] font-sans antialiased selection:bg-[#635BFF]/15 selection:text-[#172554]">
        {children}
      </body>
    </html>
  );
}

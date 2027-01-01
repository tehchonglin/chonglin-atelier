import type { Metadata } from "next";
import { Plus_Jakarta_Sans } from "next/font/google";
import { AtelierProvider } from "@/components/AtelierProvider";
import { AppShell } from "@/components/AppShell";
import "./globals.css";

const plusJakarta = Plus_Jakarta_Sans({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-jakarta",
  display: "swap",
});

export const metadata: Metadata = {
  title: "Chonglin Atelier — AI Wardrobe Stylist",
  description:
    "Bring-your-own-keys digital wardrobe lookbook with AI garment tagging, occasion styling, and gap audits.",
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en" className={plusJakarta.variable}>
      <body>
        <div className="ambient" aria-hidden="true" />
        <AtelierProvider>
          <AppShell>{children}</AppShell>
        </AtelierProvider>
      </body>
    </html>
  );
}

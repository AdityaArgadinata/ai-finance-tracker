import type { Metadata } from "next";
import { AppHeader } from "@/app/components/AppHeader";
import { MobileDock } from "@/app/components/MobileDock";
import "./globals.css";
import "./themes/normiuz-light.css";
import "./skeletons.css";

export const metadata: Metadata = {
  title: "Normiuz",
  description: "Dashboard keuangan dengan analitik transaksi real-time",
  icons: { icon: "/normiuz.png", apple: "/normiuz.png" },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="id" data-theme="normiuz-light" className="h-full antialiased">
      <body className="min-h-full flex flex-col">
        <AppHeader />
        {children}
        <MobileDock />
      </body>
    </html>
  );
}

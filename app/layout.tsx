import type { Metadata, Viewport } from "next";
import { AppHeader } from "@/app/components/AppHeader";
import { PwaRegister } from "@/app/components/PwaRegister";
import "./globals.css";
import "./themes/normiuz-light.css";
import "./skeletons.css";

export const metadata: Metadata = {
  title: "Normiuz",
  description: "Dashboard keuangan dengan analitik transaksi real-time",
  icons: { icon: "/mascot/main.png", apple: "/mascot/main.png" },
  appleWebApp: {
    capable: true,
    statusBarStyle: "default",
    title: "Normiuz",
  },
  formatDetection: {
    telephone: false,
  },
};

export const viewport: Viewport = {
  themeColor: "#ffffff",
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="id" data-theme="normiuz-light" className="h-full antialiased">
      <body className="min-h-full flex flex-col">
        <PwaRegister />
        <AppHeader />
        {children}
      </body>
    </html>
  );
}

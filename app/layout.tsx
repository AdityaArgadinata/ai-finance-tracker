import type { Metadata, Viewport } from "next";
import { Inter } from "next/font/google";
import { AppHeader } from "@/app/components/AppHeader";
import { PwaRegister } from "@/app/components/PwaRegister";
import "./globals.css";
import "./themes/normiuz-light.css";
import "./themes/ios-native.css";
import "./skeletons.css";

const inter = Inter({
  subsets: ["latin"],
  display: "swap",
  variable: "--font-inter",
});

export const metadata: Metadata = {
  title: "Normiuz",
  description: "Dashboard keuangan dengan analitik transaksi real-time",
  icons: { icon: "/mascot/main.png", apple: "/icons/apple-touch-icon.png" },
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
  themeColor: "#f2f2f7",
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
    <html lang="id" data-theme="normiuz-light" className={`${inter.variable} h-full antialiased`}>
      <body className="min-h-full flex flex-col">
        <PwaRegister />
        <AppHeader />
        {children}
      </body>
    </html>
  );
}

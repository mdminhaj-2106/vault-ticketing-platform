import type { Metadata, Viewport } from "next";
import "./globals.css";
import QueryProvider from "@/providers/query-provider";
import PwaBootstrapper from "../components/pwa-bootstrapper";
import AppShell from "../components/layout/AppShell";

export const metadata: Metadata = {
  title: "Vault — Golden Reference Ticketing & Registration",
  description:
    "The official registration, payment, and QR identity platform model for Infinito. Academy Phase 1 reference monorepo.",
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: "#faf9f6",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" suppressHydrationWarning>
      <head>
        {/* Google Fonts — Cormorant Garamond (display) + Inter (body) */}
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        <link
          href="https://fonts.googleapis.com/css2?family=Cormorant+Garamond:wght@400;600;700&family=Inter:wght@300;400;500;600&display=swap"
          rel="stylesheet"
        />
      </head>
      <body>
        <QueryProvider>
          <PwaBootstrapper />
          <AppShell>{children}</AppShell>
        </QueryProvider>
      </body>
    </html>
  );
}

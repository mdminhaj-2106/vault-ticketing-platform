import type { Metadata } from "next";
import "./globals.css";
import QueryProvider from "@/providers/query-provider";
import PwaBootstrapper from "../components/pwa-bootstrapper";

export const metadata: Metadata = {
  title: "Vault — Golden Reference Ticketing Monorepo",
  description: "The official registration, payment, and QR identity platform model for Infinito.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body>
        <QueryProvider>
          <PwaBootstrapper />
          {children}
        </QueryProvider>
      </body>
    </html>
  );
}

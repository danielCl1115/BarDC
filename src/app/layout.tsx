import type { Metadata, Viewport } from "next";
import { Inter, Plus_Jakarta_Sans } from "next/font/google";
import "./globals.css";

// Inter para la interfaz y las tablas (cifras tabulares); Plus Jakarta Sans para títulos y cifras grandes.
const inter = Inter({ subsets: ["latin"], variable: "--font-inter", display: "swap" });
const jakarta = Plus_Jakarta_Sans({
  subsets: ["latin"],
  variable: "--font-jakarta",
  display: "swap",
});

export const metadata: Metadata = {
  title: "Stockeo — Inventario y Ventas para tu Negocio",
  description: "Software de inventario, cuentas y ventas para tiendas y negocios pequeños",
  appleWebApp: {
    capable: true,
    statusBarStyle: "default",
    title: "Stockeo",
  },
};

export const viewport: Viewport = {
  themeColor: "#f4f6fa",
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="es" className={`${inter.variable} ${jakarta.variable} h-full antialiased`}>
      <body className="flex min-h-full flex-col">{children}</body>
    </html>
  );
}

import type { Metadata } from "next";
import "./globals.css";
export const metadata: Metadata = {
  title: "Study Sprint · Sagun’s BCA Planner",
  description: "A private space for your TU BCA semester 1–8 exam preparation.",
  robots: { index: false, follow: false },
  icons: { icon: "/favicon.svg" },
};
export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en" suppressHydrationWarning>
      <body suppressHydrationWarning>{children}</body>
    </html>
  );
}

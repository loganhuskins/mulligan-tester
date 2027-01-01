import type { Metadata } from "next";
import type { ReactNode } from "react";
import "@fontsource-variable/dm-sans";
import "@fontsource-variable/fraunces";
import "./globals.css";
import { Navigation } from "@/features/practice/navigation";
import { cardStyles } from "@/features/practice/sheet-styles";

export const metadata: Metadata = {
  title: "Mulligan",
  description: "Opening hand practice and review",
  robots: { index: false, follow: false },
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en">
      <body>
        <style>{cardStyles}</style>
        <Navigation />
        {children}
      </body>
    </html>
  );
}

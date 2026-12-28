import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Unified CMS · Instastrategix",
  description: "One secure content and customer console for iBool Technologies, Instastrategix and ELVORA.",
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return <html lang="en"><body>{children}</body></html>;
}

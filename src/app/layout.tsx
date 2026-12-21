import type { Metadata, Viewport } from "next";
import { Geist, IBM_Plex_Sans_Arabic } from "next/font/google";
import "./globals.css";

const geist = Geist({ variable: "--font-geist", subsets: ["latin", "latin-ext"], weight: ["400", "500", "600", "700"] });
const arabic = IBM_Plex_Sans_Arabic({ variable: "--font-arabic", subsets: ["arabic"], weight: ["400", "500", "700"] });

export const metadata: Metadata = {
  title: "Missed Sales: what your counter turned away",
  description:
    "Staff record every “sorry, we don't have it” in one tap. Missed Sales groups the requests in any language and shows the owner what they cost and what to stock first.",
};

export const viewport: Viewport = { width: "device-width", initialScale: 1, themeColor: "#f4f3f1" };

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en" className={`${geist.variable} ${arabic.variable}`}>
      <body>{children}</body>
    </html>
  );
}

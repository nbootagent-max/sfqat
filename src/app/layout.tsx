import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "صفقات | الشراء الجماعي",
  description: "اجتمعوا على الكمية، واحصلوا على سعر أفضل مع صفقات.",
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return <html lang="ar" dir="rtl"><body>{children}</body></html>;
}

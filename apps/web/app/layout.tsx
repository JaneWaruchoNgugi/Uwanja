import type { Metadata, Viewport } from "next";
import { Barlow, Barlow_Condensed } from "next/font/google";
import { Toaster } from "sonner";
import { AuthProvider } from "@/features/auth/AuthProvider";
import "./globals.css";

const display = Barlow_Condensed({ variable: "--font-barlow-condensed", subsets: ["latin"], weight: ["500", "600", "700", "800"], style: ["normal", "italic"] });
const body = Barlow({ variable: "--font-barlow", subsets: ["latin"], weight: ["400", "500", "600", "700"] });

export const metadata: Metadata = {
  title: { default: "Uwanja · Play, Create, Belong", template: "%s · Uwanja" },
  description: "Original Kenyan 3D games in your browser. Race matatus through Nairobi, earn Shillings, climb the leaderboards.",
  applicationName: "Uwanja",
};

export const viewport: Viewport = {
  themeColor: "#04100f",
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${display.variable} ${body.variable} h-full antialiased`}>
      <body className="min-h-full">
        <AuthProvider>{children}</AuthProvider>
        <Toaster theme="dark" position="top-center" toastOptions={{ style: { background: "#112626", border: "1px solid #1c3b34", color: "#f2f7f4" } }} />
      </body>
    </html>
  );
}

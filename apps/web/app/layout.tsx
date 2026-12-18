import type { Metadata, Viewport } from "next";
import { Big_Shoulders, Instrument_Sans } from "next/font/google";
import { Toaster } from "sonner";
import { AuthProvider } from "@/features/auth/AuthProvider";
import "./globals.css";

const display = Big_Shoulders({ variable: "--font-big-shoulders", subsets: ["latin"], weight: ["600", "700", "800", "900"] });
const body = Instrument_Sans({ variable: "--font-instrument", subsets: ["latin"] });

export const metadata: Metadata = {
  title: { default: "Uwanja · Kenya's game arena", template: "%s · Uwanja" },
  description: "Original Kenyan 3D games in your browser. Race matatus through Nairobi, earn Shillings, climb the leaderboards.",
  applicationName: "Uwanja",
};

export const viewport: Viewport = {
  themeColor: "#0a0f1a",
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${display.variable} ${body.variable} h-full antialiased`}>
      <body className="min-h-full">
        <AuthProvider>{children}</AuthProvider>
        <Toaster theme="dark" position="top-center" toastOptions={{ style: { background: "#1b2433", border: "1px solid #273246", color: "#e9eef7" } }} />
      </body>
    </html>
  );
}

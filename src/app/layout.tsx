import type { Metadata, Viewport } from "next";
import { ServiceWorker } from "./_shared/service-worker";
import "./globals.css";

export const metadata: Metadata = {
  title: "Daily Reflection",
  description: "A personal end-of-day journal.",
  applicationName: "Daily Reflection",
  // Lets the iPhone home-screen app open full screen with its own name.
  appleWebApp: {
    capable: true,
    title: "Reflection",
    statusBarStyle: "default",
  },
  icons: {
    icon: [{ url: "/icons/192", sizes: "192x192", type: "image/png" }],
    apple: [{ url: "/icons/180", sizes: "180x180", type: "image/png" }],
  },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: "#1e2235",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en">
      <body>
        <ServiceWorker />
        {children}
      </body>
    </html>
  );
}

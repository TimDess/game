import "@fontsource-variable/figtree";
import "@fontsource-variable/gabarito";
import "./globals.css";
import type { Metadata, Viewport } from "next";
import { APP } from "@/config/app";
import { PREFERENCES_BOOT_SCRIPT } from "@/features/theme/preferences";

export const metadata: Metadata = {
  title: { default: APP.name, template: `%s · ${APP.name}` },
  description: APP.description,
  applicationName: APP.name,
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#f9f8f5" },
    { media: "(prefers-color-scheme: dark)", color: "#1b1c1f" },
  ],
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang={APP.locale} data-theme="light" suppressHydrationWarning>
      <head>
        {/* Applique le thème, les animations réduites et le mode confort avant le premier rendu. */}
        <script dangerouslySetInnerHTML={{ __html: PREFERENCES_BOOT_SCRIPT }} />
      </head>
      <body className="antialiased">{children}</body>
    </html>
  );
}

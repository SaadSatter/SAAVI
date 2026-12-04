import type { Metadata, Viewport } from "next";
import { GeistSans } from "geist/font/sans";
import { GeistMono } from "geist/font/mono";
import { StudioShell } from "@/components/shell";
import { readLocalDataset } from "@/lib/local-storage";
import { StudioProvider } from "@/lib/studio";
import "./globals.css";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: { default: "SAAVI Studio — Autonomous code review", template: "%s · SAAVI Studio" },
  description: "Explore SAAVI's multi-agent review workflow, execution telemetry, and evaluation methodology.",
  icons: { icon: "/brand.svg" },
};

export const viewport: Viewport = { themeColor: "#09090d", colorScheme: "dark" };

export default async function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en" className={`${GeistSans.variable} ${GeistMono.variable}`}>
      <body>
        <StudioProvider initialData={await readLocalDataset()}>
          <StudioShell>{children}</StudioShell>
        </StudioProvider>
      </body>
    </html>
  );
}

import type { Metadata } from "next";
import "@fontsource/inter/400.css";
import "@fontsource/inter/500.css";
import "@fontsource/inter/600.css";
import "@fontsource/newsreader/400.css";
import "@fontsource/newsreader/500.css";
import "@fontsource/newsreader/600.css";
import "@fontsource/newsreader/400-italic.css";
import "@fontsource/jetbrains-mono/400.css";
import "@fontsource/jetbrains-mono/500.css";
import "@fontsource/cinzel/latin-600.css";
import "./globals.css";
import "./game.css";
import "./orrery.css";
import "./stations.css";
import { ThemeProvider } from "@/components/theme-provider";
import { ToastProvider } from "@/components/toast-provider";
import { SoundProvider } from "@/components/sound-provider";
import { CelestialBackdrop } from "@/components/celestial-backdrop";

export const metadata: Metadata = {
  title: "Cadence — Your Study Orrery",
  description:
    "Track daily study topics across Same-Day, 3-Day, and Sunday weekly revision queues, with strict FIFO monthly chapter rotation.",
};

const THEME_INIT_SCRIPT = `(function(){try{var t=localStorage.getItem("cadence_theme");var d=t==="dark"||(t!=="light"&&window.matchMedia("(prefers-color-scheme: dark)").matches);if(d)document.documentElement.classList.add("dark");}catch(e){}})();`;

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: THEME_INIT_SCRIPT }} />
      </head>
      <body className="min-h-screen bg-paper text-ink antialiased">
        <ThemeProvider>
          <SoundProvider>
            <CelestialBackdrop />
            <ToastProvider>{children}</ToastProvider>
          </SoundProvider>
        </ThemeProvider>
      </body>
    </html>
  );
}

import type { Metadata } from "next";
import { Inter } from "next/font/google";
import { ClerkProvider } from "@clerk/nextjs";
import { IS_DEMO_MODE } from "@/lib/env";
import "./globals.css";
import "@xyflow/react/dist/style.css";

const inter = Inter({
  variable: "--font-sans",
  subsets: ["latin"],
  display: "swap",
});

export const metadata: Metadata = {
  title: "NextFlow — Visual LLM workflow builder",
  description: "Assemble DAG workflows with Gemini, FFmpeg, and Trigger.dev.",
};

export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  const html = (
    <html
      lang="en"
      className={`${inter.variable} h-full antialiased`}
      suppressHydrationWarning
    >
      <body
        className="min-h-full bg-bg text-text font-sans"
        suppressHydrationWarning
      >
        {children}
      </body>
    </html>
  );
  if (IS_DEMO_MODE) return html;
  return <ClerkProvider>{html}</ClerkProvider>;
}

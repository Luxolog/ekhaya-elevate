import type { Metadata } from "next";
import "./globals.css";
import AnalyticsTracker from "@/components/AnalyticsTracker";

export const metadata: Metadata = {
  title: "Ekhaya Elevate | Make Your Brand Impossible to Ignore",
  description: "An AI-first visibility and marketing workspace for ambitious South African businesses.",
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en-ZA">
      <body>{children}<AnalyticsTracker /></body>
    </html>
  );
}

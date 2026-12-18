import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import "./globals.css";
import ScrollRevealProvider from "@/components/ui/scroll-reveal-provider";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "SkillVerse — Peer-to-Peer Skill Sharing & Mentorship",
  description: "Connect with peers and mentors for 1-on-1 skill sharing, collaborative projects, and AI-powered skill verification.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="en"
      data-scroll-behavior="smooth"
      className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`}
    >
      <body id="page-top" className="min-h-full flex flex-col">
        <ScrollRevealProvider />
        {children}
      </body>
    </html>
  );
}

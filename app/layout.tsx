import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "BoardTalk",
  description:
    "Persistent threaded discussion feed embedded inside your Monday.com board",
  robots: {
    index: false,
    follow: false,
  },
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en" className="h-full">
      <body className="h-full min-h-screen bg-gray-50 text-gray-900 antialiased">
        {children}
      </body>
    </html>
  );
}
import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Job & Client Contacts",
  description: "Save job links with client phone numbers and emails",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}

import type { Metadata } from "next";
import type { ReactNode } from "react";
import "./typography.css";
import "./styles.css";

export const metadata: Metadata = {
  title: "Ethiopic Web Toolkit: Next.js example",
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}

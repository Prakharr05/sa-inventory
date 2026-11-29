import "./globals.css";
export const metadata = {
  title: "Sharma Associates — Inventory",
  icons: { icon: "https://thesharmaassociates.com/images/logo.png" },
};
export const viewport = { themeColor: "#FAF8F5" };
// The website's fonts: Playfair Display for headings, Nunito Sans for text.
export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="" />
        {/* eslint-disable-next-line @next/next/no-page-custom-font */}
        <link rel="stylesheet"
          href="https://fonts.googleapis.com/css2?family=Playfair+Display:ital,wght@0,600;0,700;1,700&family=Nunito+Sans:wght@400;600;700;800&display=swap" />
      </head>
      <body>{children}</body>
    </html>
  );
}

import "leaflet/dist/leaflet.css";
import "./globals.css";

export const metadata = {
  title: "Ayaale | Hotel Offers",
  robots: { index: false, follow: false },
  icons: { icon: { url: "/ayaale-icon.svg", type: "image/svg+xml", sizes: "any" } },
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}

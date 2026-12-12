import "./globals.css";

export const metadata = { title: "Ayaale | Hotel Offers" };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}

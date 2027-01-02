import { localTesting, skipLocalPin } from "./local-testing";
import { session } from "./gate";
import "leaflet/dist/leaflet.css";
import "./globals.css";

export const metadata = {
  title: "Ayaale",
  robots: { index: false, follow: false },
  icons: {
    apple: "/apple-icon.png",
    icon: { url: "/ayaale-icon.svg?v=2", type: "image/svg+xml", sizes: "any" },
  },
};

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      {/* Browser extensions such as Grammarly add their own labels here before React starts. */}
      <body suppressHydrationWarning>
        {localTesting && (await session("guest")) && (
          <div
            role="navigation"
            aria-label="Local testing"
            className="flex flex-wrap items-center justify-center gap-x-5 gap-y-2 bg-emerald-950 px-3 py-2 text-xs text-white"
          >
            <strong>Local testing</strong>
            <form action="/access" method="post">
              <button name="action" value="test-traveller">
                Traveller
              </button>
            </form>
            <a href="/admin">Partner Admin</a>
            <a href="/super-admin">Super Admin</a>
            {!skipLocalPin && (
              <form action="/access" method="post">
                <button className="underline" name="action" value="lock-site">
                  Lock site
                </button>
              </form>
            )}
          </div>
        )}
        {children}
      </body>
    </html>
  );
}

import { ImageResponse } from "next/og";
import { readFile } from "node:fs/promises";
export const dynamic = "force-static";
/** The picture for shared links while the site is closed. It doesn't say what Ayaale is. */
export async function GET() {
  const logo = await readFile(process.cwd() + "/public/ayaale-logo.png");
  return new ImageResponse(
    <div
      style={{
        display: "flex",
        flexDirection: "column",
        alignItems: "center",
        width: "100%",
        height: "100%",
        paddingTop: 92,
        overflow: "hidden",
        background: "white",
        color: "#105747",
      }}
    >
      {/* ImageResponse embeds local PNG data directly. */}
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src={`data:image/png;base64,${logo.toString("base64")}`}
        alt="Ayaale"
        width={520}
        height={160}
      />
      <div style={{ display: "flex", marginTop: 34, fontSize: 44 }}>
        Something new is on the horizon.
      </div>
      {/* The dot of the logo, coming up like the sun. */}
      <div
        style={{
          display: "flex",
          position: "absolute",
          left: 250,
          top: 410,
          width: 700,
          height: 700,
          borderRadius: 350,
          background: "#f8ead4",
        }}
      />
      <div
        style={{
          display: "flex",
          position: "absolute",
          left: 340,
          top: 455,
          width: 520,
          height: 520,
          borderRadius: 260,
          background: "#dd9b34",
        }}
      />
    </div>,
    { width: 1200, height: 630 },
  );
}

import { ImageResponse } from "next/og";
export const dynamic = "force-static";
import { readFile } from "node:fs/promises";
export async function GET() {
  const logo = await readFile(process.cwd() + "/public/ayaale-logo-white.png");
  return new ImageResponse(
    <div
      style={{
        display: "flex",
        width: "100%",
        height: "100%",
        background: "#0c4037",
        color: "white",
        flexDirection: "column",
        justifyContent: "center",
        paddingLeft: 100,
      }}
    >
      <div style={{ display: "flex", color: "#ffda94", fontSize: 32, letterSpacing: 6 }}>
        SRI LANKA
      </div>
      {/* ImageResponse embeds local PNG data directly. */}
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src={`data:image/png;base64,${logo.toString("base64")}`}
        alt="Ayaale"
        width={520}
        height={160}
        style={{ margin: "26px 0" }}
      />
      <div style={{ display: "flex", fontSize: 42 }}>Stays · Dining · Day Outs</div>
      <div
        style={{
          display: "flex",
          position: "absolute",
          right: 105,
          top: 95,
          width: 155,
          height: 155,
          borderRadius: 100,
          background: "#ffda94",
        }}
      />
      <div
        style={{
          display: "flex",
          position: "absolute",
          right: -390,
          bottom: -420,
          width: 930,
          height: 820,
          borderRadius: 500,
          background: "#217160",
        }}
      />
      <div
        style={{
          display: "flex",
          position: "absolute",
          right: -70,
          bottom: -560,
          width: 810,
          height: 780,
          borderRadius: 500,
          background: "#17564c",
        }}
      />
    </div>,
    { width: 1200, height: 630 },
  );
}

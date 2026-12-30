import Image from "next/image";

/** Wide logos may take up to twice the width, so they stay readable. Decorative because the adjacent text always names the venue. */
export default function HotelLogo({ logo, size = 24 }: { logo?: string; size?: number }) {
  if (!logo) return null;
  return (
    <Image
      unoptimized
      alt=""
      width={size}
      height={size}
      src={logo}
      style={{
        display: "inline-block",
        verticalAlign: "middle",
        width: "auto",
        minWidth: size,
        maxWidth: size * 2,
        height: size,
        objectFit: "contain",
        padding: 2,
        background: "white",
        border: "1px solid #163b341c",
        borderRadius: Math.round(size * 0.24),
        margin: "0 8px 0 0",
        flexShrink: 0,
      }}
    />
  );
}

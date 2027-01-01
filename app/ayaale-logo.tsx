import Image from "next/image";

export default function AyaaleLogo({
  white = false,
  compact = false,
}: {
  white?: boolean;
  compact?: boolean;
}) {
  return (
    <Image
      className={compact ? "ayaale-symbol" : "ayaale-logo"}
      src={compact ? "/ayaale-icon.svg" : white ? "/ayaale-logo-white.svg" : "/ayaale-logo.svg"}
      alt="Ayaale"
      width={compact ? 512 : 2000}
      height={compact ? 512 : 615}
      loading="eager"
      unoptimized
    />
  );
}

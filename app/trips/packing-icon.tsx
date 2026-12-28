const symbols: [RegExp, string][] = [
  [/personal item|backpack/i, "M5 20V9a7 7 0 0 1 14 0v11H5ZM8 20v-7h8v7M10 8h4"],
  [/carry.on|suitcase/i, "M9 7V2h6v5M5 7h14v13H5zM8 20v2m8-2v2M9 11v5m6-5v5"],
  [/luggage|duffel/i, "M3 7h18v13H3zM9 7V4h6v3M7 7v13M17 7v13"],
  [/passport|identity/i, "M5 2h14v20H5zM9 18h6M16 10a4 4 0 1 1-8 0 4 4 0 1 1 8 0M8 10h8M12 6v8"],
  [/visa|document/i, "M6 2h8l5 5v15H6zM14 2v6h5M9 12h7m-7 4h5"],
  [/ticket|booking/i, "M2 6h20v4a2 2 0 0 0 0 4v4H2v-4a2 2 0 0 0 0-4zM15 6v2m0 3v2m0 3v2"],
  [/insurance/i, "M12 2 4 5v6q0 7 8 11 8-4 8-11V5zM8 11l3 3 5-5"],
  [/wallet|cash|cards/i, "M20 9V6H3v14h17v-5M3 6l13-4v4M21 10h-6a2 2 0 0 0 0 5h6z"],
  [/headphone|earbud/i, "M3 16v-4a9 9 0 0 1 18 0v4M3 13h4v7H3zM17 13h4v7h-4z"],
  [/phone/i, "M6 2h12v20H6zM11 18h2"],
  [/medic|first aid|pills/i, "M4 6h16v14H4zM9 6V3h6v3M9 13h6m-3-3v6"],
  [/power bank|batter/i, "M2 7h18v10H2zM22 10v4M12 9l-3 3h4l-3 3"],
  [/adapter|charger|plug/i, "M8 2v6m8-6v6M5 8h14v2a7 7 0 0 1-14 0zM12 17v5"],
  [/tooth/i, "M7 21V4h3v17zM10 4h7m-7 3h7m-7 3h7"],
  [/bottle|water/i, "M9 2h6v5l3 4v10H6V11l3-4zM9 6h6M6 13h12"],
  [
    /glasses|contacts/i,
    "M2 14l3-9h2m15 9-3-9h-2M10 15a4 4 0 1 1-8 0 4 4 0 1 1 8 0h4a4 4 0 1 0 8 0 4 4 0 1 0-8 0",
  ],
  [/socks|underwear/i, "M9 3h9v12l-7 6a4 4 0 0 1-5-6l3-3zM9 7h9"],
  [/sleep/i, "M20 15A9 9 0 0 1 9 3a9 9 0 1 0 11 12z"],
  [/shoes|boots/i, "M3 7h5l6 6 7 2v4H3zM3 16h15M10 10l-2 2"],
  [/toiletries|soap/i, "M6 9h12v12H6zM9 9V6h6v3M12 6V2h6M10 15h4"],
  [
    /sun/i,
    "M17 12a5 5 0 1 1-10 0 5 5 0 1 1 10 0M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1 1m12 12 1 1M5 19l1-1M18 6l1-1",
  ],
  [/rain|umbrella/i, "M2 12a10 9 0 0 1 20 0H2zM12 12v7a2 2 0 0 1-4 0"],
  [/laundry|bag/i, "M5 8h14l2 13H3zM9 10V6a3 3 0 0 1 6 0v4"],
  [/outfit|clothes|shirt/i, "M8 3a4 4 0 0 0 8 0l6 4-3 5-2-1v10H7V11l-2 1-3-5z"],
];
export default function PackingIcon({ name }: { name: string }) {
  const path =
    symbols.find(([match]) => match.test(name))?.[1] ??
    "M3 7l9-5 9 5v10l-9 5-9-5zM3 7l9 5 9-5M12 12v10";
  return (
    <svg
      aria-hidden="true"
      className="packing-icon"
      viewBox="0 0 24 24"
      width="20"
      height="20"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.7"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d={path} />
    </svg>
  );
}

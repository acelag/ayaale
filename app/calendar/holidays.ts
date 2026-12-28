// Central Bank of Sri Lanka annual calendars. Dates use Colombo local time.
export const sources = {
  2026: "https://www.cbsl.gov.lk/en/node/19362",
  2027: "https://www.cbsl.gov.lk/en/about/about-the-bank/bank-holidays-2027",
};
export type Year = keyof typeof sources;
const names = [
  "Duruthu",
  "Navam",
  "Medin",
  "Bak",
  "Vesak",
  "Poson",
  "Esala",
  "Nikini",
  "Binara",
  "Vap",
  "Ill",
  "Unduwap",
];
export function holidays(year: Year) {
  const next = year === 2027;
  const moons = next
    ? [122, 220, 322, 420, 519, 618, 718, 816, 915, 1015, 1113, 1213]
    : [103, 201, 302, 401, 501, 629, 729, 827, 926, 1025, 1124, 1223];
  function event(date: number, name: string, mercantile = false, poya = false) {
    return { month: Math.floor(date / 100), day: date % 100, name, mercantile, poya, date };
  }
  return [
    ...moons.map((date, i) => event(date, names[i] + " Full Moon Poya", false, true)),
    ...(next ? [] : [event(530, "Adhi Poson Full Moon Poya", false, true)]),
    event(115, "Thai Pongal", true),
    event(204, "Independence Day", true),
    event(next ? 306 : 215, "Maha Shivaratri"),
    event(next ? 310 : 321, "Eid al-Fitr (Ramazan)"),
    event(next ? 326 : 403, "Good Friday"),
    event(413, "Sinhala & Tamil New Year’s Eve", true),
    event(414, "Sinhala & Tamil New Year", true),
    event(501, "May Day", true),
    event(next ? 520 : 502, "Day after Vesak", true),
    event(next ? 517 : 528, "Eid al-Adha (Hadji)"),
    event(next ? 815 : 826, "Milad un-Nabi", true),
    event(next ? 1028 : 1108, "Deepavali"),
    event(1225, "Christmas Day", true),
  ].sort((a, b) => a.date - b.date);
}
/** Fits a calendar day. "Vesak Full Moon Poya" becomes "Vesak Poya". */
export const shortName = (name: string) =>
  name.replace(" Full Moon Poya", " Poya").replace(/ \(.*\)$/, "");

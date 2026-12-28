import { localities } from "./offer-towns";
const towns = {
  Ampara: ["Arugam Bay"],
  Anuradhapura: ["Habarana"],
  Badulla: ["Bandarawela", "Ella", "Haputale"],
  Batticaloa: ["Pasikuda"],
  Colombo: ["Mount Lavinia"],
  Galle: ["Ahungalla", "Ambalangoda", "Bentota", "Hikkaduwa", "Koggala", "Unawatuna"],
  Gampaha: ["Negombo"],
  Hambantota: ["Tangalle", "Tissamaharama"],
  Jaffna: [],
  Kalutara: ["Beruwala", "Panadura", "Wadduwa"],
  Kandy: [],
  Kegalle: ["Kitulgala"],
  Kilinochchi: [],
  Kurunegala: [],
  Mannar: [],
  Matale: ["Dambulla", "Sigiriya"],
  Matara: ["Deniyaya", "Dikwella", "Mirissa", "Weligama"],
  Monaragala: ["Kataragama"],
  Mullaitivu: [],
  "Nuwara Eliya": ["Hatton"],
  Polonnaruwa: [],
  Puttalam: ["Kalpitiya"],
  Ratnapura: [],
  Trincomalee: ["Nilaveli"],
  Vavuniya: [],
};

export const districts = Object.keys(towns);
const cityDistrict = new Map(
  Object.entries(towns).flatMap(([district, cities]) =>
    [district, ...cities].map((city) => [city, district] as const),
  ),
);
const shared: Record<string, string[]> = {
  Udawalawe: ["Ratnapura", "Monaragala"],
  Yala: ["Hambantota", "Monaragala"],
};
const inferred = new Map<string, string>();
for (const [district, names] of Object.entries(localities)) {
  for (const name of names) {
    if (Object.hasOwn(shared, name)) continue;
    inferred.set(name, inferred.has(name) ? "" : district);
  }
}
export const districtFor = (city: string) => cityDistrict.get(city) ?? inferred.get(city) ?? "";
/** Every town and district name the site knows. */
export const knownPlaces = () => [
  ...cityDistrict.keys(),
  ...Object.keys(shared),
  ...Object.values(localities).flat(),
];
export function citiesFor(district: string, offers: { city: string; district?: string }[] = []) {
  if (!districts.includes(district)) return [];
  const options = new Set<string>();
  for (const [city, area] of cityDistrict) if (area === district) options.add(city);
  for (const [city, areas] of Object.entries(shared))
    if (areas.includes(district)) options.add(city);
  for (const offer of offers) {
    if (
      offer.district === district &&
      !cityDistrict.has(offer.city) &&
      !Object.hasOwn(shared, offer.city)
    )
      options.add(offer.city);
  }
  const seen = new Set([...options].map((name) => name.toLowerCase()));
  for (const name of localities[district] ?? []) {
    if (
      seen.has(name.toLowerCase()) ||
      Object.hasOwn(shared, name) ||
      (cityDistrict.has(name) && cityDistrict.get(name) !== district)
    )
      continue;
    seen.add(name.toLowerCase());
    options.add(name);
  }
  return [...options].sort((a, b) => a.localeCompare(b, "en", { numeric: true }));
}

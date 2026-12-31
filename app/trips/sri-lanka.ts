import type { Point } from "./route-points";
export const interests = [
  "Temples",
  "Nature",
  "Waterfalls",
  "Culture",
  "Food",
  "Beaches",
  "Family",
  "Low walking",
];
export const transport = ["Car", "Train", "Bus", "Tuk-tuk", "Van"];
export const parties = ["Solo", "Couple", "Family", "Group"];
type Entry = [string, string, string, string, string, Point, string];
export const cities = (
  [
    [
      "colombo",
      "Colombo",
      "කොළඹ",
      "கொழும்பு",
      "kolamba kolombo columbo cmb",
      [6.927, 79.861],
      "top-cities-and-provinces",
    ],
    [
      "kandy",
      "Kandy",
      "මහනුවර",
      "கண்டி",
      "mahanuwara nuwara mahanuvara kandi",
      [7.29, 80.634],
      "top-cities",
    ],
    [
      "galle",
      "Galle",
      "ගාල්ල",
      "காலி",
      "gaalle galla galley",
      [6.033, 80.217],
      "ArrivebyaCruise/galle-port.php",
    ],
    [
      "ella",
      "Ella",
      "ඇල්ල",
      "எல்ல",
      "ella-town ella-township எல்லா",
      [6.867, 81.047],
      "attractions/ella",
    ],
    [
      "nuwara-eliya",
      "Nuwara Eliya",
      "නුවරඑළිය",
      "நுவரெலியா",
      "nuwaraeliya nuwareliya nuwaraeliye nuwaraeliya nuwaraliya",
      [6.9497, 80.7891],
      "places/nuwara-eliya",
    ],
    [
      "sigiriya",
      "Sigiriya",
      "සීගිරිය",
      "சிகிரியா",
      "seegiriya sigiria sigirya සීගිරිය சிகிரிய",
      [7.957, 80.76],
      "attractions/sigiriya",
    ],
    [
      "dambulla",
      "Dambulla",
      "දඹුල්ල",
      "தம்புள்ளை",
      "dambulla dambula dambulle தம்புளை",
      [7.874, 80.651],
      "attractions/dambulla-cavetemple",
    ],
    [
      "anuradhapura",
      "Anuradhapura",
      "අනුරාධපුරය",
      "அனுராதபுரம்",
      "anuradapura anuradhapuraya අනුරාධපුර",
      [8.312, 80.403],
      "places/anuradhapura",
    ],
    [
      "kegalle",
      "Kegalle",
      "කෑගල්ල",
      "கேகாலை",
      "kegalla kegale kaegalle",
      [7.25, 80.346],
      "https://kegalle.mc.gov.lk/about-us/",
    ],
    // Towns without sights of their own in our list. Days there use what is within reach.
    ["unawatuna", "Unawatuna", "උණවටුන", "உனவட்டுன", "unawatune unavatuna", [6.0174, 80.2489], ""],
    ["mirissa", "Mirissa", "මිරිස්ස", "மிரிஸ்ஸ", "mirisa", [5.9483, 80.4716], ""],
    ["hikkaduwa", "Hikkaduwa", "හික්කඩුව", "ஹிக்கடுவ", "hikkaduva hikaduwa", [6.1395, 80.1063], ""],
    ["bentota", "Bentota", "බෙන්තොට", "பெந்தோட்டை", "benthota bentotta", [6.4189, 80.006], ""],
    ["weligama", "Weligama", "වැලිගම", "வெலிகம", "weligame", [5.973, 80.4228], ""],
    ["tangalle", "Tangalle", "තංගල්ල", "தங்காலை", "tangalla thangalle", [6.0243, 80.7941], ""],
    ["matara", "Matara", "මාතර", "மாத்தறை", "mathara", [5.9495, 80.5304], ""],
    ["negombo", "Negombo", "මීගමුව", "நீர்கொழும்பு", "migamuwa meegamuwa", [7.1955, 79.8573], ""],
    ["kalutara", "Kalutara", "කළුතර", "களுத்துறை", "kaluthara", [6.5854, 79.9607], ""],
    ["wadduwa", "Wadduwa", "වාද්දුව", "வாத்துவ", "waduwa", [6.6363, 79.9528], ""],
    ["kitulgala", "Kitulgala", "කිතුල්ගල", "கித்துல்கல", "kithulgala", [6.9898, 80.4271], ""],
    ["haputale", "Haputale", "හපුතලේ", "ஹப்புத்தளை", "haputhale", [6.7654, 80.9526], ""],
    ["badulla", "Badulla", "බදුල්ල", "பதுளை", "badula", [6.9934, 81.055], ""],
    [
      "trincomalee",
      "Trincomalee",
      "ත්‍රිකුණාමලය",
      "திருகோணமலை",
      "trinco trikunamalaya",
      [8.5874, 81.2152],
      "",
    ],
    [
      "arugam-bay",
      "Arugam Bay",
      "ආරුගම්බේ",
      "அறுகம்பை",
      "arugambay pottuvil",
      [6.8404, 81.8368],
      "",
    ],
    [
      "batticaloa",
      "Batticaloa",
      "මඩකලපුව",
      "மட்டக்களப்பு",
      "madakalapuwa batti",
      [7.731, 81.6747],
      "",
    ],
    ["jaffna", "Jaffna", "යාපනය", "யாழ்ப்பாணம்", "yapanaya yalpanam", [9.669, 80.027], ""],
    [
      "polonnaruwa",
      "Polonnaruwa",
      "පොළොන්නරුව",
      "பொலன்னறுவை",
      "polonnaruva",
      [7.9619, 80.9952],
      "",
    ],
    [
      "tissamaharama",
      "Tissamaharama",
      "තිස්සමහාරාමය",
      "திஸ்ஸமகாராம",
      "tissa yala",
      [6.2792, 81.2877],
      "",
    ],
    [
      "hambantota",
      "Hambantota",
      "හම්බන්තොට",
      "அம்பாந்தோட்டை",
      "hambanthota",
      [6.1429, 81.1212],
      "",
    ],
  ] as Entry[]
).map(([id, name, si, ta, aliases, pin, url]) => ({
  id,
  name,
  si,
  ta,
  pin,
  source: url.startsWith("https") ? url : "https://www.srilanka.travel/" + url,
  keys: [id, name, si, ta, ...aliases.split(" ")].map(norm),
}));
function norm(s: string) {
  return s
    .normalize("NFC")
    .toLowerCase()
    .replace(/[\s\u200c\u200d.-]/gu, "");
}
export function search(s: string) {
  const key = norm(s);
  return cities
    .filter((c) => c.keys.some((k) => k.includes(key)))
    .sort((a, b) => Number(b.keys.includes(key)) - Number(a.keys.includes(key)));
}
export function resolve(s: string) {
  return cities.find((c) => c.keys.includes(norm(s)));
}
export function city(id: string) {
  return cities.find((c) => c.id === id)!;
}
export const isCity = (v: unknown) => cities.some((c) => c.id === v);
export type Guide = {
  origin: string;
  stops: string[];
  party: string;
  mode: string;
  request: string;
  pace: number;
};
export function guideOK(g: Guide, days: number) {
  return (
    !!g &&
    isCity(g.origin) &&
    Array.isArray(g.stops) &&
    g.stops.length > 0 &&
    g.stops.length <= days &&
    g.stops.every(isCity) &&
    new Set(g.stops).size === g.stops.length &&
    parties.includes(g.party) &&
    transport.includes(g.mode) &&
    typeof g.request === "string" &&
    g.request.length <= 600 &&
    [1, 2, 3].includes(g.pace)
  );
}
// Approximate map pins and planning allowances, not published admission prices.
type Spot = [string, string, string, number, number, number];
export const spots = (
  [
    ["colombo", "Galle Face Green", "Family Beaches", 6.924, 79.844, 0],
    ["colombo", "Gangaramaya Temple", "Temples Culture", 6.917, 79.856, 600],
    ["colombo", "Viharamahadevi Park", "Family Nature Low walking", 6.914, 79.861, 0],
    ["colombo", "Pettah Market", "Food Culture", 6.936, 79.852, 500],
    ["colombo", "Independence Square", "Culture Low walking", 6.905, 79.868, 0],
    ["kandy", "Temple of the Sacred Tooth Relic", "Temples Culture", 7.294, 80.641, 1500],
    ["kandy", "Kandy Lake viewpoint", "Nature Family Low walking", 7.29, 80.641, 0],
    ["kandy", "Peradeniya Botanical Gardens", "Family Nature", 7.268, 80.596, 2000],
    ["kandy", "Kandy Central Market", "Food", 7.292, 80.634, 500],
    ["kandy", "Bahirawakanda Buddha", "Temples", 7.296, 80.63, 500],
    ["ella", "Ravana Falls roadside view", "Waterfalls Nature Low walking", 6.84, 81.054, 0],
    ["ella", "Nine Arch Bridge", "Culture Nature", 6.877, 81.061, 0],
    ["ella", "Little Adam’s Peak", "Nature", 6.865, 81.063, 0],
    ["ella", "Ella town café break", "Food Family Low walking", 6.874, 81.048, 900],
    ["ella", "Dhowa Rock Temple", "Temples Culture", 6.865, 81.025, 500],
    ["nuwara-eliya", "Gregory Lake", "Nature Family Low walking", 6.956, 80.78, 600],
    ["nuwara-eliya", "Victoria Park", "Nature Family", 6.969, 80.767, 500],
    ["nuwara-eliya", "Lover’s Leap Falls", "Waterfalls Nature", 6.976, 80.79, 0],
    ["nuwara-eliya", "Seetha Amman Temple", "Temples Culture", 6.933, 80.811, 500],
    ["nuwara-eliya", "Tea and pastries in town", "Food Low walking", 6.97, 80.767, 900],
    ["galle", "Galle Fort lighthouse", "Culture Beaches", 6.024, 80.219, 0],
    ["galle", "Dutch Reformed Church", "Culture Low walking", 6.028, 80.217, 0],
    ["galle", "Unawatuna Beach", "Family Beaches", 6.009, 80.249, 0],
    ["galle", "Japanese Peace Pagoda", "Temples", 6.018, 80.238, 0],
    ["galle", "Pedlar Street cafés", "Food Low walking", 6.026, 80.217, 900],
    ["sigiriya", "Sigiriya Rock Fortress", "Culture Nature", 7.957, 80.76, 4500],
    ["sigiriya", "Sigiriya Museum", "Culture Family Low walking", 7.958, 80.752, 1000],
    ["sigiriya", "Pidurangala Rock", "Nature", 7.966, 80.761, 1000],
    ["sigiriya", "Village rice and curry", "Food Low walking", 7.95, 80.75, 800],
    ["dambulla", "Dambulla Cave Temple", "Temples Culture", 7.857, 80.649, 1500],
    ["dambulla", "Golden Temple grounds", "Temples Low walking", 7.856, 80.65, 500],
    ["dambulla", "Popham’s Arboretum", "Family Nature", 7.86, 80.68, 1000],
    ["dambulla", "Dambulla produce market", "Food", 7.867, 80.651, 300],
    ["anuradhapura", "Sri Maha Bodhi", "Temples Culture", 8.345, 80.397, 500],
    ["anuradhapura", "Ruwanwelisaya", "Temples", 8.35, 80.396, 500],
    ["anuradhapura", "Tissa Wewa viewpoint", "Nature Family Low walking", 8.335, 80.38, 0],
    ["anuradhapura", "Isurumuniya", "Culture Temples", 8.335, 80.39, 500],
    ["kegalle", "Pinnawala Open Zoo", "Family Nature", 7.296, 80.388, 1500],
    ["kegalle", "Kegalle town temple visit", "Temples Culture", 7.25, 80.346, 300],
    ["kegalle", "Kegalle town tea break", "Food Low walking", 7.25, 80.346, 500],
  ] as Spot[]
).map(([area, title, tags, lat, lon, fee]) => ({
  area,
  title,
  tags,
  pin: [lat, lon] as Point,
  fee,
  id: area + "-" + title.toLowerCase().replace(/[^a-z]+/g, "-"),
}));
export const km = (a: Point, b: Point) => Math.hypot(111 * (a[0] - b[0]), 110 * (a[1] - b[1]));
const ownSights = new Set(spots.map((s) => s.area));
/** How far a day trip goes, in km, from a town that has no sights listed for it. */
const reach = 30;
/** Whether a sight belongs in a town's days. */
export const inReach = (area: string, s: { area: string; pin: Point }) =>
  s.area === area || (!ownSights.has(area) && km(city(area).pin, s.pin) <= reach);

// Optional venue leads only. Never used for package prices or route coordinates.
export const restaurants: Record<string, [string, string]> = {
  colombo: ["The Bayleaf", "https://www.bayleafcolombo.com/"],
  kandy: ["Aloy Restaurant", "https://www.aloyrestaurant.com/"],
  galle: ["Shelter Beach Restaurant", "https://www.shelterbeach.com/"],
  ella: [
    "1903 The Dining Room",
    "https://www.brownshotels.com/newburghella/dining/1903-the-dining-room/",
  ],
  "nuwara-eliya": ["Elysian Hills", "https://elysianhills.lk/menu"],
  anuradhapura: ["Kompittu Restaurant & Bakers", "https://kompittu.com/"],
  dambulla: [
    "Kanchana Restaurant",
    "https://www.heritancehotels.com/kandalama/dining/kanchana-restaurant/",
  ],
  sigiriya: ["Wihara Restaurant", "https://restaurantguru.com/Wihara-Restaurant-PVT-LTD-Sigiriya"],
};

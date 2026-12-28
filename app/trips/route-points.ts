import {resolve} from "./sri-lanka";
import type { Item, Home } from "./model";
export type Point = [number, number];
export function validPoint(p: unknown): p is Point {
  return (
    Array.isArray(p) &&
    p.length === 2 &&
    p.every(Number.isFinite) &&
    Math.abs(p[0]) <= 90 &&
    Math.abs(p[1]) <= 180
  );
}
const points: Record<string, Point> = {
  cmb: [7.1808, 79.8841],
  sgn: [10.8188, 106.652],
  dad: [16.0439, 108.199],
  han: [21.2212, 105.8072],
  kul: [2.7456, 101.71],
  "ben thanh, district 1, ho chi minh city": [10.7725, 106.698],
  "my khe beach, da nang": [16.055, 108.247],
  "old quarter, hoan kiem, hanoi": [21.034, 105.85],
  "riverside, bang rak, bangkok": [13.724, 100.514],
  "beach road, central pattaya": [12.936, 100.882],
  "old town, phuket": [7.885, 98.389],
  hkt: [8.1132, 98.3169],
  pattaya: [12.9236, 100.8825],
  phuket: [7.884, 98.389],
  "rassada pier": [7.872, 98.414],
  "phi phi island": [7.739, 98.771],
  "kata beach": [7.819, 98.298],
  bkk: [13.69, 100.75],
  sin: [1.3644, 103.9915],
  dxb: [25.2532, 55.3657],
  "noi bai airport": [21.2212, 105.8072],
  "ho chi minh city": [10.7769, 106.7009],
  "ben thanh market": [10.7725, 106.698],
  "my tho": [10.36, 106.36],
  "da nang": [16.0544, 108.2022],
  "hoi an": [15.88, 108.338],
  hanoi: [21.0285, 105.8542],
  "ninh binh": [20.25, 105.975],
  "ha long bay": [20.91, 107.18],
  colombo: [6.927, 79.861],
  kandy: [7.29, 80.634],
  galle: [6.033, 80.217],
  ella: [6.867, 81.047],
  "nuwara eliya": [6.9497, 80.7891],
  sigiriya: [7.957, 80.76],
  mirissa: [5.949, 80.46],
  kegalle: [7.25, 80.346],
  negombo: [7.21, 79.84],
  jaffna: [9.66, 80.025],
  trincomalee: [8.588, 81.215],
  hikkaduwa: [6.139, 80.105],
  bangkok: [13.7563, 100.5018],
  singapore: [1.29, 103.852],
  "kuala lumpur": [3.139, 101.687],
  dubai: [25.2048, 55.27],
};
export function locate(name: string): Point | undefined {
  const key = name
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replaceAll("Đ", "D")
    .replaceAll("đ", "d")
    .trim()
    .toLowerCase()
    .replace(/^.*\(([a-z]{3})\)$/, "$1");
  const city=resolve(name); if(city)return city.pin;
  if (Object.hasOwn(points, key)) return points[key];
  const pair = key.split(",").map((s) => (s.trim() ? Number(s) : NaN));
  if (validPoint(pair)) return pair;
}
export type Stop = {
  home?: boolean;
  boundary?: string;
  item: Item;
  field: "from" | "to";
  name: string;
  point?: Point;
  flight: boolean;
};
export function hotelDay(items:Item[],day:number){
const hotels=items.filter(i=>i.type==="Stay"&&i.until>i.day).sort((a,b)=>b.day-a.day)
return {start:hotels.find(i=>i.day<day&&i.until>=day),finish:hotels.find(i=>i.day<=day&&i.until>day)}
}
export function routeStops(items: Item[], day: number, home?: Home) {
  const result: Stop[] = [];
  if (home && (day === 0 || day < 0)) {
    const item: Item = {
      id: "home",
      day: 0,
      until: 0,
      type: "Transport",
      from: home.place,
      to: "",
      time: home.time,
      end: "",
      title: "Leave home",
      cost: 0,
      booked: false,
      notes: "",
    };
    result.push({
      item,
      home: true,
      name: "Home · " + home.place,
      field: "from",
      flight: false,
      point: home.pin ?? locate(home.place),
    });
  }
  const {start,finish}=hotelDay(items,day)
  function hotelStop(h:Item,boundary:string,time:string){
    result.push({item:{...h,day,time},field:"from",boundary,point:h.fromPin??locate(h.from),flight:false,name:h.from})
  }
  if(start) hotelStop(start,start.until===day?"Check out":"Leave",start.until===day?start.end:"")
  for (const item of items
    .filter((i) => day < 0 || i.day === day)
    .sort((a, b) => a.day - b.day || a.time.localeCompare(b.time))) {
    for (const field of ["from", "to"] as const) {
      const name = item[field].trim();
      if (!name) continue;
      const point = item[field === "from" ? "fromPin" : "toPin"] ?? locate(name);
      const prev = result.at(-1);
      if (
        point &&
        prev?.point &&
        item.type !== "Stay" &&
        !prev.home &&
        prev.point[0] === point[0] &&
        prev.point[1] === point[1]
      )
        continue;
      result.push({
        item,
        field,
        name,
        point,
        flight: field === "to" && item.type === "Flight" && !!item.from.trim(),
      });
    }
  }
  if(finish && result.at(-1)?.item.id!==finish.id)hotelStop(finish,"Return","")
  return result;
}

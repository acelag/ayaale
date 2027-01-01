import { normalize } from "./contact";
import { interests, isCity, parties, transport } from "./trips/sri-lanka";

/** What a traveller has told us about themselves, to fill in forms for them. All of it is optional. */
export type Traveller = {
  name: string;
  /** With its country code. Only for us, so it is never sent to trips or hotels. */
  phone: string;
  /** The town their trips usually start in. */
  home: string;
  /** How many usually travel, or 0 if they haven't said. */
  people: number;
  party: string;
  mode: string;
  /** 1 is relaxed and 3 is active. 0 if they haven't said. */
  pace: number;
  interests: string[];
};
export const nobody: Traveller = {
  name: "",
  phone: "",
  home: "",
  people: 0,
  party: "",
  mode: "",
  pace: 0,
  interests: [],
};
export const longestName = 40;
export const paces = ["Relaxed", "Balanced", "Active"];

/** Keeps what makes sense and leaves out the rest. */
export function cleanTraveller(value: unknown): Traveller {
  const v = (value && typeof value === "object" ? value : {}) as Record<string, unknown>;
  const known = (x: unknown, list: string[]) => (list.includes(x as string) ? (x as string) : "");
  const whole = (x: unknown, most: number) => {
    const n = Number(x);
    return Number.isInteger(n) && n > 0 && n <= most ? n : 0;
  };
  const name = typeof v.name === "string" ? v.name : "";
  return {
    name: [...name.replace(/[\p{Cc}\s]+/gu, " ").trim()].slice(0, longestName).join("").trim(),
    phone: normalize(v.phone),
    home: isCity(v.home) ? (v.home as string) : "",
    people: whole(v.people, 100),
    party: known(v.party, parties),
    mode: known(v.mode, transport),
    pace: whole(v.pace, paces.length),
    interests: interests.filter((x) => Array.isArray(v.interests) && v.interests.includes(x)),
  };
}

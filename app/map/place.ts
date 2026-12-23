export const categories = [
  "Beaches",
  "Nature",
  "Heritage",
  "Temples",
  "Waterfalls",
  "Food",
  "Wildlife",
  "Other",
];
export type Place = {
  id: string;
  name: string;
  town: string;
  district: string;
  category: string;
  description: string;
  lat: number;
  lng: number;
  published: boolean;
  photo: boolean;
  revision: string;
};
export const inBounds = (lat: number, lng: number) =>
  Number.isFinite(lat) &&
  Number.isFinite(lng) &&
  lat >= 5.8 &&
  lat <= 10 &&
  lng >= 79.45 &&
  lng <= 82;

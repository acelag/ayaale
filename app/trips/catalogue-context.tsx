"use client";
import { createContext, useContext } from "react";
import type { Catalogue } from "../map/catalogue";
const Context = createContext<Catalogue>([]);
export function CatalogueProvider({
  value,
  children,
}: {
  value: Catalogue;
  children: React.ReactNode;
}) {
  return <Context.Provider value={value}>{children}</Context.Provider>;
}
export const useCatalogue = () => useContext(Context);

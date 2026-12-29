import { clean, home } from "./currencies";

const code = /^[A-Z]{3}$/;
export const largest = 1e15;
/** Reads a shared or reloaded address. A price linked from an offer has only the amount, in rupees. */
export function readConverter(params: { get(name: string): string | null }) {
  const given = params.get("amount") ?? "";
  const amount = /^\d{1,16}(\.\d{1,12})?$/.test(given) ? clean(given) : "";
  const from = params.get("from") ?? "",
    to = params.get("to") ?? "";
  const pair =
    code.test(from) && code.test(to) && from !== to && (from === home || to === home)
      ? [from, to]
      : undefined;
  return {
    amount: Number(amount) <= largest ? amount : "",
    pair,
  };
}
export function converterAddress(amount: string, source: string, target: string) {
  if (amount === "10000" && source === home && target === "USD") return "/currency-converter";
  const params = new URLSearchParams();
  const value = amount.replace(/\.$/, "").replace(/^\./, "0.");
  if (value) params.set("amount", value);
  params.set("from", source);
  params.set("to", target);
  return "/currency-converter?" + params;
}

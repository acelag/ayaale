"use client";
import Link from "next/link";
import { about } from "./currency-converter/rates";
import { useMyCurrency } from "./my-currency";

/** A rupee price in the visitor's currency, once they have chosen one in the converter. */
export default function AboutPrice({ lkr }: { lkr: number }) {
  const { code, rate } = useMyCurrency();
  if (!rate) return null;
  return <span className="about-price">About {about(lkr * rate, code)}</span>;
}
/** The same on an offer's own page, with a way to choose the currency. */
export function AboutPriceLink({ lkr }: { lkr: number }) {
  const { code, rate } = useMyCurrency();
  return (
    <Link
      className="about-price-link"
      prefetch={false}
      href={"/currency-converter?amount=" + lkr + (code ? "&from=LKR&to=" + code : "")}
    >
      {rate ? "About " + about(lkr * rate, code) : "See this price in your currency"}
    </Link>
  );
}

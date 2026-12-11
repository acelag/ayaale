import type { Metadata } from "next";
import Explore from "./ayaale-explore";

export const metadata: Metadata = { title: "Explore — Where can your budget take you?", description: "Discover Asian destinations based on your travel budget.", robots: { index: false, follow: false } };

export default function Home() { return <Explore />; }

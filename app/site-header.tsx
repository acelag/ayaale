import { session } from "./gate";
import { member } from "./account/session";
import Navigation from "./navigation";

export default async function SiteHeader({ preview }: { preview: boolean }) {
  const role = (await session("super"))
    ? "super"
    : (await session("hotel"))
      ? "hotel"
      : (await member())
        ? "traveller"
        : "guest";
  return <Navigation role={role} preview={preview} />;
}

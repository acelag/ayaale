import { session } from "./gate";
import { member } from "./account/session";
import Navigation from "./navigation";

export default async function SiteHeader({ preview }: { preview: boolean }) {
  const user = await member();
  const role = (await session("super"))
    ? "super"
    : (await session("hotel"))
      ? "hotel"
      : user
        ? "traveller"
        : "guest";
  return <Navigation role={role} account={user?.value} preview={preview} />;
}

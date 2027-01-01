import { cleanContact } from "../../contact";
import { session } from "../../gate";
import { registerHotel, removeHotel, setApproval } from "../hotels/store";
import { addOffers, read, removeOffersOf } from "../offers/store";
import { testOffers } from "./offers";
import {
  createTester,
  deleteLogin,
  findTester,
  resetPassword,
  setTesterOff,
  testers,
  testingOpen,
  type Tester,
} from "./store";

const reply = (value: unknown, status = 200) =>
  Response.json(value, { status, headers: { "Cache-Control": "private, no-store" } });
const fail = (message: string, status = 400) => reply({ message }, status);
async function overview() {
  const [list, offers, open] = await Promise.all([testers(), read(), testingOpen()]);
  return {
    open,
    testers: list
      .sort((a, b) => b.created.localeCompare(a.created))
      .map((t) => ({ ...t, offers: offers.filter((h) => h.accountId === t.id).length })),
  };
}
/** Offers go first, so nothing is left on the site if a later step fails. */
async function remove(t: Tester) {
  await removeOffersOf(t.id);
  if (t.role === "hotel") await removeHotel(t.id);
  await deleteLogin(t.id);
}
export async function GET() {
  if (!(await session("super"))) return fail("Please sign in.", 403);
  try {
    return reply(await overview());
  } catch {
    return fail("Could not load the test logins. Try again.", 503);
  }
}
export async function POST(req: Request) {
  const origin = req.headers.get("origin");
  if (
    !origin ||
    !URL.canParse(origin) ||
    new URL(origin).host !== req.headers.get("host") ||
    req.headers.get("content-type") !== "application/json" ||
    !(await session("super"))
  )
    return fail("Please sign in.", 403);
  const { action, id, name, role, phone } = (await req.json().catch(() => null)) ?? {};
  try {
    if (action === "create") {
      const label = typeof name === "string" ? name.trim() : "";
      if (!label || label.length > 60 || (role !== "hotel" && role !== "traveller"))
        return fail("Enter a name and choose partner or traveller.");
      const { tester, password } = await createTester(label, role);
      if (role === "hotel") {
        try {
          await registerHotel(tester.id, tester.username + "@testers.ayaale.com");
          await setApproval(tester.id, true);
        } catch (e) {
          await deleteLogin(tester.id);
          throw e;
        }
      }
      return reply({ ...(await overview()), login: { ...tester, password } });
    }
    if (action === "remove-all") {
      for (const t of await testers()) await remove(t);
      return reply(await overview());
    }
    // Only a tester's own account can be changed here, never a real one.
    const tester = typeof id === "string" ? await findTester(id) : null;
    if (!tester) return fail("This test login no longer exists. Refresh the page.", 404);
    if (action === "password")
      return reply({
        ...(await overview()),
        login: { ...tester, password: await resetPassword(tester.id) },
      });
    if (action === "off" || action === "on") await setTesterOff(tester.id, action === "off");
    else if (action === "remove") await remove(tester);
    else if (action === "offers" && tester.role === "hotel") {
      const number = typeof phone === "string" ? phone.trim() : "";
      const contact = cleanContact({ method: "both", phone: number, whatsapp: number });
      if (number && !contact) return fail("Enter a valid phone number, or leave it empty.");
      await addOffers(testOffers(tester.id, contact ?? undefined));
    } else return fail("Invalid request.");
    return reply(await overview());
  } catch {
    return fail(
      action === "remove" || action === "remove-all"
        ? "Not everything could be removed. Check that the latest Supabase update has been run, then try again."
        : "Could not save the change. Refresh and try again.",
      503,
    );
  }
}

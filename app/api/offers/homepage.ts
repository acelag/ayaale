import { automatic, slideStatus, validBanners, type Banners } from "../../banners";
import type { Hotel } from "../../card";
import type { Settings } from "../../gate";
import { withProfiles } from "./profiles";
import { publicOffers } from "./store";

export type Homepage = { offers: Hotel[]; banners: Banners };

/** What visitors may see on the home page. Callers must check that the visitor is allowed in. */
export async function homepage(site: Settings | null): Promise<Homepage> {
  const offers = (await withProfiles(await publicOffers())).map((offer) => {
    // Which account owns an offer is private.
    const shown = { ...offer };
    delete shown.accountId;
    return shown;
  });
  const config = validBanners(site?.banners) ? site.banners : automatic;
  return {
    offers,
    banners: {
      style: config.style,
      seconds: config.seconds,
      slides: config.slides
        .filter((s) => offers.some((h) => h.id === s.id))
        .map((s) =>
          slideStatus(s, Date.now()) === "Live"
            ? s
            : {
                id: s.id,
                enabled: false,
                headline: "",
                accent: "",
                description: "",
                start: "",
                end: "",
              },
        ),
    },
  };
}
/** The same, to send with the page. If it is slow or fails, the browser asks for it instead. */
export async function firstOffers(site: Settings | null) {
  const late = new Promise<undefined>((resolve) => setTimeout(() => resolve(undefined), 4000));
  const loaded = homepage(site).then(
    (data) => ({ ...data, at: Date.now() }),
    () => undefined,
  );
  return Promise.race([loaded, late]);
}

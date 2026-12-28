import PackingIcon from "./packing-icon";
import type { Bag } from "./model";
import "./packing.css";

function bag(name: string, items: string[] = []): Bag {
  return { name, contents: items.map((name) => ({ name, packed: false })) };
}
const starter = [
  bag("Personal item", [
    "Passport or ID",
    "Visa and entry documents",
    "Tickets and hotel bookings",
    "Travel insurance details",
    "Wallet, cards and cash",
    "Phone and charger",
    "Essential medication",
    "Power bank",
  ]),
  bag("Carry-on", [
    "Change of clothes",
    "Travel adapter",
    "Headphones",
    "Toothbrush and toothpaste",
    "Empty water bottle",
    "Glasses or contacts",
  ]),
  bag("Checked luggage", [
    "Outfits",
    "Underwear and socks",
    "Sleepwear",
    "Walking shoes",
    "Toiletries",
    "Sunscreen",
    "Rain jacket",
    "Laundry bag",
  ]),
];
const fields = ["height", "width", "depth", "weight", "limit"] as const;

export default function Packing({
  bags = starter,
  save,
}: {
  bags?: Bag[];
  save: (bags: Bag[]) => void;
}) {
  const items = bags.flatMap((b) => b.contents);
  const done = items.filter((c) => c.packed).length;
  const weight = bags.reduce((sum, b) => sum + (b.weight ?? 0), 0);
  return (
    <details className="packing" open>
      <summary>
        <strong>Packing & luggage</strong>
        <span>
          {done}/{items.length} packed
        </span>
        <progress aria-label="Packing progress" value={done} max={items.length || 1} />
      </summary>
      <p>
        {bags.length} {bags.length === 1 ? "bag" : "bags"} ·{" "}
        {weight ? weight.toLocaleString() + " kg recorded" : "No weights entered"}. Check your
        ticket for baggage limits.
      </p>
      {bags.map((b, i) => {
        function edit(patch: Partial<Bag>) {
          save(bags.map((x, j) => (j === i ? { ...x, ...patch } : x)));
        }
        const over = b.limit && b.weight && b.weight > b.limit;
        return (
          <section key={i + b.name} aria-label={b.name}>
            <div className="bag-line">
              <PackingIcon name={b.name} />
              <strong>{b.name}</strong>
              <span>
                {b.contents.filter((c) => c.packed).length}/{b.contents.length}
              </span>
              <button
                aria-label={"Remove " + b.name}
                onClick={() => {
                  if (confirm("Remove " + b.name + " and its checklist?"))
                    save(bags.filter((_, j) => j !== i));
                }}
              >
                Remove bag
              </button>
            </div>
            <div className="bag-size">
              {fields.map((field) => (
                <label key={field}>
                  {field[0].toUpperCase() + field.slice(1)} (
                  {field === "weight" || field === "limit" ? "kg" : "cm"})
                  <input
                    key={String(b[field])}
                    type="number"
                    inputMode="decimal"
                    min="0.01"
                    step="any"
                    placeholder="—"
                    defaultValue={b[field]}
                    onBlur={(e) => {
                      const el = e.currentTarget;
                      if (!el.reportValidity()) {
                        el.value = String(b[field] ?? "");
                        return;
                      }
                      const value = el.value ? el.valueAsNumber : undefined;
                      if (value !== b[field]) edit({ [field]: value });
                    }}
                  />
                </label>
              ))}
            </div>
            {over && (
              <p role="alert">Over your limit by {Number((b.weight! - b.limit!).toFixed(3))} kg</p>
            )}
            {b.contents.map((c, k) => (
              <div className="bag-line" key={k}>
                <label>
                  <input
                    type="checkbox"
                    checked={c.packed}
                    onChange={() =>
                      edit({
                        contents: b.contents.map((x, j) =>
                          j === k ? { ...x, packed: !x.packed } : x,
                        ),
                      })
                    }
                  />
                  <PackingIcon name={c.name} />
                  <span>{c.name}</span>
                </label>
                {bags.length > 1 && (
                  <select
                    aria-label={"Move " + c.name}
                    value=""
                    onChange={(e) => {
                      const dest = Number(e.target.value);
                      save(
                        bags.map((x, j) =>
                          j === i
                            ? { ...x, contents: x.contents.filter((_, n) => n !== k) }
                            : j === dest
                              ? { ...x, contents: [...x.contents, c] }
                              : x,
                        ),
                      );
                    }}
                  >
                    <option value="" disabled>
                      Move
                    </option>
                    {bags.map(
                      (x, j) =>
                        j !== i && (
                          <option key={j} value={j}>
                            {x.name}
                          </option>
                        ),
                    )}
                  </select>
                )}
                <button
                  aria-label={"Remove " + c.name}
                  onClick={() => edit({ contents: b.contents.filter((_, j) => j !== k) })}
                >
                  ×
                </button>
              </div>
            ))}
            <Add
              label="item"
              add={(name) => edit({ contents: [...b.contents, { name, packed: false }] })}
            />
          </section>
        );
      })}
      <Add label="bag" add={(name) => save([...bags, bag(name)])} />
    </details>
  );
}

function Add({ label, add }: { label: string; add: (name: string) => void }) {
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        const name = String(new FormData(e.currentTarget).get("name")).trim();
        if (name) {
          add(name);
          e.currentTarget.reset();
        }
      }}
    >
      <input
        name="name"
        required
        maxLength={90}
        placeholder={label === "bag" ? "Bag name" : "Item, e.g. 3 T-shirts"}
        aria-label={"New " + label}
      />
      <button>＋ Add {label}</button>
    </form>
  );
}

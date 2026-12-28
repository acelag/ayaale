export type Payment = {
  id: string;
  title: string;
  cents: number;
  payer: string;
  people: string[];
  transfer: boolean;
};
export type Board = {
  decisions?: { activity: string; wasLocked: boolean }[];
  payments: Payment[];
  gear: { id: string; title: string; assigned: string; packed: boolean }[];
  votes: { activity: string; user: string; choice: string }[];
  comments: { id: string; user: string; text: string; at: string; activity: string }[];
  events: { id: string; user: string; at: string; text: string }[];
  former: { id: string; name: string }[];
};
export function emptyBoard(): Board {
  return { payments: [], gear: [], votes: [], comments: [], events: [], former: [] };
}
export function ledger(payments: Payment[]) {
  const balances = new Map<string, number>();
  function add(id: string, value: number) {
    balances.set(id, (balances.get(id) ?? 0) + value);
  }
  for (const p of payments) {
    add(p.payer, p.cents);
    const n = p.people.length;
    p.people.forEach((id, i) => add(id, -Math.floor(p.cents / n) - (i < p.cents % n ? 1 : 0)));
  }
  const creditors = [...balances].filter(([, x]) => x > 0);
  const transfers: { from: string; to: string; cents: number }[] = [];
  for (const [from, balance] of balances) {
    let due = -balance;
    for (const c of creditors) {
      if (due <= 0) break;
      const cents = Math.min(due, c[1]);
      if (cents > 0) transfers.push({ from, to: c[0], cents });
      due -= cents;
      c[1] -= cents;
    }
  }
  return { balances, transfers };
}

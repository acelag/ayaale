"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState, useSyncExternalStore } from "react";
import { lastList, openedFromList, wasOpenedFromList } from "../../last-list";

const never = () => () => {};

export default function BackLink({ id }: { id: string }) {
  const router = useRouter();
  const [direct] = useState(() => wasOpenedFromList(id));
  useEffect(() => openedFromList(""), []);
  const address = useSyncExternalStore(never, lastList, () => "");
  return (
    <Link
      // The larger tap area takes up the same space as before.
      className="-mt-3 mb-2 inline-flex min-h-11 items-center text-sm font-semibold text-[#14624f]"
      href={address || "/#offers"}
      onNavigate={(e) => {
        if (!direct) return;
        // Straight back to the same place in the list.
        e.preventDefault();
        router.back();
      }}
    >
      {address.startsWith("/map") ? "← Back to map" : address ? "← Back to offers" : "← All offers"}
    </Link>
  );
}

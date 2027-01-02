"use client";
import { createContext, useContext, useState, type ReactNode } from "react";
import { useSearchParams } from "next/navigation";

// Only share non-secret fields between methods in this tab. A role change starts fresh.
function useFields() {
  const [email, setEmail] = useState("");
  const [remember, setRemember] = useState(false);
  return { email, setEmail, remember, setRemember };
}
const Draft = createContext<ReturnType<typeof useFields> | null>(null);
function Fields({ children }: { children: ReactNode }) {
  const fields = useFields();
  return <Draft.Provider value={fields}>{children}</Draft.Provider>;
}
export default function SignInDraft({ children }: { children: ReactNode }) {
  const params = useSearchParams();
  return <Fields key={params.get("role") === "hotel" ? "hotel" : "traveller"}>{children}</Fields>;
}
export function useSignInDraft() {
  const fields = useContext(Draft);
  if (!fields) throw Error("Missing sign-in draft");
  return fields;
}

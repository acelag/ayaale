import type { ReactNode } from "react";
import SignInDraft from "./sign-in-draft";
export default function AccountLayout({ children }: { children: ReactNode }) {
  return <SignInDraft>{children}</SignInDraft>;
}

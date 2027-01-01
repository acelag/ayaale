import { localTesting } from "./local-testing";
const labels = { hotel: "Partner Admin", super: "Super Admin", traveller: "Traveller" };
export default function TestLogin({ role }: { role: keyof typeof labels }) {
  if (!localTesting) return null;
  return (
    <form action="/access" method="post" className="my-4">
      <button className="publish w-full" name="action" value={"test-" + role}>
        Test sign in as {labels[role]}
      </button>
    </form>
  );
}

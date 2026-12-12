export default function Login({ owner = false, error }: { owner?: boolean; error?: string }) {
  return (
    <form className="entry" method="post" action="/access">
      <input type="hidden" name="action" value={owner ? "owner" : "guest"} />
      <label htmlFor="secret">{owner ? "Owner password" : "Private preview PIN"}</label>
      <div>
        <input
          id="secret"
          type="password"
          name="secret"
          required
          inputMode={owner ? "text" : "numeric"}
          autoComplete={owner ? "current-password" : "off"}
          pattern={owner ? undefined : "[0-9]{6,12}"}
          maxLength={owner ? 128 : 12}
          placeholder={owner ? "Enter owner password" : "Enter PIN"}
        />
        <button className="publish">{owner ? "Sign in" : "Enter"}</button>
      </div>
      {error && (
        <p role="alert">
          {error === "limited"
            ? "Too many attempts. Try again in 10 minutes."
            : error === "offline"
              ? "Preview temporarily unavailable. Please try again later."
              : owner
                ? "Incorrect password."
                : "Incorrect PIN. Please try again."}
        </p>
      )}
    </form>
  );
}

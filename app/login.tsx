"use client";
import { useState } from "react";
export default function Login({
  offerId,
  trips = false,
  destinations = false,
  calendar = false,
  converter = false,
  role = "guest",
  error,
}: {
  offerId?: string;
  trips?: boolean;
  destinations?: boolean;
  calendar?: boolean;
  converter?: boolean;
  role?: "guest" | "super" | "hotel";
  error?: string;
}) {
  const owner = role !== "guest";
  const [show, setShow] = useState(false);
  return (
    <form className="entry" method="post" action="/access">
      {offerId && <input type="hidden" name="destination" value={`offers/${offerId}`} />}
      {destinations && <input type="hidden" name="destination" value="destinations" />}
      {calendar && <input type="hidden" name="destination" value="calendar" />}
      {converter && <input type="hidden" name="destination" value="currency-converter" />}
      {trips && <input type="hidden" name="destination" value="trips" />}
      <input type="hidden" name="action" value={role} />
      <label htmlFor="secret">{owner ? "Password" : "Private preview PIN"}</label>
      <div>
        <input
          id="secret"
          type={owner && show ? "text" : "password"}
          name="secret"
          required
          inputMode={owner ? "text" : "numeric"}
          autoComplete={owner ? "current-password" : "off"}
          pattern={owner ? undefined : "[0-9]{6,12}"}
          maxLength={owner ? 128 : 12}
          placeholder={owner ? "Enter password" : "Enter PIN"}
        />
        {owner ? (
          <button type="button" aria-controls="secret" onClick={() => setShow(!show)}>
            {show ? "Hide" : "Show"}
          </button>
        ) : (
          <button className="publish">Enter</button>
        )}
      </div>
      {error && (
        <p role="alert">
          {error === "limited"
            ? "Too many attempts. Try again in 10 minutes."
            : error === "offline"
              ? "Sign-in temporarily unavailable. Please try again later."
              : owner
                ? "Incorrect password."
                : "Incorrect PIN. Please try again."}
        </p>
      )}
      {owner && <button className="publish">Sign in</button>}
    </form>
  );
}

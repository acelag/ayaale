import { useState } from "react";
import { blankContact, type Contact, contactProblems, initialContact } from "./contact";
export function ContactFields({
  value = initialContact,
  change,
  optional,
  checked,
}: {
  value?: Contact;
  change: (c: Contact) => void;
  /** Numbers may be left out, but not half of them. */
  optional?: boolean;
  /** Shows what is missing, not only what was typed wrongly. */
  checked?: boolean;
}) {
  const required = !optional || !blankContact(value);
  const [left, setLeft] = useState({ phone: false, whatsapp: false });
  const problems = required ? contactProblems(value) : {};
  /** A number is judged once the person has moved on from it. */
  const box = (key: "phone" | "whatsapp") => {
    const text = problems[key];
    const shown = !!text && (checked || (left[key] && !!value[key].trim()));
    return {
      input: {
        required,
        type: "tel",
        autoComplete: "tel",
        maxLength: 30,
        value: value[key],
        "data-field": key,
        "aria-invalid": shown || undefined,
        "aria-describedby": shown ? "problem-" + key : undefined,
        onBlur: () => setLeft((l) => ({ ...l, [key]: true })),
        // An empty box already has the browser's own message.
        ref: (el: HTMLInputElement | null) =>
          el?.setCustomValidity(value[key].trim() ? (text ?? "") : ""),
      },
      note: shown && (
        <small id={"problem-" + key} className="field-problem">
          {text}
        </small>
      ),
    };
  };
  const phone = box("phone"),
    whatsapp = box("whatsapp");
  return (
    <div className="contact-fields wide">
      <label>
        How can guests contact you?
        <select
          value={value.method}
          onChange={(e) => change({ ...value, method: e.target.value as Contact["method"] })}
        >
          <option value="both">Phone and WhatsApp</option>
          <option value="phone">Phone only</option>
          <option value="whatsapp">WhatsApp only</option>
        </select>
      </label>
      {value.method !== "whatsapp" && (
        <label>
          Phone number
          <input
            {...phone.input}
            placeholder="0XX XXX XXXX"
            onChange={(e) => change({ ...value, phone: e.target.value })}
          />
          {phone.note}
        </label>
      )}
      {value.method !== "phone" && (
        <label>
          WhatsApp number
          <input
            {...whatsapp.input}
            placeholder="0XX XXX XXXX"
            onChange={(e) => change({ ...value, whatsapp: e.target.value })}
          />
          {whatsapp.note}
        </label>
      )}
      {value.method === "both" && value.phone && value.phone !== value.whatsapp && (
        <button type="button" onClick={() => change({ ...value, whatsapp: value.phone })}>
          Use phone number for WhatsApp
        </button>
      )}
      <small>
        {optional
          ? "New offers start with these numbers. Offers you already have keep their own."
          : "Selected numbers will appear on the offer."}{" "}
        Use a Sri Lankan number or include the country code.
      </small>
    </div>
  );
}

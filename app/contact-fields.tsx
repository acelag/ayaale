import { blankContact, type Contact, initialContact } from "./contact";
export function ContactFields({
  value = initialContact,
  change,
  optional,
}: {
  value?: Contact;
  change: (c: Contact) => void;
  /** Numbers may be left out, but not half of them. */
  optional?: boolean;
}) {
  const required = !optional || !blankContact(value);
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
            required={required}
            type="tel"
            maxLength={30}
            placeholder="0XX XXX XXXX"
            value={value.phone}
            onChange={(e) => change({ ...value, phone: e.target.value })}
          />
        </label>
      )}
      {value.method !== "phone" && (
        <label>
          WhatsApp number
          <input
            required={required}
            type="tel"
            maxLength={30}
            placeholder="+94 XX XXX XXXX"
            value={value.whatsapp}
            onChange={(e) => change({ ...value, whatsapp: e.target.value })}
          />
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

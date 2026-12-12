import { type Contact, initialContact } from "./contact";
export function ContactFields({
  value = initialContact,
  change,
}: {
  value?: Contact;
  change: (c: Contact) => void;
}) {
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
            required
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
            required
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
        Selected numbers will appear on the offer. Use a Sri Lankan number or include the country
        code.
      </small>
    </div>
  );
}

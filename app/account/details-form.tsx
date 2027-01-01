import { longestName, paces, type Traveller } from "../traveller";
import { cities, interests, parties, transport } from "../trips/sri-lanka";

const towns = cities
  .map(({ id, name }) => [id, name] as const)
  .sort((a, b) => a[1].localeCompare(b[1]));

/** A traveller's own details, which fill in the trip forms for them. */
export default function DetailsForm({
  account,
  details,
  save,
}: {
  account: string;
  details: Traveller;
  /** Saves without leaving the page. */
  save?: (form: HTMLFormElement) => void;
}) {
  return (
    <form
      method="post"
      action="/account/details"
      className="yours-details"
      onSubmit={
        save &&
        ((e) => {
          e.preventDefault();
          save(e.currentTarget);
        })
      }
    >
      <input type="hidden" name="account" value={account} />
      <h2>Your details</h2>
      <p>All optional. Your name and travel habits fill in new trips, where you can change them.</p>
      <div className="yours-fields">
        <label className="wide">
          Name
          <input
            name="name"
            autoComplete="name"
            maxLength={longestName}
            defaultValue={details.name}
            placeholder="What should we call you?"
          />
        </label>
        <label className="wide">
          Phone number
          <input
            name="phone"
            type="tel"
            autoComplete="tel"
            maxLength={30}
            pattern="[+0-9 \(\)\-]{8,30}"
            title="A phone number, with the country code if it isn’t Sri Lankan"
            defaultValue={details.phone}
            placeholder="07X XXX XXXX"
            aria-describedby="phone-use"
          />
          <small id="phone-use">
            Only Ayaale sees this, in case we need to reach you about your account. Add the country
            code if it isn’t Sri Lankan.
          </small>
        </label>
        <label className="wide">
          Where your trips usually start
          <select name="home" defaultValue={details.home}>
            <option value="">Not set</option>
            {towns.map(([id, name]) => (
              <option key={id} value={id}>
                {name}
              </option>
            ))}
          </select>
        </label>
      </div>
      <h3>How you usually travel</h3>
      <div className="yours-fields">
        <label>
          Travellers
          <input
            name="people"
            type="number"
            inputMode="numeric"
            min="1"
            max="100"
            defaultValue={details.people || ""}
            placeholder="Not set"
          />
        </label>
        <label>
          Travel party
          <select name="party" defaultValue={details.party}>
            <option value="">Not set</option>
            {parties.map((x) => (
              <option key={x}>{x}</option>
            ))}
          </select>
        </label>
        <label>
          Transport
          <select name="mode" defaultValue={details.mode}>
            <option value="">Not set</option>
            {transport.map((x) => (
              <option key={x}>{x}</option>
            ))}
          </select>
        </label>
        <label>
          Pace
          <select name="pace" defaultValue={details.pace || ""}>
            <option value="">Not set</option>
            {paces.map((x, i) => (
              <option key={x} value={i + 1}>
                {x}
              </option>
            ))}
          </select>
        </label>
      </div>
      <fieldset>
        <legend>Interests</legend>
        {interests.map((x) => (
          <label key={x}>
            <input
              type="checkbox"
              name="interests"
              value={x}
              defaultChecked={details.interests.includes(x)}
            />
            <span>{x}</span>
          </label>
        ))}
      </fieldset>
      <button className="email">Save details</button>
    </form>
  );
}

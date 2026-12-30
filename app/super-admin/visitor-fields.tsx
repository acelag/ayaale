import DatePicker from "../calendar/date-picker";
import { useState } from "react";
import { cities } from "../trips/sri-lanka";
import { days, feeLabels } from "../map/visit";
import type { Place } from "../map/place";
export default function VisitorFields({ place }: { place: Partial<Place> }) {
  const v = place.visit ?? {};
  const [noEntry, setNoEntry] = useState(!!v.entryNotApplicable);
  return (
    <>
      <h3>Names and trip planning</h3>
      <div className="place-fields">
        <label>
          Sinhala name
          <input lang="si" name="si" maxLength={500} defaultValue={v.si} />
        </label>
        <label>
          Tamil name
          <input lang="ta" name="ta" maxLength={500} defaultValue={v.ta} />
        </label>
        <label>
          Other spellings, separated by commas
          <input name="aliases" maxLength={500} defaultValue={v.aliases} />
        </label>
        <label>
          Planner area
          <select name="area" defaultValue={place.area ?? ""}>
            <option value="">Match town or district</option>
            {cities.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>
        </label>
      </div>
      <h3>Plan a visit</h3>
      <p>Leave unknown details blank. All times are local to Sri Lanka.</p>
      <fieldset>
        <legend>Open days</legend>
        <div className="visit-days">
          {days.map((d, i) => (
            <label key={d} className="place-check">
              <input
                type="checkbox"
                name="weekday"
                value={i}
                defaultChecked={v.week?.includes(i)}
              />
              {d}
            </label>
          ))}
        </div>
      </fieldset>
      <div className="place-fields">
        <label>
          Opens
          <input type="time" name="opens" defaultValue={v.opens} />
        </label>
        <label>
          Closes
          <input type="time" name="closes" defaultValue={v.closes} />
        </label>
        <label>
          Last admission
          <input type="time" name="last" defaultValue={v.last} />
        </label>
        <label>
          Typical visit (minutes)
          <input type="number" min={1} max={1440} name="duration" defaultValue={v.duration} />
        </label>
        <label>
          Closed from
          <DatePicker label="Closed from" name="closedFrom" defaultValue={v.closedFrom} />
        </label>
        <label>
          Closed through
          <DatePicker label="Closed through" name="closedTo" defaultValue={v.closedTo} />
        </label>
        {(
          [
            ["best", "Best months"],
            ["season", "Seasonal restrictions"],
            ["parking", "Parking directions"],
            ["tips", "Local tips"],
          ] as const
        ).map(([key, label]) => (
          <label key={key}>
            {label}
            <textarea name={key} rows={2} maxLength={500} defaultValue={v[key]} />
          </label>
        ))}
      </div>
      <h3>Entry and parking fees</h3>
      <label className="place-check">
        <input
          type="checkbox"
          name="entryNotApplicable"
          checked={noEntry}
          onChange={(e) => setNoEntry(e.target.checked)}
        />
        Entry fee not applicable
      </label>
      {noEntry && <p>Saving removes ticket prices. Parking is separate.</p>}
      <div hidden={noEntry}>
        <label>
          Foreign ticket currency
          <select
            disabled={noEntry}
            name="foreignCurrency"
            defaultValue={v.foreignCurrency ?? "LKR"}
          >
            <option value="LKR">LKR · Sri Lankan rupees</option>
            <option value="USD">USD · US dollars</option>
          </select>
        </label>
        <p>
          Local tickets and parking use LKR. Enter 0 for free admission. A blank fee stays unknown.
        </p>
        <div className="place-fields">
          {Object.entries(feeLabels)
            .filter(([key]) => key !== "parkingFee")
            .map(([key, label]) => (
              <label key={key}>
                {label}
                <input
                  type="number"
                  min={0}
                  max={100000000}
                  step="0.01"
                  disabled={noEntry}
                  name={key}
                  placeholder="Unknown"
                  defaultValue={v[key as keyof typeof feeLabels]}
                />
              </label>
            ))}
        </div>
      </div>
      <label>
        Parking (LKR)
        <input
          type="number"
          name="parkingFee"
          min={0}
          max={100000000}
          step="0.01"
          placeholder="Unknown"
          defaultValue={v.parkingFee}
        />
      </label>
      <label>
        Visitor contact number
        <input name="phone" type="tel" maxLength={30} defaultValue={v.phone} />
      </label>
      <h3>Verification</h3>
      <label>
        Visitor information URL
        <input
          type="url"
          name="source"
          maxLength={500}
          defaultValue={v.source}
          placeholder="https://"
        />
      </label>
      <div className="place-fields">
        <label>
          Last checked
          <DatePicker label="Last checked" name="checked" defaultValue={v.checked} />
        </label>
        <label>
          Next review
          <DatePicker label="Next review" name="review" defaultValue={v.review} />
        </label>
      </div>
      <label className="place-check">
        <input name="entrance" type="checkbox" defaultChecked={v.entrance} />I verified the visitor
        entrance on the map
      </label>
    </>
  );
}

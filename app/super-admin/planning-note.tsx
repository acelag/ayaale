"use client";
import { useState } from "react";
import { SaveBar } from "./ui";
import { phases, tasks, statuses, type Task, type Progress } from "../roadmap";

const startingProgress: Progress = Object.fromEntries(
  [...phases[0], ...phases[1]].map((id) => [id, "In progress"]),
);
export default function PlanningNote({
  initial: stored = startingProgress,
}: {
  initial?: Progress;
}) {
  const initial: Progress = {
    ...Object.fromEntries(phases[2].map((id) => [id, "Completed"])),
    ...stored,
  };
  const [progress, setProgress] = useState(initial);
  const [saved, setSaved] = useState(initial);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const completed = (ids: readonly Task[]) =>
    ids.filter((id) => progress[id] === "Completed").length;
  const count = (ids: readonly Task[]) => (
    <span className="note-count">
      {completed(ids)} / {ids.length}
    </span>
  );
  const dirty = tasks.some((id) => (progress[id] ?? "To do") !== (saved[id] ?? "To do"));
  async function save() {
    setBusy(true);
    try {
      const res = await fetch("/access", {
        method: "POST",
        body: new URLSearchParams({ action: "progress", progress: JSON.stringify(progress) }),
      });
      if (res.status !== 204) throw Error();
      setSaved(progress);
      setMessage("Progress saved.");
    } catch {
      setMessage("Could not save progress. Check your session and try again.");
    } finally {
      setBusy(false);
    }
  }
  function control(id: Task) {
    const value = progress[id] ?? "To do";
    return (
      <select
        disabled={busy}
        className="note-state"
        data-state={value}
        aria-label={"Status for " + id}
        value={value}
        onChange={(e) => {
          setProgress({ ...progress, [id]: e.target.value });
          setMessage("");
        }}
      >
        {statuses.map((v) => (
          <option key={v}>{v}</option>
        ))}
      </select>
    );
  }
  return (
    <article className="sa-note">
      <h2>What I would focus on next</h2>
      <p>
        Can a group plan a weekend in Kandy, follow the itinerary on the road and settle expenses
        afterwards without needing a separate spreadsheet?
      </p>
      <div className="note-progress">
        <div>
          <strong>
            {completed(tasks)} of {tasks.length} completed
          </strong>{" "}
          · {tasks.filter((id) => progress[id] === "In progress").length} in progress
          <progress aria-label="Overall progress" max={tasks.length} value={completed(tasks)} />
        </div>
      </div>
      <details open>
        <summary>1. Make the trip planner easier to use on the road{count(phases[0])}</summary>
        <p>
          Ayaale already has route maps, activity voting, expense splitting and offline saving. Test
          how well these work together when plans change.
        </p>
        <h3>Build a day that fits</h3>
        <ul>
          <li>
            {control("travel")}
            <div>
              Include driving time, parking, meals and time at each stop. Label straight-line
              distances clearly when a road estimate is unavailable.
            </div>
          </li>
          <li>
            {control("closing")}
            <div>
              Flag late arrivals before travellers save a day. If a visit needs an hour and only 30
              minutes remain before closing, suggest another time.
            </div>
          </li>
          <li>
            {control("regenerate")}
            <div>
              When regenerating one day, keep confirmed bookings and manually pinned stops. Preview
              the changes and let the organiser undo them.
            </div>
          </li>
        </ul>
        <h3>Handle changes as a group</h3>
        <ul>
          <li>
            {control("move")}
            <div>
              Offer a “Move to day” action alongside drag-and-drop for phone and keyboard users.
              Recheck both days after a move.
            </div>
          </li>
          <li>
            {control("votes")}
            <div>
              Show the leading choice and who still needs to vote. Let the organiser confirm the
              change before updating everyone’s itinerary.
            </div>
          </li>
          <li>
            {control("expenses")}
            <div>
              Keep estimated costs separate from actual payments. If three of five friends share a
              LKR 6,000 taxi, only those three owe LKR 2,000 each, with credit for whoever paid.
            </div>
          </li>
          <li>
            {control("offline")}
            <div>
              Include addresses, times and contact numbers in the offline copy. Show when it was
              saved so travellers know when to refresh it.
            </div>
          </li>
        </ul>
        <p className="sa-check">
          <strong>Try it.</strong> Move a stop from Saturday to Sunday on a phone. Check both days,
          save a fresh copy, open it in airplane mode and verify the taxi balances after
          reconnecting.
        </p>
      </details>
      <details>
        <summary>2. Build Ayaale’s Sri Lanka destination database{count(phases[1])}</summary>
        <p>
          Use the existing <a href="#places">Places</a> editor to curate destinations for the map
          and planner. Start with 20 places around Kandy, including lesser-known stops, before
          expanding to Ella and Anuradhapura.
        </p>
        <h3>What to record for each place</h3>
        <ul>
          <li>
            {control("entrances")}
            <div>
              <strong>Finding it.</strong> Add Sinhala, Tamil and English names where available,
              common spellings, the visitor entrance pin and parking directions.
            </div>
          </li>
          <li>
            {control("hours")}
            <div>
              <strong>Planning a visit.</strong> Record opening days, last admission, typical visit
              length, seasonal closures, best months and local tips.
            </div>
          </li>
          <li>
            {control("fees")}
            <div>
              <strong>Budgeting.</strong> Store local and foreign visitor fees, child rates and
              parking charges separately. Leave unverified prices marked unknown.
            </div>
          </li>
        </ul>
        <h3>Keep the information reliable</h3>
        {control("sources")}
        <p>
          Check the entrance on the map and confirm fees and hours with the venue. Save the source,
          date checked and next review date. Keep uncertain entries in draft. Use the same place ID
          for search, maps and AI suggestions so a corrected pin reaches all three.
        </p>
        <p className="sa-check">
          <strong>Try it.</strong> Search for one attraction using two spellings. Both should lead
          to the same place. Update its hours once and confirm a new itinerary respects the change.
        </p>
      </details>
      <details>
        <summary>3. Connect offers directly to itineraries{count(phases[2])}</summary>
        <p>
          For a Saturday in Kandy, show a lunch deal between morning and afternoon stops. Suggest
          accommodation near the final stop and day-out packages only when there is enough free
          time.
        </p>
        <h3>Choose what to show</h3>
        <ul>
          <li>
            {control("conditions")}
            <div>
              Check the visit date, excluded days, party size and offer conditions first. Hide
              expired deals and flag availability that needs confirmation.
            </div>
          </li>
          <li>
            {control("ranking")}
            <div>
              Rank the remaining options by extra travel time, budget and fit with the day. Show up
              to three and explain why each fits.
            </div>
          </li>
          <li>
            {control("prices")}
            <div>
              Show the price basis, estimated group total and any extra charges. For example, a LKR
              2,500 lunch per person costs LKR 12,500 for five before extras.
            </div>
          </li>
        </ul>
        <h3>Let travellers decide</h3>
        {control("booking")}
        <p>
          Let the group save, dismiss or contact the hotel by phone or WhatsApp. Preview the effect
          on the route and budget before adding a stop. Keep a saved offer separate from a confirmed
          booking.
        </p>
        <p className="sa-check">
          <strong>Try it.</strong> Move lunch to a day when the deal is excluded. Check that it
          drops out of suggestions and that any saved copy shows a warning. Track views, saves and
          contact taps separately from confirmed bookings.
        </p>
      </details>
      <details>
        <summary>Field test with 5–10 groups{count(phases[3])}</summary>
        {control("trial")}
        <p>
          Invite 20–30 travellers across 5–10 real trips. Ask each organiser to plan a day, invite a
          friend and change one stop without coaching. Ask a second member to find the updated plan
          and record a shared expense.
        </p>
        {control("feedback")}
        <p>
          After each trip, record where the group needed help, which details were inaccurate and
          whether anyone used an offer. Ask what they switched to WhatsApp or a spreadsheet to do.
          Fix repeated problems before adding more destinations or features.
        </p>
      </details>
      <SaveBar
        dirty={dirty}
        busy={busy}
        message={message}
        onSave={() => void save()}
        onDiscard={() => {
          setProgress(saved);
          setMessage("");
        }}
      />
    </article>
  );
}

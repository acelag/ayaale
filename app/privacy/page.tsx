import Link from "next/link";
import LegalPage, { Detail, RunBy, legalMeta, type Section } from "../legal/page-frame";

export const dynamic = "force-dynamic";
export const generateMetadata = () => legalMeta("/privacy", "Privacy | Ayaale");

const sections: Section[] = [
  {
    id: "who",
    title: "Who we are",
    body: (
      <p>
        <RunBy /> We decide how the information described here is used. For anything about privacy,
        write to <Detail of="email" />.
      </p>
    ),
  },
  {
    id: "collect",
    title: "What we collect",
    body: (
      <>
        <h3>When you only browse</h3>
        <p>
          You can look at offers, the map, the calendar and the currency converter without an
          account. We add one to a daily total when a page is opened or a button such as Call or
          Save is pressed. The totals also count screen size (small, medium or large) and whether
          visitors came from a search, a social site or elsewhere. They don’t record who you are.
        </p>
        <p>
          Like any website, our hosting company handles your internet address and basic browser
          details to deliver pages. We also use your internet address for a short time to stop too
          many sign-in or newsletter requests. We don’t ask for your device’s location.
        </p>
        <h3>When you make an account</h3>
        <ul>
          <li>Your email address, and when you joined and last signed in.</li>
          <li>
            If you use Google, the basic profile Google shares with us, such as your name and
            picture. We never see your Google password.
          </li>
          <li>
            Anything you add to your details: a name, a phone number, the town your trips usually
            start in, and how you usually travel. All of it is optional. We use the phone number
            only to reach you about your account, and the rest to greet you and fill in new trips.
          </li>
        </ul>
        <h3>When you plan a trip</h3>
        <ul>
          <li>
            Without an account, your trips stay in your browser. We don’t receive them unless you
            sign in and import them.
          </li>
          <li>
            Signed in, we store what you put in your trips. That can include places, dates, costs,
            bookings, notes, packing lists and a home location. A nearby town is enough for the home
            location.
          </li>
          <li>
            If you share a trip, its members can see the itinerary, activity notes, locations,
            bookings and spending, along with members’ display names, comments and votes. Your
            packing list, home location and trip notes stay private to you.
          </li>
        </ul>
        <h3>When you join the newsletter</h3>
        <p>Your email address. We only add it after you confirm by email.</p>
        <h3>When you list a business</h3>
        <p>
          Your account email, and the business’s name, address, map pin, logo, photos, facilities,
          offers and phone or WhatsApp numbers. Once your business is approved, everything except
          your account email can be seen by anyone who visits the site.
        </p>
      </>
    ),
  },
  {
    id: "why",
    title: "Why we use it",
    body: (
      <table>
        <tbody>
          <tr>
            <th scope="row">To provide what you ask for</th>
            <td>Accounts, sign-in codes, saved trips, shared trips and partner listings.</td>
          </tr>
          <tr>
            <th scope="row">With your consent</th>
            <td>The newsletter and Google Analytics. You can change your mind at any time.</td>
          </tr>
          <tr>
            <th scope="row">To run the site well</th>
            <td>
              Keeping it secure, preventing misuse, checking new partners and seeing which pages and
              offers are useful.
            </td>
          </tr>
          <tr>
            <th scope="row">When the law requires it</th>
            <td>Answering a lawful request or meeting a legal duty.</td>
          </tr>
        </tbody>
      </table>
    ),
  },
  {
    id: "share",
    title: "Who else handles it",
    body: (
      <>
        <p>
          We don’t sell your information. These companies handle some of it so the site can work.
          Each has its own privacy policy.
        </p>
        <table>
          <tbody>
            <tr>
              <th scope="row">Supabase</th>
              <td>Stores accounts, trips, partner details and offers, and handles sign-in.</td>
            </tr>
            <tr>
              <th scope="row">Render</th>
              <td>Hosts the website.</td>
            </tr>
            <tr>
              <th scope="row">Brevo</th>
              <td>
                Sends our emails, including sign-in codes, and keeps the newsletter list. It keeps a
                record of emails sent, and may record whether one was opened or a link pressed.
              </td>
            </tr>
            <tr>
              <th scope="row">Google</th>
              <td>Signs you in if you choose Google, and provides Analytics if you allow it.</td>
            </tr>
            <tr>
              <th scope="row">OpenAI</th>
              <td>
                Only if you choose to plan with AI. It receives your starting place, route, dates,
                group size, budget, interests, planned stops and anything you type in your request.
                We don’t send your name or email address, so please leave personal details out of
                the request.
              </td>
            </tr>
            <tr>
              <th scope="row">OpenStreetMap and OSRM</th>
              <td>
                Your browser gets map pictures, place searches and driving routes from them. They
                receive your internet address and the area, place name or route points you look at.
              </td>
            </tr>
          </tbody>
        </table>
        <p>
          Some offer photos are stored on other websites, which receive your internet address when a
          photo loads. If you press Call, WhatsApp, a share button or directions, the app or site
          that opens follows its own rules.
        </p>
        <p>
          Some of these companies keep information outside Sri Lanka. We only use them for the
          purposes above.
        </p>
      </>
    ),
  },
  {
    id: "cookies",
    title: "Cookies and browser storage",
    body: (
      <>
        <table>
          <tbody>
            <tr>
              <th scope="row">Needed to sign in</th>
              <td>
                Cookies that keep you signed in, for up to 24 hours for travellers and 8 hours for
                partners. If you choose Remember me, this extends to 30 days for travellers or
                7 days for partners. An email verification cookie lasts up to one hour and password
                setup cookies last up to ten minutes. A
                preview PIN is also remembered for up to 24 hours.
              </td>
            </tr>
            <tr>
              <th scope="row">Your choices</th>
              <td>
                Your browser remembers saved offers, trips made without an account, your currency
                and your analytics choice until you clear them. If you’re signed in, saved offers
                are also kept with your account. For partners, it also remembers the menu size, and
                an unfinished offer and its photo for up to a week.
              </td>
            </tr>
            <tr>
              <th scope="row">Google Analytics</th>
              <td>
                Only loads if you press Allow. Google’s cookies can last up to two years. We have
                turned off its advertising features.
              </td>
            </tr>
          </tbody>
        </table>
        <p>
          To change your mind, press “Analytics settings” near the bottom of a page. If you decline
          after allowing, we stop loading Google Analytics. Clear your browser’s cookies to remove
          any it already set.
        </p>
      </>
    ),
  },
  {
    id: "keep",
    title: "How long we keep it",
    body: (
      <ul>
        <li>
          Accounts, trips and business details: until you delete them or ask us to. Expenses you
          added to someone else’s trip stay there without your name.
        </li>
        <li>Newsletter address: until you unsubscribe or ask us to remove it.</li>
        <li>
          A count of AI planning requests, linked to a coded form of your account number: about 31
          days.
        </li>
        <li>Daily totals: for as long as they are useful, as they don’t identify anyone.</li>
      </ul>
    ),
  },
  {
    id: "rights",
    title: "Your choices and rights",
    body: (
      <>
        <p>You can ask us to:</p>
        <ul>
          <li>tell you what we hold about you and give you a copy;</li>
          <li>correct something that is wrong or out of date;</li>
          <li>delete your account and what is in it;</li>
          <li>stop using your information in a certain way.</li>
        </ul>
        <p>
          Write to <Detail of="email" /> from the address on your account, so we know it is you. We
          aim to answer within 21 working days. You can also delete trips, offers or your whole
          account yourself, from Your account in the menu. Every newsletter has an unsubscribe link.
        </p>
        <p>
          If you aren’t happy with our answer, you can contact the{" "}
          <a href="https://www.dpa.gov.lk/" target="_blank" rel="noopener noreferrer">
            Data Protection Authority of Sri Lanka
          </a>
          .
        </p>
      </>
    ),
  },
  {
    id: "safe",
    title: "Keeping it safe",
    body: (
      <p>
        Connections to the site are encrypted, Supabase handles password verification, and only our server
        can read the database directly. No website can promise perfect security. If something goes
        wrong that puts you at risk, we will tell you and the authorities as the law requires.
      </p>
    ),
  },
  {
    id: "children",
    title: "Children",
    body: (
      <p>
        Accounts and the newsletter are for people aged 18 or over. If you think a child has given
        us information, tell us and we will delete it.
      </p>
    ),
  },
  {
    id: "changes",
    title: "Changes",
    body: (
      <p>
        If we change this page, we will update the date at the top. For a big change, we will also
        put a notice on the site.
      </p>
    ),
  },
];

export default function Privacy() {
  return (
    <LegalPage
      title="Privacy"
      intro={
        <p>
          This page explains what Ayaale knows about you, why, and what you can do about it. See
          also our <Link href="/terms">terms</Link>.
        </p>
      }
      short={[
        "You can browse without an account.",
        "We don’t sell your information.",
        "Google Analytics only runs if you allow it.",
        "You can ask for a copy of your information, or ask us to delete it.",
      ]}
      sections={sections}
    />
  );
}

import Link from "next/link";
import LegalPage, { Detail, RunBy, legalMeta, type Section } from "../legal/page-frame";

export const dynamic = "force-dynamic";
export const generateMetadata = () => legalMeta("/terms", "Terms | Ayaale");

const sections: Section[] = [
  {
    id: "about",
    title: "About these terms",
    body: (
      <p>
        <RunBy /> By using the site you agree to these terms. If you don’t agree, please don’t use
        it. Our <Link href="/privacy">privacy page</Link> explains how we handle your information.
      </p>
    ),
  },
  {
    id: "what",
    title: "What Ayaale does",
    body: (
      <>
        <p>
          Ayaale shows offers from hotels, restaurants and day-out venues, and tools to help you
          plan a trip. We are not a hotel, travel agent or tour operator.
        </p>
        <p>
          We don’t take bookings or payments. You contact the venue yourself, and any booking is an
          agreement between you and the venue.
        </p>
      </>
    ),
  },
  {
    id: "offers",
    title: "Offers and prices",
    body: (
      <>
        <ul>
          <li>Each venue writes its own offers and is responsible for them.</li>
          <li>
            Check the final price, taxes and charges, dates, availability and cancellation rules
            with the venue before you book or travel.
          </li>
          <li>Offers can change, sell out or end early.</li>
          <li>Offers marked “Sample” are examples and can’t be booked.</li>
        </ul>
        <p>
          We check new partners before their offers appear, but we don’t inspect venues or guarantee
          what they provide. If an offer looks wrong, tell us at <Detail of="email" />.
        </p>
      </>
    ),
  },
  {
    id: "tools",
    title: "Planning tools",
    body: (
      <>
        <p>
          The trip planner, AI suggestions, map, holiday calendar and currency converter are guides
          only. Opening times, entry fees, travel times, holidays and exchange rates can be wrong or
          out of date.
        </p>
        <p>
          Check anything important with an official source, especially road, weather, sea and safety
          conditions. The spending tracker keeps notes. It doesn’t move money.
        </p>
      </>
    ),
  },
  {
    id: "account",
    title: "Your account",
    body: (
      <ul>
        <li>You must be 18 or over to make an account.</li>
        <li>Use your own email address, and keep access to your email safe.</li>
        <li>Never share a sign-in code. Nobody from Ayaale will ask you for it.</li>
        <li>
          Trips made without an account are kept only in your browser. We can’t recover them if they
          are cleared.
        </li>
        <li>You can delete your account at any time, from Your account in the menu.</li>
      </ul>
    ),
  },
  {
    id: "use",
    title: "Using the site fairly",
    body: (
      <>
        <p>Please don’t:</p>
        <ul>
          <li>break the law, or mislead, harass or harm anyone;</li>
          <li>pretend to be someone else, or a venue you don’t represent;</li>
          <li>try to get into accounts or systems that aren’t yours, or disrupt the site;</li>
          <li>copy large parts of the site with automated tools without our permission.</li>
        </ul>
      </>
    ),
  },
  {
    id: "hotels",
    title: "For partners",
    body: (
      <>
        <p>
          Partners are the hotels, villas, resorts, restaurants and other venues that add offers. If
          you list a venue, you confirm that:
        </p>
        <ul>
          <li>you are allowed to act for it, and it holds the licences it needs;</li>
          <li>
            your offers are true, include the real normal price, and make clear any charges or
            conditions;
          </li>
          <li>you will honour an offer until it ends, or change or pause it straight away;</li>
          <li>you own your photos, logo and text, or have permission to use them;</li>
          <li>you will use guests’ details only to answer them and provide their booking.</li>
        </ul>
        <p>
          Your content stays yours. You let us show, resize and share it to run and promote your
          offers on Ayaale, including on social media and in our newsletter. This ends when you
          remove it, apart from copies already shared.
        </p>
        <p>
          We decide which venues to approve. We may pause or remove an offer or venue that breaks
          these terms, misleads guests or receives serious complaints. Where we reasonably can, we
          will tell you why.
        </p>
      </>
    ),
  },
  {
    id: "content",
    title: "Our content and other sites",
    body: (
      <p>
        The Ayaale name, design and our own text and pictures belong to us or to the people who let
        us use them. Map data is © OpenStreetMap contributors. We link to other sites and apps, but
        don’t control them.
      </p>
    ),
  },
  {
    id: "responsibility",
    title: "Our responsibility to you",
    body: (
      <>
        <p>
          We work to keep the site accurate and available, but provide it as it is and can’t promise
          it will always work or be free of mistakes.
        </p>
        <p>
          As far as the law allows, we aren’t responsible for what a venue does or fails to do, for
          losses from relying on an offer or planning tool without checking it, or for losses we
          couldn’t reasonably have expected.
        </p>
        <p>
          Nothing here limits responsibility that can’t be limited by law, or your rights as a
          consumer.
        </p>
      </>
    ),
  },
  {
    id: "changes",
    title: "Changes",
    body: (
      <p>
        We may change the site or these terms. We will update the date at the top, and put a notice
        on the site about a big change. If you keep using the site after that, the new terms apply.
      </p>
    ),
  },
  {
    id: "law",
    title: "Law and contact",
    body: (
      <p>
        The law of Sri Lanka applies to these terms, and its courts can decide any dispute. Please
        talk to us first at <Detail of="email" />, as we can often sort things out quickly.
      </p>
    ),
  },
];

export default function Terms() {
  return (
    <LegalPage
      title="Terms"
      intro={<p>These are the rules for using Ayaale, for travellers and for partners.</p>}
      short={[
        "Ayaale shows offers. You book and pay with the venue, not with us.",
        "Always confirm the price, dates and conditions with the venue first.",
        "Trip plans, maps, holidays and exchange rates are guides, so check anything important.",
        "Partners must keep their offers true and up to date.",
      ]}
      sections={sections}
    />
  );
}

import TravelScene from "./travel-scene";
// Styles the flat picture shown by browsers that can't draw the beach.
import "./coming-soon.css";

/** The coming soon page's beach, for the home page banner. */
export default function BeachScene() {
  return (
    <div className="beach-view">
      <TravelScene />
    </div>
  );
}

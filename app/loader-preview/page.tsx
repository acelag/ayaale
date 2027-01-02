import { notFound } from "next/navigation";
import JourneyLoader from "../journey-loader";

export default function LoaderPreview() {
  if (process.env.NODE_ENV !== "development") notFound();
  return <JourneyLoader />;
}

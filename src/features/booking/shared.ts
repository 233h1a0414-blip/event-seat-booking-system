import { queryOptions } from "@tanstack/react-query";
import { listEvents } from "./data.functions";
import type { Database } from "@/integrations/supabase/types";
import concert from "@/assets/concert.asset.json";
import conference from "@/assets/conference.asset.json";
import workshop from "@/assets/workshop.asset.json";
export type EventRecord = Database["public"]["Functions"]["list_events"]["Returns"][number];
export const eventOptions = queryOptions({
  queryKey: ["events"],
  queryFn: () => listEvents(),
  refetchInterval: 10_000,
});
export const categories = ["All events", "Music", "Technology", "Arts & culture", "Workshops"];
export function eventImage(key: string): string {
  if (key === "concert") {
    return concert.url;
  }
  if (key === "workshop") {
    return workshop.url;
  }
  return conference.url;
}
export function dateLabel(date: string): string {
  return new Intl.DateTimeFormat("en-IN", {
    month: "short",
    day: "numeric",
    year: "numeric",
    timeZone: "Asia/Kolkata",
  }).format(new Date(date));
}
export function timeLabel(date: string): string {
  return new Intl.DateTimeFormat("en-IN", {
    hour: "numeric",
    minute: "2-digit",
    timeZone: "Asia/Kolkata",
  }).format(new Date(date));
}
export function remainingSeconds(expiresAt: string, now: number): number {
  return Math.min(120, Math.max(0, Math.ceil((Date.parse(expiresAt) - now) / 1000)));
}
export function holdStatus(status: string, expiresAt: string, now: number): string {
  return status === "active" && remainingSeconds(expiresAt, now) === 0 ? "expired" : status;
}
interface PageMetadata {
  meta: Array<
    { title: string } | { name: string; content: string } | { property: string; content: string }
  >;
}
export function pageHead(title: string, description: string): PageMetadata {
  return {
    meta: [
      { title: `${title} | Seatline` },
      { name: "description", content: description },
      { property: "og:title", content: `${title} | Seatline` },
      { property: "og:description", content: description },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  };
}

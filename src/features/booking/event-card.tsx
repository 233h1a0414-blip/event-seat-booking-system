import { Link } from "@tanstack/react-router";
import { MapPin, ArrowUpRight, CalendarDays } from "lucide-react";
import type { ReactElement } from "react";
import { Button } from "@/components/ui/button";
import { dateLabel, eventImage } from "./shared";
import type { EventRecord } from "./shared";
export function EventCard({ event }: { event: EventRecord }): ReactElement {
  const soldOut = event.available_seats === 0;
  return (
    <article className="event-card">
      <Link to="/events/$eventId" params={{ eventId: event.id }} className="event-image-link">
        <img src={eventImage(event.image_key)} alt={event.title} className="event-image" />
        <span className="image-category">{event.category}</span>
        <span className="image-date">
          <strong>{new Date(event.event_date).getUTCDate()}</strong>
          {new Intl.DateTimeFormat("en", { month: "short", timeZone: "UTC" }).format(
            new Date(event.event_date),
          )}
        </span>
      </Link>
      <div className="event-card-body">
        <div className="event-date">
          <CalendarDays />
          {dateLabel(event.event_date)}
        </div>
        <Link to="/events/$eventId" params={{ eventId: event.id }} className="event-title">
          {event.title}
        </Link>
        <div className="event-location">
          <MapPin />
          {event.location}
        </div>
        <div className="event-card-bottom">
          <span className={soldOut ? "availability unavailable" : "availability"}>
            <span />
            {soldOut ? "Fully booked" : `${event.available_seats} seats available`}
          </span>
          <Button variant="ghost" size="icon" asChild aria-label={`View ${event.title}`}>
            <Link to="/events/$eventId" params={{ eventId: event.id }}>
              <ArrowUpRight />
            </Link>
          </Button>
        </div>
      </div>
    </article>
  );
}

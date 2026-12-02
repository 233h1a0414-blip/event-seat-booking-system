import { createFileRoute, Link } from "@tanstack/react-router";
import { useSuspenseQuery } from "@tanstack/react-query";
import { ArrowLeft, MapPin, CalendarDays, Clock } from "lucide-react";
import { AppShell } from "@/features/booking/shell";
import { ReservationPanel } from "@/features/booking/reservation-panel";
import {
  eventOptions,
  eventImage,
  dateLabel,
  timeLabel,
  pageHead,
} from "@/features/booking/shared";
export const Route = createFileRoute("/events/$eventId")({
  loader: ({ context }) => context.queryClient.ensureQueryData(eventOptions),
  head: ({ loaderData, params }) => {
    const event = loaderData?.find((e) => e.id === params.eventId);
    const head = pageHead(
      event?.title ?? "Event details",
      event?.description ?? "Discover this Seatline event and reserve your seat.",
    );
    return head;
  },
  component: EventDetails,
});
function EventDetails() {
  const { eventId } = Route.useParams();
  const { data } = useSuspenseQuery(eventOptions);
  const event = data.find((e) => e.id === eventId);
  return (
    <AppShell>
      <div className="content-page page-width">
        <Link to="/" className="back-link">
          <ArrowLeft />
          Back to discover
        </Link>
        {event === undefined ? (
          <div className="empty-state">
            <h1>Event not found</h1>
          </div>
        ) : (
          <>
            <img className="detail-image" src={eventImage(event.image_key)} alt={event.title} />
            <div className="detail-layout">
              <div>
                <span className="status-label">{event.category}</span>
                <h1>{event.title}</h1>
                <div className="detail-meta">
                  <span>
                    <CalendarDays />
                    {dateLabel(event.event_date)}
                  </span>
                  <span>
                    <Clock />
                    {timeLabel(event.event_date)} IST
                  </span>
                  <span>
                    <MapPin />
                    {event.location}
                  </span>
                </div>
                <h2 className="text-xl font-semibold mb-4">About the experience</h2>
                <p className="description">{event.description}</p>
              </div>
              <ReservationPanel key={event.id} event={event} />
            </div>
          </>
        )}
      </div>
    </AppShell>
  );
}

import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { useState, useEffect } from "react";
import { Ticket, Clock } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { AppShell } from "@/features/booking/shell";
import { useSession } from "@/features/booking/session";
import {
  eventOptions,
  eventImage,
  dateLabel,
  remainingSeconds,
  holdStatus,
  pageHead,
} from "@/features/booking/shared";
import { myReservations, confirmHold, cancelReservation } from "@/features/booking/data.functions";
export const Route = createFileRoute("/bookings")({
  head: () =>
    pageHead("My bookings", "Your Seatline bookings, active seat holds, and reservation history."),
  component: Bookings,
});
function Bookings() {
  const { user, ready } = useSession();
  const fetchFn = useServerFn(myReservations);
  const confirmFn = useServerFn(confirmHold);
  const cancelFn = useServerFn(cancelReservation);
  const reservations = useQuery({
    queryKey: ["reservations", user?.id],
    queryFn: () => fetchFn(),
    enabled: user !== null,
    refetchInterval: 10_000,
  });
  const events = useQuery(eventOptions);
  const [now, setNow] = useState(0);
  const [busy, setBusy] = useState("");
  const [filter, setFilter] = useState("All");
  const [keys] = useState(() => new Map<string, string>());
  useEffect(() => {
    setNow(Date.now());
    const timer = window.setInterval(() => {
      setNow(Date.now());
    }, 1000);
    return () => {
      window.clearInterval(timer);
    };
  }, []);
  async function action(id: string, kind: "hold" | "booking", confirm: boolean): Promise<void> {
    if (!confirm && !window.confirm("Cancel this reservation and release the seats?")) {
      return;
    }
    setBusy(id);
    try {
      if (confirm) {
        let key = keys.get(id);
        if (key === undefined) {
          key = crypto.randomUUID();
          keys.set(id, key);
        }
        await confirmFn({ data: { holdId: id, key } });
        toast.success("Booking confirmed");
      } else {
        await cancelFn({ data: { id, kind } });
        toast.success("Reservation cancelled");
      }
      await reservations.refetch();
      await events.refetch();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Unable to update reservation");
    } finally {
      setBusy("");
    }
  }
  const rows = [
    ...(reservations.data?.holds ?? []).flatMap((h) =>
      h.status === "confirmed"
        ? []
        : [
            {
              id: h.id,
              eventId: h.event_id,
              seats: h.seat_count,
              status: holdStatus(h.status, h.expires_at, now),
              expiry: h.expires_at,
              date: h.created_at,
              kind: "hold",
            },
          ],
    ),
    ...(reservations.data?.bookings ?? []).map((b) => ({
      id: b.id,
      eventId: b.event_id,
      seats: b.seat_count,
      status: b.status,
      expiry: "",
      date: b.created_at,
      kind: "booking",
    })),
  ].toSorted((a, b) => Date.parse(b.date) - Date.parse(a.date));
  return (
    <AppShell>
      <div className="content-page page-width">
        <div className="eyebrow">ALL YOUR GOOD PLANS</div>
        <h1>My bookings</h1>
        {user === null ? (
          <div className="empty-state">
            <Ticket />
            <h3>{ready ? "Your next experience is waiting." : "Loading your account…"}</h3>
            {ready && (
              <Button asChild>
                <Link to="/auth">Sign in to see bookings</Link>
              </Button>
            )}
          </div>
        ) : (
          <>
            <div className="category-tabs mt-6">
              {["All", "active", "confirmed", "cancelled", "expired"].map((s) => (
                <Button
                  key={s}
                  variant={filter === s ? "default" : "ghost"}
                  onClick={() => {
                    setFilter(s);
                  }}
                >
                  {s === "active" ? "Active holds" : s.charAt(0).toUpperCase() + s.slice(1)}
                </Button>
              ))}
            </div>
            {reservations.isPending && <p className="mt-8">Loading bookings…</p>}
            {reservations.isError && (
              <p role="alert" className="form-message mt-8">
                Unable to load bookings.{" "}
                <Button
                  variant="link"
                  onClick={() => {
                    void reservations.refetch();
                  }}
                >
                  Try again
                </Button>
              </p>
            )}
            <div className="booking-list">
              {rows.flatMap((row) => {
                if (filter !== "All" && row.status !== filter) {
                  return [];
                }
                const event = events.data?.find((e) => e.id === row.eventId);
                const ttl = remainingSeconds(row.expiry, now);
                return (
                  <article className="booking-row" key={row.id}>
                    <img
                      src={eventImage(event?.image_key ?? "conference")}
                      alt={event?.title ?? "Event"}
                    />
                    <div className="booking-row-info">
                      <span className={`status-label ${row.status}`}>{row.status}</span>
                      <h3>
                        <Link to="/events/$eventId" params={{ eventId: row.eventId }}>
                          {event?.title ?? "Event"}
                        </Link>
                      </h3>
                      <p>
                        {row.seats} {row.seats === 1 ? "seat" : "seats"} ·{" "}
                        {event === undefined ? dateLabel(row.date) : dateLabel(event.event_date)}
                      </p>
                      <div className="booking-id">
                        {row.kind === "hold" ? "Hold" : "Booking"} {row.id}
                      </div>
                    </div>
                    <div className="booking-actions">
                      {row.status === "active" && (
                        <>
                          <span className="flex items-center gap-2 text-primary">
                            <Clock className="size-4" />
                            {Math.floor(ttl / 60)}:{String(ttl % 60).padStart(2, "0")}
                          </span>
                          <Button
                            disabled={busy === row.id}
                            onClick={() => {
                              void action(row.id, "hold", true);
                            }}
                          >
                            Confirm
                          </Button>
                        </>
                      )}
                      {(row.status === "active" || row.status === "confirmed") && (
                        <Button
                          variant="outline"
                          disabled={busy === row.id}
                          onClick={() => {
                            void action(row.id, row.kind === "hold" ? "hold" : "booking", false);
                          }}
                        >
                          Cancel
                        </Button>
                      )}
                    </div>
                  </article>
                );
              })}
            </div>
            {!reservations.isPending && rows.length === 0 && (
              <div className="empty-state">
                <Ticket />
                <h3>No bookings yet.</h3>
                <p>Find something worth showing up for.</p>
                <Button asChild>
                  <Link to="/">Discover events</Link>
                </Button>
              </div>
            )}
          </>
        )}
      </div>
    </AppShell>
  );
}

import { Link } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useQueryClient } from "@tanstack/react-query";
import { useState, useEffect } from "react";
import type { ReactElement } from "react";
import { Minus, Plus, Clock, CheckCircle2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import type { Tables } from "@/integrations/supabase/types";
import { holdSeats, confirmHold, cancelReservation } from "./data.functions";
import { remainingSeconds } from "./shared";
import type { EventRecord } from "./shared";
import { useSession } from "./session";
export function ReservationPanel({ event }: { event: EventRecord }): ReactElement {
  const { user, ready } = useSession();
  const [seats, setSeats] = useState(1);
  const [hold, setHold] = useState<Tables<"holds"> | null>(null);
  const [booking, setBooking] = useState<Tables<"bookings"> | null>(null);
  const [key, setKey] = useState("");
  const [now, setNow] = useState(0);
  const [busy, setBusy] = useState(false);
  const holdFn = useServerFn(holdSeats);
  const confirmFn = useServerFn(confirmHold);
  const cancelFn = useServerFn(cancelReservation);
  const client = useQueryClient();
  useEffect(() => {
    setNow(Date.now());
    const timer = window.setInterval(() => {
      setNow(Date.now());
    }, 1000);
    return () => {
      window.clearInterval(timer);
    };
  }, []);
  async function reserve(): Promise<void> {
    setBusy(true);
    try {
      const result = await holdFn({ data: { eventId: event.id, seats } });
      setNow(Date.now());
      setHold(result);
      setKey(crypto.randomUUID());
      void client.invalidateQueries({ queryKey: ["events"] });
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Unable to hold seats");
    } finally {
      setBusy(false);
    }
  }
  async function confirm(): Promise<void> {
    if (hold === null) {
      return;
    }
    setBusy(true);
    try {
      setBooking(await confirmFn({ data: { holdId: hold.id, key } }));
      void client.invalidateQueries();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Unable to confirm");
    } finally {
      setBusy(false);
    }
  }
  async function cancel(): Promise<void> {
    if (hold === null) {
      return;
    }
    setBusy(true);
    try {
      await cancelFn({ data: { id: hold.id, kind: "hold" } });
      setHold(null);
      void client.invalidateQueries();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Unable to release hold");
    } finally {
      setBusy(false);
    }
  }
  const ttl = hold === null ? 0 : remainingSeconds(hold.expires_at, now);
  if (booking !== null) {
    return (
      <aside className="reservation-panel">
        <CheckCircle2 className="text-primary" />
        <h3>You’re on the list.</h3>
        <span className="status-label">Confirmed</span>
        <p className="panel-note">
          {booking.seat_count} {booking.seat_count === 1 ? "seat" : "seats"} reserved for{" "}
          {event.title}.
        </p>
        <p className="booking-id">Booking {booking.id}</p>
        <Button asChild className="full-button mt-6">
          <Link to="/bookings">View my bookings</Link>
        </Button>
      </aside>
    );
  }
  if (hold !== null) {
    return (
      <aside className="reservation-panel">
        <Clock className="text-primary" />
        <h3>{ttl > 0 ? "Your seats are on hold." : "Your hold has expired."}</h3>
        <span className="status-label">{ttl > 0 ? "Active hold" : "Expired"}</span>
        <div className="timer">
          {Math.floor(ttl / 60)}:{String(ttl % 60).padStart(2, "0")}
        </div>
        <p className="panel-note">
          {hold.seat_count} {hold.seat_count === 1 ? "seat" : "seats"} · {event.title}
        </p>
        {ttl > 0 ? (
          <>
            <Button
              className="full-button mt-5"
              disabled={busy}
              onClick={() => {
                void confirm();
              }}
            >
              {busy ? "Please wait…" : "Confirm booking"}
            </Button>
            <Button
              variant="ghost"
              className="full-button mt-2"
              disabled={busy}
              onClick={() => {
                if (window.confirm("Release these held seats?")) {
                  void cancel();
                }
              }}
            >
              Release seats
            </Button>
          </>
        ) : (
          <Button
            className="full-button mt-5"
            onClick={() => {
              setHold(null);
            }}
          >
            Choose seats again
          </Button>
        )}
      </aside>
    );
  }
  return (
    <aside className="reservation-panel">
      <h3>Save your place.</h3>
      <span className="availability">
        <span />
        {event.available_seats} seats available
      </span>
      <div className="seat-stepper">
        <span>Number of seats</span>
        <div className="stepper-controls">
          <Button
            variant="outline"
            size="icon"
            aria-label="Fewer seats"
            disabled={seats <= 1}
            onClick={() => {
              setSeats(seats - 1);
            }}
          >
            <Minus />
          </Button>
          <output aria-label="Seat count">{seats}</output>
          <Button
            variant="outline"
            size="icon"
            aria-label="More seats"
            disabled={seats >= event.available_seats}
            onClick={() => {
              setSeats(seats + 1);
            }}
          >
            <Plus />
          </Button>
        </div>
      </div>
      {user === null ? (
        <Button asChild className="full-button" disabled={!ready}>
          <Link to="/auth">Sign in to reserve</Link>
        </Button>
      ) : (
        <Button
          className="full-button"
          disabled={busy || event.available_seats < seats || Date.parse(event.event_date) <= now}
          onClick={() => {
            void reserve();
          }}
        >
          {busy ? "Holding seats…" : event.available_seats === 0 ? "Fully booked" : "Hold seats"}
        </Button>
      )}
      <p className="panel-note">
        Your seats are held for 2 minutes. Confirm before the timer ends.
      </p>
    </aside>
  );
}

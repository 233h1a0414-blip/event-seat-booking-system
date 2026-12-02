import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { useState } from "react";
import { Plus, ShieldCheck } from "lucide-react";
import { Button } from "@/components/ui/button";
import { AppShell } from "@/features/booking/shell";
import { useSession } from "@/features/booking/session";
import { supabase } from "@/integrations/supabase/client";
import { eventOptions, dateLabel, pageHead } from "@/features/booking/shared";
import { organiserBookings } from "@/features/booking/data.functions";
export const Route = createFileRoute("/organiser")({
  head: () =>
    pageHead(
      "Organiser dashboard",
      "Manage your Seatline events, track seat inventory, and view event bookings.",
    ),
  component: Organiser,
});
function Organiser() {
  const { user } = useSession();
  const events = useQuery(eventOptions);
  const roles = useQuery({
    queryKey: ["roles", user?.id],
    enabled: user !== null,
    queryFn: async () => {
      const result = await supabase
        .from("user_roles")
        .select("role")
        .eq("user_id", user?.id ?? "");
      if (result.error !== null) {
        throw new Error("Unable to check organiser access");
      }
      return result.data;
    },
  });
  const [selected, setSelected] = useState("");
  const fetchFn = useServerFn(organiserBookings);
  const bookings = useQuery({
    queryKey: ["organiser-bookings", user?.id, selected],
    enabled: selected.length > 0 && user !== null,
    queryFn: () => fetchFn({ data: { eventId: selected } }),
  });
  const allowed = roles.data?.some((r) => r.role === "organiser" || r.role === "admin") === true;
  const mine = events.data?.filter((e) => e.created_by === user?.id) ?? [];
  return (
    <AppShell>
      <div className="content-page page-width">
        <div className="page-heading-row">
          <div>
            <div className="eyebrow">BRING PEOPLE TOGETHER</div>
            <h1>Organiser dashboard</h1>
          </div>
          {allowed && (
            <Button asChild>
              <Link to="/create-event">
                <Plus />
                Create event
              </Link>
            </Button>
          )}
        </div>
        {user === null ? (
          <div className="empty-state">
            <ShieldCheck />
            <h3>Sign in to manage your events.</h3>
            <Button asChild>
              <Link to="/auth">Log in</Link>
            </Button>
          </div>
        ) : roles.isPending ? (
          <p>Checking your access…</p>
        ) : allowed ? (
          <>
            <div className="stats-band">
              {[
                { label: "Your events", value: mine.length },
                {
                  label: "Available seats",
                  value: mine.reduce((n, e) => n + e.available_seats, 0),
                },
                { label: "Held seats", value: mine.reduce((n, e) => n + e.held_seats, 0) },
                { label: "Booked seats", value: mine.reduce((n, e) => n + e.booked_seats, 0) },
              ].map((s) => (
                <div className="stat" key={s.label}>
                  <strong>{s.value}</strong>
                  <span>{s.label}</span>
                </div>
              ))}
            </div>
            <div className="table-scroll">
              <table className="organiser-table">
                <thead>
                  <tr>
                    <th>Event</th>
                    <th>Date</th>
                    <th>Capacity</th>
                    <th>Held</th>
                    <th>Booked</th>
                    <th>Available</th>
                    <th />
                  </tr>
                </thead>
                <tbody>
                  {mine.map((e) => (
                    <tr key={e.id}>
                      <td>{e.title}</td>
                      <td>{dateLabel(e.event_date)}</td>
                      <td>{e.total_seats}</td>
                      <td>{e.held_seats}</td>
                      <td>{e.booked_seats}</td>
                      <td>{e.available_seats}</td>
                      <td>
                        <Button
                          variant="outline"
                          onClick={() => {
                            setSelected(e.id);
                          }}
                        >
                          View bookings
                        </Button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            {mine.length === 0 && (
              <div className="empty-state">
                <h3>Your first event starts here.</h3>
                <Button asChild>
                  <Link to="/create-event">Create event</Link>
                </Button>
              </div>
            )}
            {selected.length > 0 && (
              <section className="mt-10">
                <h2 className="text-xl font-semibold">Event bookings</h2>
                {bookings.isPending ? (
                  <p className="mt-4">Loading bookings…</p>
                ) : bookings.isError ? (
                  <p className="form-message">Unable to load event bookings.</p>
                ) : (
                  <div className="table-scroll">
                    <table className="organiser-table">
                      <thead>
                        <tr>
                          <th>Booking ID</th>
                          <th>Seats</th>
                          <th>Status</th>
                          <th>Booked on</th>
                        </tr>
                      </thead>
                      <tbody>
                        {bookings.data?.map((b) => (
                          <tr key={b.id}>
                            <td>{b.id}</td>
                            <td>{b.seat_count}</td>
                            <td>
                              <span className={`status-label ${b.status}`}>{b.status}</span>
                            </td>
                            <td>{dateLabel(b.created_at)}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                    {bookings.data?.length === 0 && (
                      <p className="mt-6">No bookings for this event yet.</p>
                    )}
                  </div>
                )}
              </section>
            )}
          </>
        ) : (
          <div className="empty-state">
            <ShieldCheck />
            <h3>Organiser access required</h3>
            <p>
              Your account is registered as an attendee. Organiser access must be granted by the
              platform owner.
            </p>
          </div>
        )}
      </div>
    </AppShell>
  );
}

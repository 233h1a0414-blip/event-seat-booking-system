import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import type { SubmitEvent } from "react";
import { ArrowLeft } from "lucide-react";
import { z } from "zod";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { AppShell } from "@/features/booking/shell";
import { useSession } from "@/features/booking/session";
import { createEvent } from "@/features/booking/data.functions";
import { pageHead } from "@/features/booking/shared";
export const Route = createFileRoute("/create-event")({
  head: () =>
    pageHead(
      "Create an event",
      "Create a Seatline event with a fixed seat capacity, date, and venue.",
    ),
  component: Create,
});
const categorySchema = z.enum(["Music", "Technology", "Arts & culture", "Workshops", "Other"]);
function Create() {
  const { user } = useSession();
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const fn = useServerFn(createEvent);
  const navigate = useNavigate();
  const client = useQueryClient();
  async function submit(e: SubmitEvent<HTMLFormElement>): Promise<void> {
    e.preventDefault();
    setBusy(true);
    setMessage("");
    const form = new FormData(e.currentTarget);
    try {
      const event = await fn({
        data: {
          title: z.string().parse(form.get("title")),
          description: z.string().parse(form.get("description")),
          location: z.string().parse(form.get("location")),
          date: new Date(z.string().parse(form.get("date"))).toISOString(),
          capacity: Number(form.get("capacity")),
          category: categorySchema.parse(form.get("category")),
        },
      });
      await client.invalidateQueries({ queryKey: ["events"] });
      await navigate({ to: "/events/$eventId", params: { eventId: event.id } });
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Unable to create event");
    } finally {
      setBusy(false);
    }
  }
  return (
    <AppShell>
      <div className="content-page page-width">
        <Link to="/organiser" className="back-link">
          <ArrowLeft />
          Organiser dashboard
        </Link>
        <div className="eyebrow">MAKE SOMETHING HAPPEN</div>
        <h1>Create an event</h1>
        {user === null ? (
          <Button asChild>
            <Link to="/auth">Sign in to continue</Link>
          </Button>
        ) : (
          <form
            className="form-grid create-form"
            onSubmit={(e) => {
              void submit(e);
            }}
          >
            <label>
              Event name
              <Input
                name="title"
                required
                minLength={3}
                maxLength={160}
                placeholder="A name worth remembering"
              />
            </label>
            <label>
              Description
              <textarea
                name="description"
                required
                maxLength={10_000}
                placeholder="What makes this experience special?"
              />
            </label>
            <label>
              Venue / location
              <Input name="location" required minLength={3} maxLength={300} />
            </label>
            <label>
              Date and time (your local time)
              <Input name="date" type="datetime-local" required />
            </label>
            <label>
              Seat capacity
              <Input name="capacity" type="number" min={1} max={100_000} required />
            </label>
            <label>
              Category
              <select name="category">
                {categorySchema.options.map((c) => (
                  <option key={c}>{c}</option>
                ))}
              </select>
            </label>
            {message.length > 0 && (
              <p className="form-message" role="alert">
                {message}
              </p>
            )}
            <Button type="submit" disabled={busy}>
              {busy ? "Creating event…" : "Create event"}
            </Button>
          </form>
        )}
      </div>
    </AppShell>
  );
}

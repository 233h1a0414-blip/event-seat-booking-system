import { createServerFn } from "@tanstack/react-start";
import { createClient } from "@supabase/supabase-js";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import type { Database } from "@/integrations/supabase/types";

export const listEvents = createServerFn({ method: "GET" }).handler(async () => {
  const url = process.env["SUPABASE_URL"];
  const key = process.env["SUPABASE_PUBLISHABLE_KEY"];
  if (url === undefined || key === undefined) {
    throw new Error("Event service unavailable");
  }
  const client = createClient<Database>(url, key, {
    auth: { persistSession: false },
    global: {
      fetch: (input, init) => {
        const headers = new Headers(init?.headers);
        if (key.startsWith("sb_") && headers.get("Authorization") === `Bearer ${key}`) {
          headers.delete("Authorization");
        }
        headers.set("apikey", key);
        return fetch(input, { ...init, headers });
      },
    },
  });
  const { data, error } = await client.rpc("list_events");
  if (error !== null) {
    throw new Error("Unable to load events. Please try again.");
  }
  return data;
});
export const holdSeats = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .validator(z.object({ eventId: z.uuid(), seats: z.number().int().min(1).max(100_000) }))
  .handler(async ({ data, context }) => {
    const result = await context.supabase.rpc("hold_seats", {
      p_event_id: data.eventId,
      p_seat_count: data.seats,
    });
    if (result.error !== null) {
      throw new Error(result.error.message);
    }
    return result.data;
  });
export const confirmHold = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .validator(z.object({ holdId: z.uuid(), key: z.uuid() }))
  .handler(async ({ data, context }) => {
    const result = await context.supabase.rpc("confirm_hold", {
      p_hold_id: data.holdId,
      p_idempotency_key: data.key,
    });
    if (result.error !== null) {
      throw new Error(result.error.message);
    }
    return result.data;
  });
export const cancelReservation = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .validator(z.object({ id: z.uuid(), kind: z.enum(["hold", "booking"]) }))
  .handler(async ({ data, context }) => {
    const result = await context.supabase.rpc("cancel_reservation", {
      p_id: data.id,
      p_kind: data.kind,
    });
    if (result.error !== null) {
      throw new Error(result.error.message);
    }
    return result.data;
  });
export const myReservations = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const [holds, bookings] = await Promise.all([
      context.supabase
        .from("holds")
        .select("*")
        .eq("user_id", context.userId)
        .order("created_at", { ascending: false }),
      context.supabase
        .from("bookings")
        .select("*")
        .eq("user_id", context.userId)
        .order("created_at", { ascending: false }),
    ]);
    if (holds.error !== null || bookings.error !== null) {
      throw new Error("Unable to load your bookings");
    }
    return { holds: holds.data, bookings: bookings.data };
  });
export const createEvent = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .validator(
    z.object({
      title: z.string().min(3).max(160),
      description: z.string().max(10_000),
      location: z.string().min(3).max(300),
      date: z.iso.datetime(),
      capacity: z.number().int().min(1).max(100_000),
      category: z.enum(["Music", "Technology", "Arts & culture", "Workshops", "Other"]),
    }),
  )
  .handler(async ({ data, context }) => {
    const result = await context.supabase.rpc("create_event", {
      p_title: data.title,
      p_description: data.description,
      p_location: data.location,
      p_event_date: data.date,
      p_total_seats: data.capacity,
      p_category: data.category,
    });
    if (result.error !== null) {
      throw new Error(result.error.message);
    }
    return result.data;
  });
export const organiserBookings = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .validator(z.object({ eventId: z.uuid() }))
  .handler(async ({ data, context }) => {
    const result = await context.supabase.rpc("organiser_bookings", { p_event_id: data.eventId });
    if (result.error !== null) {
      throw new Error(result.error.message);
    }
    return result.data;
  });

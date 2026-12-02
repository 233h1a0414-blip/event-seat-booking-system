import { createClient } from "@supabase/supabase-js";
import type { PostgrestError } from "@supabase/supabase-js";
import { z } from "zod";
import type { Database, Json } from "@/integrations/supabase/types";
function response(data: Json, error: PostgrestError | null): Response {
  if (error !== null) {
    return Response.json(
      { error: error.message },
      {
        status: error.code === "42501" ? 403 : error.code === "P0002" ? 404 : 409,
        headers: { "Cache-Control": "no-store" },
      },
    );
  }
  return Response.json(data, { headers: { "Cache-Control": "no-store" } });
}
export async function bookingApi(request: Request, path: string): Promise<Response> {
  const url = process.env["SUPABASE_URL"];
  const key = process.env["SUPABASE_PUBLISHABLE_KEY"];
  if (url === undefined || key === undefined) {
    return Response.json({ error: "Service unavailable" }, { status: 503 });
  }
  const bearer = request.headers.get("Authorization");
  const authHeaders: Record<string, string> = {};
  if (bearer !== null) { authHeaders['Authorization'] = bearer; }
  const client = createClient<Database>(url, key, {
    auth: { persistSession: false, autoRefreshToken: false },
    global: {
      headers: authHeaders,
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
  const parts = path.split("/");
  const kind = parts.at(0);
  const id = parts.at(1);
  const action = parts.at(2);
  const method = request.method;
  try {
    if ((kind === "login" || kind === "register") && method === "POST") {
      const body = z
        .object({
          email: z.email(),
          password: z.string().min(8).max(128),
          name: z.string().max(120).optional(),
        })
        .parse(await request.json());
      if (kind === "register") {
        const origin = new URL(request.url).origin;
        const result = await client.auth.signUp({
          email: body.email,
          password: body.password,
          options: { data: { name: body.name ?? "" }, emailRedirectTo: origin },
        });
        return Response.json(
          result.error === null
            ? { confirmation_required: result.data.session === null }
            : { error: result.error.message },
          { status: result.error === null ? 201 : 400 },
        );
      }
      const result = await client.auth.signInWithPassword({
        email: body.email,
        password: body.password,
      });
      return Response.json(
        result.error === null
          ? { session: result.data.session }
          : { error: "Invalid email or password" },
        { status: result.error === null ? 200 : 401, headers: { "Cache-Control": "no-store" } },
      );
    }
    if (kind === "events" && method === "GET") {
      const result = await client.rpc("list_events");
      if (result.error !== null) {
        return response(null, result.error);
      }
      if (id === undefined) {
        return response(result.data, null);
      }
      const eid = z.uuid().parse(id);
      const catalog = z
        .array(
          z.object({
            id: z.uuid(),
            title: z.string(),
            description: z.string(),
            location: z.string(),
            event_date: z.string(),
            total_seats: z.number(),
            held_seats: z.number(),
            booked_seats: z.number(),
            available_seats: z.number(),
            category: z.string(),
            image_key: z.string(),
          }),
        )
        .parse(result.data);
      const event = catalog.find((e) => e.id === eid);
      if (event === undefined) {
        return Response.json({ error: "Event not found" }, { status: 404 });
      }
      return response(
        action === "availability"
          ? {
              total_seats: event.total_seats,
              held_seats: event.held_seats,
              booked_seats: event.booked_seats,
              available_seats: event.available_seats,
            }
          : event,
        null,
      );
    }
    if (bearer === null || !bearer.startsWith("Bearer ")) {
      return Response.json({ error: "Sign in required" }, { status: 401 });
    }
    const verified = await client.auth.getUser(bearer.slice(7));
    if (verified.error !== null || verified.data.user === null) {
      return Response.json({ error: "Invalid session" }, { status: 401 });
    }
    if (kind === "logout" && method === "POST") {
      const { supabaseAdmin } = await import('@/integrations/supabase/client.server');
      const result = await supabaseAdmin.auth.admin.signOut(bearer.slice(7), 'local');
      return Response.json({ success: result.error === null });
    }
    if (kind === "events" && id === undefined && method === "POST") {
      const body = z
        .object({
          title: z.string().min(3).max(160),
          description: z.string().max(10_000),
          location: z.string().min(3).max(300),
          event_date: z.iso.datetime(),
          total_seats: z.number().int().min(1).max(100_000),
          category: z
            .enum(["Music", "Technology", "Arts & culture", "Workshops", "Other"])
            .default("Other"),
        })
        .parse(await request.json());
      const result = await client.rpc("create_event", {
        p_title: body.title,
        p_description: body.description,
        p_location: body.location,
        p_event_date: body.event_date,
        p_total_seats: body.total_seats,
        p_category: body.category,
      });
      return response(result.data, result.error);
    }
    if (kind === "events" && action === "hold" && method === "POST") {
      const eid = z.uuid().parse(id);
      const body = z
        .object({ seat_count: z.number().int().min(1).max(100_000) })
        .parse(await request.json());
      const result = await client.rpc("hold_seats", {
        p_event_id: eid,
        p_seat_count: body.seat_count,
      });
      return response(result.data, result.error);
    }
    if (kind === "holds" && id === undefined && method === "GET") {
      const result = await client.from("holds").select("*").eq("user_id", verified.data.user.id);
      return response(result.data, result.error);
    }
    if (kind === "holds" && action === "confirm" && method === "POST") {
      const hid = z.uuid().parse(id);
      const ik = z.uuid().parse(request.headers.get("Idempotency-Key"));
      const result = await client.rpc("confirm_hold", { p_hold_id: hid, p_idempotency_key: ik });
      return response(result.data, result.error);
    }
    if (kind === "holds" && method === "DELETE") {
      const result = await client.rpc("cancel_reservation", {
        p_id: z.uuid().parse(id),
        p_kind: "hold",
      });
      return response(result.data, result.error);
    }
    if (kind === "bookings" && method === "GET") {
      const query = client.from("bookings").select("*").eq("user_id", verified.data.user.id);
      const result =
        id === "my"
          ? await query.order("created_at", { ascending: false })
          : await query.eq("id", z.uuid().parse(id)).maybeSingle();
      if (result.data === null && result.error === null) {
        return Response.json({ error: "Booking not found" }, { status: 404 });
      }
      return response(result.data, result.error);
    }
    if (kind === "bookings" && action === "cancel" && method === "POST") {
      const result = await client.rpc("cancel_reservation", {
        p_id: z.uuid().parse(id),
        p_kind: "booking",
      });
      return response(result.data, result.error);
    }
    return Response.json({ error: "Endpoint not found" }, { status: 404 });
  } catch (error) {
    return Response.json(
      {
        error:
          error instanceof Error && error.name === "ZodError"
            ? "Invalid request fields"
            : "Unable to process request",
      },
      { status: error instanceof Error && error.name === "ZodError" ? 400 : 500 },
    );
  }
}

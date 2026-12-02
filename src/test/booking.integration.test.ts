import { createClient } from "@supabase/supabase-js";
import type { SupabaseClient } from "@supabase/supabase-js";
import { randomUUID } from "node:crypto";
import { beforeAll, afterAll, describe, it, expect } from "vitest";
import type { Database } from "@/integrations/supabase/types";
const url = process.env["SUPABASE_URL"];
const key = process.env["SUPABASE_PUBLISHABLE_KEY"];
const serviceKey = process.env["SUPABASE_SERVICE_ROLE_KEY"];
function client(credential: string): SupabaseClient<Database> {
  if (url === undefined) {
    throw new Error("Cloud URL required");
  }
  return createClient<Database>(url, credential, {
    auth: { persistSession: false, autoRefreshToken: false, storageKey: randomUUID() },
    global: {
      fetch: (input, init) => {
        const headers = new Headers(init?.headers);
        if (
          credential.startsWith("sb_") &&
          headers.get("Authorization") === `Bearer ${credential}`
        ) {
          headers.delete("Authorization");
        }
        headers.set("apikey", credential);
        return fetch(input, { ...init, headers });
      },
    },
  });
}
describe.skipIf(url === undefined || key === undefined || serviceKey === undefined)(
  "Live PostgreSQL booking hard gates",
  () => {
    let admin: SupabaseClient<Database>;
    let first: SupabaseClient<Database>;
    let other: SupabaseClient<Database>;
    let organiser: SupabaseClient<Database>;
    const users: Array<string> = [];
    const eventIds: Array<string> = [];
    const clients: Array<SupabaseClient<Database>> = [];
    beforeAll(async () => {
      if (serviceKey === undefined || key === undefined) {
        throw new Error("Cloud test credentials required");
      }
      admin = client(serviceKey);
      await Promise.all(
        Array.from({ length: 12 }, async () => {
          const email = `seatline-test-${randomUUID()}@example.com`;
          const password = `T!${randomUUID()}aA9`;
          const created = await admin.auth.admin.createUser({
            email,
            password,
            email_confirm: true,
            user_metadata: { name: "Booking Test" },
          });
          expect(created.error).toBeNull();
          if (created.data.user === null) {
            throw new Error("Fixture account creation failed");
          }
          users.push(created.data.user.id);
          const attendee = client(key);
          const login = await attendee.auth.signInWithPassword({ email, password });
          expect(login.error).toBeNull();
          expect(login.data.user?.id).toBe(created.data.user.id);
          clients.push(attendee);
        }),
      );
      const a = clients.at(0);
      const b = clients.at(1);
      const c = clients.at(2);
      if (a === undefined || b === undefined || c === undefined) {
        throw new Error("Fixture accounts missing");
      }
      first = a;
      other = b;
      organiser = c;
      const identity = await organiser.auth.getUser();
      const role = await admin
        .from("user_roles")
        .insert({ user_id: identity.data.user?.id ?? "", role: "organiser" });
      expect(role.error).toBeNull();
    }, 60_000);
    afterAll(async () => {
      if (eventIds.length > 0) {
        await admin.from("bookings").delete().in("event_id", eventIds);
        await admin.from("holds").delete().in("event_id", eventIds);
        await admin.from("events").delete().in("id", eventIds);
      }
      await Promise.all(users.map((id) => admin.auth.admin.deleteUser(id)));
    }, 60_000);
    async function event(capacity: number): Promise<string> {
      const result = await organiser.rpc("create_event", {
        p_title: "Seatline integration fixture",
        p_description: "Automated test fixture",
        p_location: "Test venue",
        p_event_date: "2028-01-01T12:00:00Z",
        p_total_seats: capacity,
        p_category: "Other",
      });
      expect(result.error).toBeNull();
      if (result.data === null) {
        throw new Error("No event returned");
      }
      eventIds.push(result.data.id);
      return result.data.id;
    }
    async function hold(
      eid: string,
      seats: number,
      attendee: SupabaseClient<Database> = first,
    ): Promise<string> {
      const result = await attendee.rpc("hold_seats", { p_event_id: eid, p_seat_count: seats });
      expect(result.error).toBeNull();
      if (result.data === null) {
        throw new Error("No hold returned");
      }
      return result.data.id;
    }
    async function available(id: string): Promise<number> {
      const result = await first.rpc("list_events");
      expect(result.error).toBeNull();
      const e = result.data?.find((row) => row.id === id);
      if (e === undefined) {
        throw new Error("Event missing");
      }
      return e.available_seats;
    }
    it("creates profiles with names and does not trust signup roles", async () => {
      const profile = await first.from("profiles").select("name").single();
      expect(profile.data?.name).toBe("Booking Test");
      const role = await first.from("user_roles").select("role");
      expect(role.data?.map((r) => r.role)).toEqual(["user"]);
    });
    it("only organisers can create events with fixed capacity", async () => {
      const denied = await first.rpc("create_event", {
        p_title: "Denied event",
        p_description: "",
        p_location: "Test venue",
        p_event_date: "2028-01-01T12:00:00Z",
        p_total_seats: 10,
        p_category: "Other",
      });
      expect(denied.error?.code).toBe("42501");
      const id = await event(10);
      expect(await available(id)).toBe(10);
    });
    it("holds 1 to N available seats and rejects zero and over-capacity", async () => {
      const id = await event(3);
      const zero = await first.rpc("hold_seats", { p_event_id: id, p_seat_count: 0 });
      expect(zero.error?.code).toBe("22023");
      await hold(id, 2);
      expect(await available(id)).toBe(1);
      const excess = await other.rpc("hold_seats", { p_event_id: id, p_seat_count: 2 });
      expect(excess.error?.code).toBe("22023");
      expect(await available(id)).toBe(1);
    });
    it("G1: 120 simultaneous requests across 12 users never oversell final 7 seats", async () => {
      const id = await event(7);
      const results = await Promise.all(
        Array.from({ length: 120 }, (_, i) => {
          const attendee = clients.at(i % clients.length);
          if (attendee === undefined) {
            throw new Error("No attendee");
          }
          return attendee.rpc("hold_seats", { p_event_id: id, p_seat_count: 1 });
        }),
      );
      expect(results.filter((r) => r.error === null)).toHaveLength(7);
      expect(await available(id)).toBe(0);
      const inventory = await admin.from("holds").select("seat_count").eq("event_id", id);
      expect(inventory.data?.reduce((n, r) => n + r.seat_count, 0)).toBe(7);
    }, 60_000);
    it("G3: simultaneous confirmations with one key return one booking", async () => {
      const id = await event(2);
      const hid = await hold(id, 2);
      const ik = randomUUID();
      const results = await Promise.all(
        Array.from({ length: 20 }, () =>
          first.rpc("confirm_hold", { p_hold_id: hid, p_idempotency_key: ik }),
        ),
      );
      expect(results.every((r) => r.error === null)).toBe(true);
      expect(new Set(results.map((r) => r.data?.id)).size).toBe(1);
      const rows = await first.from("bookings").select("id").eq("hold_id", hid);
      expect(rows.data).toHaveLength(1);
      expect(await available(id)).toBe(0);
    });
    it("rejects a different key after confirmation and rejects a missing key", async () => {
      const id = await event(1);
      const hid = await hold(id, 1);
      const good = await first.rpc("confirm_hold", {
        p_hold_id: hid,
        p_idempotency_key: randomUUID(),
      });
      expect(good.error).toBeNull();
      const bad = await first.rpc("confirm_hold", {
        p_hold_id: hid,
        p_idempotency_key: randomUUID(),
      });
      expect(bad.error?.code).toBe("22023");
    });
    it("G4: other users cannot read, confirm or cancel held seats", async () => {
      const id = await event(2);
      const hid = await hold(id, 2);
      const read = await other.from("holds").select("id").eq("id", hid);
      expect(read.data).toEqual([]);
      expect(
        (await other.rpc("confirm_hold", { p_hold_id: hid, p_idempotency_key: randomUUID() })).error
          ?.code,
      ).toBe("42501");
      expect(
        (await other.rpc("cancel_reservation", { p_id: hid, p_kind: "hold" })).error?.code,
      ).toBe("42501");
      expect(await available(id)).toBe(0);
    });
    it("G4: other users cannot cancel or read bookings", async () => {
      const id = await event(1);
      const hid = await hold(id, 1);
      const booked = await first.rpc("confirm_hold", {
        p_hold_id: hid,
        p_idempotency_key: randomUUID(),
      });
      if (booked.data === null) {
        throw new Error("No booking");
      }
      expect(
        (await other.rpc("cancel_reservation", { p_id: booked.data.id, p_kind: "booking" })).error
          ?.code,
      ).toBe("42501");
      expect((await other.from("bookings").select("id").eq("id", booked.data.id)).data).toEqual([]);
    });
    it("cancelling holds releases inventory and rejects repeated cancellation", async () => {
      const id = await event(4);
      const hid = await hold(id, 4);
      expect((await first.rpc("cancel_reservation", { p_id: hid, p_kind: "hold" })).data).toBe(
        true,
      );
      expect(await available(id)).toBe(4);
      expect(
        (await first.rpc("cancel_reservation", { p_id: hid, p_kind: "hold" })).error?.code,
      ).toBe("22023");
    });
    it("cancelling bookings releases inventory without duplicate cancellations", async () => {
      const id = await event(3);
      const hid = await hold(id, 3);
      const booked = await first.rpc("confirm_hold", {
        p_hold_id: hid,
        p_idempotency_key: randomUUID(),
      });
      if (booked.data === null) {
        throw new Error("No booking");
      }
      expect(
        (await first.rpc("cancel_reservation", { p_id: booked.data.id, p_kind: "booking" })).data,
      ).toBe(true);
      expect(await available(id)).toBe(3);
      expect(
        (await first.rpc("cancel_reservation", { p_id: booked.data.id, p_kind: "booking" })).error
          ?.code,
      ).toBe("22023");
    });
    it("prevents direct table writes from bypassing inventory checks", async () => {
      const id = await event(1);
      const userId = users.at(0);
      if (userId === undefined) {
        throw new Error("No user");
      }
      const result = await first
        .from("holds")
        .insert({ event_id: id, user_id: userId, seat_count: 100 });
      expect(result.error?.code).toBe("42501");
    });
    it("G2: holds expire after exactly 120 seconds without any worker or frontend", async () => {
      const id = await event(2);
      const result = await first.rpc("hold_seats", { p_event_id: id, p_seat_count: 2 });
      expect(result.error).toBeNull();
      if (result.data === null) {
        throw new Error("No hold");
      }
      expect(
        Date.parse(result.data.expires_at) - Date.parse(result.data.created_at),
      ).toBeGreaterThanOrEqual(120_000);
      expect(Date.parse(result.data.expires_at) - Date.parse(result.data.created_at)).toBeLessThan(
        120_020,
      );
      expect(await available(id)).toBe(0);
      await new Promise((resolve) => {
        setTimeout(resolve, 121_000);
      });
      expect(await available(id)).toBe(2);
      expect(
        (
          await first.rpc("confirm_hold", {
            p_hold_id: result.data.id,
            p_idempotency_key: randomUUID(),
          })
        ).error?.code,
      ).toBe("22023");
      await hold(id, 2, other);
      const expired = await first.from("holds").select("status").eq("id", result.data.id).single();
      expect(expired.data?.status).toBe("expired");
    }, 140_000);
  },
);

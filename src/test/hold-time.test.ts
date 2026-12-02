import { describe, expect, it } from "vitest";
import { remainingSeconds, holdStatus } from "@/features/booking/shared";
describe("Two-minute hold display", () => {
  it("starts with 120 seconds and reaches zero exactly at expiry", () => {
    const start = Date.parse("2027-01-01T00:00:00Z");
    const expiry = "2027-01-01T00:02:00Z";
    expect(remainingSeconds(expiry, start)).toBe(120);
    expect(remainingSeconds(expiry, start - 1000)).toBe(120);
    expect(remainingSeconds(expiry, start + 119_000)).toBe(1);
    expect(remainingSeconds(expiry, start + 120_000)).toBe(0);
  });
  it("shows an active row as expired at its database deadline", () => {
    expect(holdStatus("active", "2027-01-01T00:02:00Z", Date.parse("2027-01-01T00:02:00Z"))).toBe(
      "expired",
    );
    expect(
      holdStatus("cancelled", "2027-01-01T00:02:00Z", Date.parse("2027-01-01T00:03:00Z")),
    ).toBe("cancelled");
  });
});

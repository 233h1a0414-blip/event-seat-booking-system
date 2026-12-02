import { createFileRoute } from "@tanstack/react-router";
export const Route = createFileRoute("/api/$")({
  server: {
    handlers: {
      GET: async ({ request }) => {
        const { bookingApi } = await import("@/lib/booking-api.server");
        return bookingApi(request, new URL(request.url).pathname.slice(5));
      },
      POST: async ({ request }) => {
        const { bookingApi } = await import("@/lib/booking-api.server");
        return bookingApi(request, new URL(request.url).pathname.slice(5));
      },
      DELETE: async ({ request }) => {
        const { bookingApi } = await import("@/lib/booking-api.server");
        return bookingApi(request, new URL(request.url).pathname.slice(5));
      },
    },
  },
});

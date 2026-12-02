import { createFileRoute } from "@tanstack/react-router";
import { useSuspenseQuery } from "@tanstack/react-query";
import { useState } from "react";
import { Search, MapPin, ArrowUpRight, SlidersHorizontal, X, Ticket } from "lucide-react";
import { Button } from "@/components/ui/button";
import { AppShell } from "@/features/booking/shell";
import { EventCard } from "@/features/booking/event-card";
import { categories, eventOptions, eventImage, pageHead } from "@/features/booking/shared";
export const Route = createFileRoute("/")({
  loader: ({ context }) => context.queryClient.ensureQueryData(eventOptions),
  head: () =>
    pageHead(
      "Discover events",
      "Discover live music, creative workshops and inspiring events in Bengaluru. Reserve your place with Seatline.",
    ),
  component: Discover,
});
function Discover() {
  const { data: events } = useSuspenseQuery(eventOptions);
  const [category, setCategory] = useState("All events");
  const [search, setSearch] = useState("");
  const [sort, setSort] = useState("date");
  const [filters, setFilters] = useState(false);
  const [availableOnly, setAvailableOnly] = useState(false);
  const filtered = events
    .filter(
      (e) =>
        (category === "All events" || e.category === category) &&
        `${e.title} ${e.location}`.toLowerCase().includes(search.toLowerCase()) &&
        (!availableOnly || e.available_seats > 0),
    )
    .toSorted((a, b) =>
      sort === "availability"
        ? b.available_seats - a.available_seats
        : Date.parse(a.event_date) - Date.parse(b.event_date),
    );
  return (
    <AppShell>
      <section className="discovery-intro page-width">
        <div>
          <div className="eyebrow">
            <span className="live-dot" /> OUT THERE, TOGETHER
          </div>
          <h1>
            Find your next
            <br />
            <span className="serif-word">you-had-to-be-there.</span>
          </h1>
          <p>Live music, fresh ideas, and moments worth showing up for.</p>
        </div>
        <span className="intro-location">
          <MapPin />
          Bengaluru, India
        </span>
      </section>
      <section className="featured-event page-width">
        <div className="featured-photo">
          <img src={eventImage("concert")} alt="Live outdoor concert at twilight" />
          <div className="featured-overlay">
            <span className="featured-label">
              THE SPOTLIGHT <span>01 / 03</span>
            </span>
            <div className="featured-copy">
              <span className="eyebrow">MUSIC · JAN 16, 2027</span>
              <h2>
                After Hours:
                <br />
                Live Sessions
              </h2>
              <p>One stage. A thousand good memories.</p>
              <Button variant="spotlight" asChild>
                <a href="/events/11111111-1111-4111-8111-111111111111">
                  Explore event <ArrowUpRight />
                </a>
              </Button>
            </div>
            <div className="featured-bottom">
              <span>
                <MapPin />
                The Courtyard, Bengaluru
              </span>
              <span>LIVE MUSIC. REAL CONNECTIONS.</span>
            </div>
          </div>
        </div>
        <aside className="spotlight-note">
          <Ticket />
          <span className="eyebrow">MAKE ROOM FOR MORE</span>
          <h3>
            A little less scrolling.
            <br />A lot more <em>living.</em>
          </h3>
          <p>Your next favourite memory starts with a seat.</p>
          <div className="note-bottom">
            <span>
              Find your people.
              <br />
              Book your place.
            </span>
            <ArrowUpRight />
          </div>
        </aside>
      </section>
      <section className="events-section page-width">
        <div className="section-heading">
          <div>
            <div className="eyebrow">YOUR CITY. YOUR SCENE.</div>
            <h2>What’s happening</h2>
          </div>
          <span className="event-count">{events.length} upcoming experiences</span>
        </div>
        <div className="discovery-tools">
          <div className="category-tabs" role="group" aria-label="Event categories">
            {categories.map((item) => (
              <Button
                key={item}
                variant={category === item ? "default" : "ghost"}
                onClick={() => {
                  setCategory(item);
                }}
              >
                {item}
              </Button>
            ))}
          </div>
          <div className="search-controls">
            <div className="search-box">
              <Search />
              <input
                aria-label="Search events"
                placeholder="Search events…"
                value={search}
                onChange={(e) => {
                  setSearch(e.target.value);
                }}
              />
              {search.length > 0 && (
                <Button
                  variant="ghost"
                  size="icon"
                  aria-label="Clear search"
                  onClick={() => {
                    setSearch("");
                  }}
                >
                  <X />
                </Button>
              )}
            </div>
            <Button
              variant="outline"
              size="icon"
              aria-label="Filter events"
              onClick={() => {
                setFilters(!filters);
              }}
            >
              <SlidersHorizontal />
            </Button>
          </div>
        </div>
        {filters && (
          <div className="filter-panel">
            <label>
              <input
                type="checkbox"
                checked={availableOnly}
                onChange={(e) => {
                  setAvailableOnly(e.target.checked);
                }}
              />
              Seats available only
            </label>
            <label>
              Sort by{" "}
              <select
                value={sort}
                onChange={(e) => {
                  setSort(e.target.value);
                }}
              >
                <option value="date">Soonest first</option>
                <option value="availability">Most seats available</option>
              </select>
            </label>
          </div>
        )}
        <div className="event-grid">
          {filtered.map((event) => (
            <EventCard key={event.id} event={event} />
          ))}
        </div>
        {filtered.length === 0 && (
          <div className="empty-state">
            <Search />
            <h3>No events found</h3>
            <p>Try another search or category.</p>
            <Button
              variant="outline"
              onClick={() => {
                setSearch("");
                setCategory("All events");
                setAvailableOnly(false);
              }}
            >
              Clear filters
            </Button>
          </div>
        )}
      </section>
    </AppShell>
  );
}

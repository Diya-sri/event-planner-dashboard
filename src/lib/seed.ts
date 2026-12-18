import type { Category, DailyMetric, EventFormat, EventStatus, PlannedEvent, Topic } from '../types';
import { CITIES } from '../types';
import { addDays, lastNDays } from './dates';
import { createRandom } from './random';

const EVENTS: { name: string; category: Category; topics: Topic[] }[] = [
  { name: 'Frontend Builders Meetup', category: 'meetup', topics: ['tech', 'community'] },
  { name: 'Intro to UX Research', category: 'workshop', topics: ['design', 'education'] },
  { name: 'Downtown Food Truck Night', category: 'social', topics: ['food', 'community'] },
  { name: 'Startup Pitch Evening', category: 'meetup', topics: ['business', 'tech'] },
  { name: 'Spring Design Conference', category: 'conference', topics: ['design'] },
  { name: 'Sunrise Yoga in the Park', category: 'social', topics: ['wellness'] },
  { name: 'Open Mic and Jazz Night', category: 'social', topics: ['music', 'community'] },
  { name: 'Data Visualization Bootcamp', category: 'workshop', topics: ['tech', 'education'] },
  { name: 'Women in Tech Breakfast', category: 'meetup', topics: ['tech', 'community'] },
  { name: 'Small Business Tax Clinic', category: 'workshop', topics: ['business', 'education'] },
  { name: 'Indie Game Showcase', category: 'social', topics: ['tech', 'music'] },
  { name: 'Cloud Engineering Summit', category: 'conference', topics: ['tech'] },
  { name: 'Plant-Based Cooking Class', category: 'workshop', topics: ['food', 'wellness'] },
  { name: 'Photography Walk', category: 'social', topics: ['design', 'community'] },
  { name: 'Product Management Forum', category: 'conference', topics: ['business', 'tech'] },
  { name: 'Mindful Leadership Retreat', category: 'conference', topics: ['wellness', 'business'] },
  { name: 'Accessibility Testing Lab', category: 'workshop', topics: ['tech', 'design'] },
  { name: 'Neighborhood Book Swap', category: 'social', topics: ['education', 'community'] },
  { name: 'Coffee Tasting Morning', category: 'social', topics: ['food'] },
  { name: 'Resume Review Night', category: 'meetup', topics: ['education', 'business'] },
  { name: 'Hackathon Weekend', category: 'conference', topics: ['tech', 'community'] },
  { name: 'Watercolor Basics', category: 'workshop', topics: ['design', 'education'] },
  { name: 'Live Music Fundraiser', category: 'social', topics: ['music', 'community'] },
  { name: 'Freelancer Networking Lunch', category: 'meetup', topics: ['business', 'community'] },
];

const CAPACITY: Record<Category, number[]> = {
  conference: [300, 500, 800, 1200],
  workshop: [20, 30, 40, 60],
  meetup: [50, 80, 120, 150],
  social: [40, 100, 200, 400],
};

const PRICE_DOLLARS: Record<Category, [number, number]> = {
  conference: [99, 349],
  workshop: [25, 120],
  meetup: [5, 25],
  social: [10, 45],
};

export const HISTORY_DAYS = 60;

/**
 * Builds the demo account: 24 events with up to 60 days of daily page activity ending today.
 * Everything comes from a seeded generator, so the same `today` and `seed` always give the same data.
 */
export function createSeed(today: string, seed = 2027): { events: PlannedEvent[]; metrics: DailyMetric[] } {
  const rnd = createRandom(seed);
  const events: PlannedEvent[] = [];
  const metrics: DailyMetric[] = [];
  const statusPlan: EventStatus[] = [
    ...Array<EventStatus>(10).fill('open'),
    ...Array<EventStatus>(4).fill('closed'),
    ...Array<EventStatus>(6).fill('past'),
    ...Array<EventStatus>(4).fill('draft'),
  ];
  const statuses = rnd.sample(statusPlan, statusPlan.length);

  EVENTS.forEach((spec, i) => {
    const status = statuses[i] as EventStatus;
    const format: EventFormat = rnd.pick(['in_person', 'in_person', 'in_person', 'online', 'hybrid']);
    const free = spec.category !== 'conference' && rnd.next() < 0.35;
    const priceCents = free ? 0 : rnd.int(...PRICE_DOLLARS[spec.category]) * 100;
    const earlyBirdCents = !free && rnd.next() < 0.4 ? Math.round((priceCents * 0.75) / 100) * 100 : null;
    const capacity = rnd.pick(CAPACITY[spec.category]);

    // When registration opened, when the event starts, and the last day anyone could register.
    let startDate: string;
    let announced: string;
    let lastSalesDay: string;
    if (status === 'past') {
      startDate = addDays(today, -rnd.int(3, 45));
      announced = addDays(startDate, -rnd.int(20, 50));
      lastSalesDay = addDays(startDate, -1);
    } else if (status === 'draft') {
      startDate = addDays(today, rnd.int(20, 90));
      announced = today;
      lastSalesDay = addDays(today, -1);
    } else {
      startDate = addDays(today, rnd.int(5, 75));
      announced = addDays(today, -rnd.int(10, 55));
      lastSalesDay = status === 'closed' ? addDays(today, -rnd.int(1, 8)) : today;
    }
    const multiDay = spec.category === 'conference' && rnd.next() < 0.6;

    const event: PlannedEvent = {
      id: `evt_${String(i + 1).padStart(3, '0')}`,
      name: spec.name,
      category: spec.category,
      status,
      format,
      city: format === 'online' ? null : rnd.pick(CITIES),
      capacity,
      ticketType: free ? 'free' : 'paid',
      priceCents,
      earlyBirdCents,
      startDate,
      endDate: multiDay ? addDays(startDate, rnd.int(1, 2)) : null,
      topics: spec.topics,
      createdAt: `${addDays(announced, -rnd.int(1, 5))}T17:00:00.000Z`,
    };
    events.push(event);
    if (status === 'draft') return;

    const conversion = rnd.between(free ? 0.06 : 0.025, free ? 0.12 : 0.06);
    const baseViews = capacity * rnd.between(0.4, 0.9);
    const earlyBirdEnds = addDays(announced, rnd.int(7, 20));
    let seatsLeft = capacity;

    for (const date of lastNDays(today, HISTORY_DAYS)) {
      if (date < announced || date > lastSalesDay) continue;
      // Interest climbs as the event gets closer.
      const daysOut = Math.max(1, (Date.parse(startDate) - Date.parse(date)) / 86_400_000);
      const views = Math.round(baseViews * rnd.between(0.6, 1.3) * (1 + 6 / daysOut));
      const registrations = Math.min(seatsLeft, Math.round(views * conversion * rnd.between(0.7, 1.3)));
      const cancellations = Math.min(registrations, Math.round(registrations * rnd.between(0, 0.08)));
      seatsLeft -= registrations - cancellations;
      const ticketCents = earlyBirdCents !== null && date <= earlyBirdEnds ? earlyBirdCents : priceCents;
      metrics.push({ eventId: event.id, date, views, registrations, cancellations, revenueCents: registrations * ticketCents });
    }
  });

  return { events, metrics };
}

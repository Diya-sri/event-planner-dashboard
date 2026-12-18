export type EventStatus = 'open' | 'closed' | 'draft' | 'past';
export type Category = 'conference' | 'workshop' | 'meetup' | 'social';
export type EventFormat = 'in_person' | 'online' | 'hybrid';
export type TicketType = 'free' | 'paid';
export type Topic = 'tech' | 'design' | 'business' | 'music' | 'food' | 'wellness' | 'education' | 'community';

/** Money is stored in integer cents to avoid floating-point rounding errors. */
export interface PlannedEvent {
  id: string;
  name: string;
  category: Category;
  status: EventStatus;
  format: EventFormat;
  city: string | null; // null for online events
  capacity: number;
  ticketType: TicketType;
  priceCents: number; // 0 for free events
  earlyBirdCents: number | null;
  startDate: string; // YYYY-MM-DD
  endDate: string | null; // for multi-day events
  topics: Topic[];
  createdAt: string;
}

/** One day of activity on an event's page. */
export interface DailyMetric {
  eventId: string;
  date: string;
  views: number;
  registrations: number;
  cancellations: number;
  revenueCents: number;
}

export interface Totals {
  views: number;
  registrations: number;
  cancellations: number;
  revenueCents: number;
}

export interface DailyPoint extends Totals {
  date: string;
}

/** An event plus its last-30-day totals and seats taken so far, as the list endpoint returns it. */
export interface EventRow extends PlannedEvent {
  last30: Totals;
  seatsTaken: number;
}

/** What the builder form sends to the API. */
export type EventInput = Omit<PlannedEvent, 'id' | 'status' | 'createdAt'>;

export const CATEGORY_LABELS: Record<Category, string> = {
  conference: 'Conference',
  workshop: 'Workshop',
  meetup: 'Meetup',
  social: 'Social',
};

export const STATUS_LABELS: Record<EventStatus, string> = {
  open: 'Registration open',
  closed: 'Registration closed',
  draft: 'Draft',
  past: 'Past',
};

export const FORMAT_LABELS: Record<EventFormat, string> = {
  in_person: 'In person',
  online: 'Online',
  hybrid: 'Hybrid',
};

export const TOPIC_LABELS: Record<Topic, string> = {
  tech: 'Tech',
  design: 'Design',
  business: 'Business',
  music: 'Music',
  food: 'Food and drink',
  wellness: 'Wellness',
  education: 'Education',
  community: 'Community',
};

export const CITIES = [
  'Austin', 'Chicago', 'London', 'Los Angeles', 'New York', 'San Francisco', 'Seattle', 'Toronto',
] as const;

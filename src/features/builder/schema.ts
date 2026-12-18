import { z } from 'zod';
import type { Category, EventFormat, EventInput, PlannedEvent, Topic } from '../../types';
import { CITIES } from '../../types';
import { addDays, isValidIsoDate } from '../../lib/dates';

export const CATEGORY_VALUES = ['conference', 'workshop', 'meetup', 'social'] as const satisfies readonly Category[];
export const FORMAT_VALUES = ['in_person', 'online', 'hybrid'] as const satisfies readonly EventFormat[];
export const TOPIC_VALUES = [
  'tech', 'design', 'business', 'music', 'food', 'wellness', 'education', 'community',
] as const satisfies readonly Topic[];

/** Number inputs give NaN when empty; treat that as "no value". */
const optionalNumber = z.preprocess(
  (v) => (typeof v === 'number' && Number.isNaN(v) ? undefined : v),
  z.number().optional(),
);

interface SchemaOptions {
  today: string;
  /** When editing an event, its saved start date is allowed even if it is now in the past. */
  originalStartDate?: string;
}

/**
 * One schema validates the whole form. Each builder step only shows the errors for its own fields,
 * and the rules that compare fields (city for in-person events, prices, dates) live in superRefine.
 */
export function buildEventSchema({ today, originalStartDate }: SchemaOptions) {
  return z
    .object({
      name: z.string().trim().min(3, 'Name must be at least 3 characters').max(60, 'Name must be 60 characters or fewer'),
      category: z.enum(CATEGORY_VALUES, { error: 'Choose a category' }),
      topics: z.array(z.enum(TOPIC_VALUES)).min(1, 'Pick at least one topic').max(3, 'Pick up to 3 topics'),
      format: z.enum(FORMAT_VALUES),
      city: z.string(),
      capacity: z
        .number({ error: 'Enter how many people can attend' })
        .int('Capacity must be a whole number')
        .min(1, 'Capacity must be at least 1')
        .max(50000, 'Capacity can be at most 50,000'),
      ticketType: z.enum(['free', 'paid']),
      price: optionalNumber,
      earlyBirdPrice: optionalNumber,
      startDate: z.string().refine(isValidIsoDate, 'Choose a start date'),
      endDate: z.string().refine((v) => v === '' || isValidIsoDate(v), 'Enter a valid end date'),
    })
    .superRefine((v, ctx) => {
      if (v.format !== 'online' && !(CITIES as readonly string[]).includes(v.city)) {
        ctx.addIssue({ code: 'custom', path: ['city'], message: 'Choose a city for in-person and hybrid events' });
      }
      if (v.ticketType === 'paid') {
        if (v.price === undefined) {
          ctx.addIssue({ code: 'custom', path: ['price'], message: 'Enter a ticket price, or make the event free' });
        } else if (v.price < 1 || v.price > 5000) {
          ctx.addIssue({ code: 'custom', path: ['price'], message: 'Ticket price must be between $1 and $5,000' });
        }
        if (v.earlyBirdPrice !== undefined && v.price !== undefined && (v.earlyBirdPrice <= 0 || v.earlyBirdPrice >= v.price)) {
          ctx.addIssue({ code: 'custom', path: ['earlyBirdPrice'], message: 'Early-bird price must be more than $0 and less than the ticket price' });
        }
      }
      const pastStartAllowed = originalStartDate !== undefined && v.startDate === originalStartDate;
      if (v.startDate < today && !pastStartAllowed) {
        ctx.addIssue({ code: 'custom', path: ['startDate'], message: "Start date can't be in the past" });
      }
      if (v.endDate && v.endDate < v.startDate) {
        ctx.addIssue({ code: 'custom', path: ['endDate'], message: "End date can't be before the start date" });
      }
    });
}

export type EventFormValues = z.input<ReturnType<typeof buildEventSchema>>;
export type EventFormOutput = z.output<ReturnType<typeof buildEventSchema>>;

export function defaultFormValues(today: string): EventFormValues {
  return {
    name: '',
    category: undefined as unknown as Category,
    topics: [],
    format: 'in_person',
    city: '',
    capacity: 100,
    ticketType: 'paid',
    price: 25,
    earlyBirdPrice: undefined,
    startDate: addDays(today, 14),
    endDate: '',
  };
}

export function eventToFormValues(e: PlannedEvent): EventFormValues {
  return {
    name: e.name,
    category: e.category,
    topics: [...e.topics],
    format: e.format,
    city: e.city ?? '',
    capacity: e.capacity,
    ticketType: e.ticketType,
    price: e.ticketType === 'paid' ? e.priceCents / 100 : undefined,
    earlyBirdPrice: e.earlyBirdCents === null ? undefined : e.earlyBirdCents / 100,
    startDate: e.startDate,
    endDate: e.endDate ?? '',
  };
}

const toCents = (dollars: number) => Math.round(dollars * 100);

export function toEventInput(v: EventFormOutput): EventInput {
  const paid = v.ticketType === 'paid';
  return {
    name: v.name,
    category: v.category,
    topics: v.topics,
    format: v.format,
    city: v.format === 'online' ? null : v.city,
    capacity: v.capacity,
    ticketType: v.ticketType,
    priceCents: paid && v.price !== undefined ? toCents(v.price) : 0,
    earlyBirdCents: paid && v.earlyBirdPrice !== undefined ? toCents(v.earlyBirdPrice) : null,
    startDate: v.startDate,
    endDate: v.endDate || null,
  };
}

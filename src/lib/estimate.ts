import type { TicketType } from '../types';

export interface EstimateInput {
  capacity: number;
  ticketType: TicketType;
  price: number; // dollars
  earlyBirdPrice?: number; // dollars
}

export interface Estimate {
  registrationsLow: number;
  registrationsHigh: number;
  attendanceLow: number;
  attendanceHigh: number;
  revenueLowCents: number;
  revenueHighCents: number;
}

/**
 * A simple planning model for the builder's side panel. The rates below are assumptions for the demo,
 * not real benchmarks: paid events fill 55 to 85% of seats, free events 70 to 100%,
 * free events see more no-shows, and 30% of paid tickets sell at the early-bird price when there is one.
 */
const FILL = { paid: [0.55, 0.85], free: [0.7, 1] } as const;
const SHOW_UP = { paid: [0.85, 0.95], free: [0.45, 0.65] } as const;
export const EARLY_BIRD_SHARE = 0.3;

const finite = (n: number | undefined) => (n !== undefined && Number.isFinite(n) && n > 0 ? n : 0);

export function estimateEvent(input: EstimateInput): Estimate {
  const capacity = Math.floor(finite(input.capacity));
  const [fillLo, fillHi] = FILL[input.ticketType];
  const [showLo, showHi] = SHOW_UP[input.ticketType];
  const registrationsLow = Math.round(capacity * fillLo);
  const registrationsHigh = Math.round(capacity * fillHi);

  let averagePrice = 0;
  if (input.ticketType === 'paid') {
    const price = finite(input.price);
    const early = finite(input.earlyBirdPrice);
    averagePrice = early > 0 && early < price ? EARLY_BIRD_SHARE * early + (1 - EARLY_BIRD_SHARE) * price : price;
  }
  return {
    registrationsLow,
    registrationsHigh,
    attendanceLow: Math.round(registrationsLow * showLo),
    attendanceHigh: Math.round(registrationsHigh * showHi),
    revenueLowCents: Math.round(registrationsLow * averagePrice * 100),
    revenueHighCents: Math.round(registrationsHigh * averagePrice * 100),
  };
}

const currency = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' });
const currencyCompact = new Intl.NumberFormat('en-US', {
  style: 'currency',
  currency: 'USD',
  notation: 'compact',
  maximumFractionDigits: 1,
});
const integer = new Intl.NumberFormat('en-US');
const compact = new Intl.NumberFormat('en-US', { notation: 'compact', maximumFractionDigits: 1 });
const percent = new Intl.NumberFormat('en-US', { style: 'percent', minimumFractionDigits: 2, maximumFractionDigits: 2 });
const signedPercent = new Intl.NumberFormat('en-US', {
  style: 'percent',
  maximumFractionDigits: 1,
  signDisplay: 'exceptZero',
});
const dateFmt = new Intl.DateTimeFormat('en-US', { month: 'short', day: 'numeric', timeZone: 'UTC' });
const longDateFmt = new Intl.DateTimeFormat('en-US', { month: 'short', day: 'numeric', year: 'numeric', timeZone: 'UTC' });

const DASH = '–';

export const formatCurrency = (cents: number | null, opts: { compact?: boolean } = {}) =>
  cents === null ? DASH : (opts.compact ? currencyCompact : currency).format(cents / 100);
export const formatNumber = (n: number | null, opts: { compact?: boolean } = {}) =>
  n === null ? DASH : (opts.compact ? compact : integer).format(n);
export const formatPercent = (ratio: number | null) => (ratio === null ? DASH : percent.format(ratio));
export const formatChange = (ratio: number | null) => (ratio === null ? DASH : signedPercent.format(ratio));
export const formatShortDate = (iso: string) => dateFmt.format(new Date(`${iso}T00:00:00Z`));
export const formatDate = (iso: string | null) => (iso ? longDateFmt.format(new Date(`${iso}T00:00:00Z`)) : DASH);

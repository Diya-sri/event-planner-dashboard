import { conversionRate, fillRate } from '../../lib/metrics';
import type { Category, EventRow, EventStatus } from '../../types';
import { CATEGORY_LABELS, STATUS_LABELS } from '../../types';

export type SortKey = 'name' | 'status' | 'date' | 'price' | 'registrations' | 'revenue' | 'fill' | 'conversion';
export type SortDir = 'asc' | 'desc';

export interface TableQuery {
  q: string;
  status: EventStatus | 'all';
  category: Category | 'all';
  sort: SortKey;
  dir: SortDir;
  page: number;
}

export const PAGE_SIZE = 10;
export const DEFAULT_QUERY: TableQuery = { q: '', status: 'all', category: 'all', sort: 'date', dir: 'asc', page: 1 };

const SORT_KEYS: SortKey[] = ['name', 'status', 'date', 'price', 'registrations', 'revenue', 'fill', 'conversion'];

const sortValue: Record<SortKey, (r: EventRow) => string | number | null> = {
  name: (r) => r.name.toLowerCase(),
  status: (r) => STATUS_LABELS[r.status],
  date: (r) => r.startDate,
  price: (r) => r.priceCents,
  registrations: (r) => r.last30.registrations,
  revenue: (r) => r.last30.revenueCents,
  fill: (r) => (r.status === 'draft' ? null : fillRate(r.seatsTaken, r.capacity)),
  conversion: (r) => conversionRate(r.last30),
};

/**
 * Reads the table state from the URL. Anything missing or invalid falls back to a default,
 * so a hand-edited or old link never breaks the page.
 */
export function parseQuery(params: URLSearchParams): TableQuery {
  const status = params.get('status');
  const category = params.get('category');
  const sort = params.get('sort');
  const dir = params.get('dir');
  const page = Number(params.get('page'));
  return {
    q: params.get('q') ?? '',
    status: status && status in STATUS_LABELS ? (status as EventStatus) : 'all',
    category: category && category in CATEGORY_LABELS ? (category as Category) : 'all',
    sort: SORT_KEYS.includes(sort as SortKey) ? (sort as SortKey) : DEFAULT_QUERY.sort,
    dir: dir === 'asc' || dir === 'desc' ? dir : DEFAULT_QUERY.dir,
    page: Number.isInteger(page) && page > 0 ? page : 1,
  };
}

/** Writes the table state to the URL, leaving out defaults to keep links short. */
export function toSearchParams(query: TableQuery): URLSearchParams {
  const params = new URLSearchParams();
  (Object.keys(DEFAULT_QUERY) as (keyof TableQuery)[]).forEach((key) => {
    if (query[key] !== DEFAULT_QUERY[key]) params.set(key, String(query[key]));
  });
  return params;
}

export function applyQuery(rows: readonly EventRow[], query: TableQuery, pageSize = PAGE_SIZE) {
  const needle = query.q.trim().toLowerCase();
  const filtered = rows.filter(
    (r) =>
      (!needle ||
        r.name.toLowerCase().includes(needle) ||
        r.id.includes(needle) ||
        (r.city ?? 'online').toLowerCase().includes(needle)) &&
      (query.status === 'all' || r.status === query.status) &&
      (query.category === 'all' || r.category === query.category),
  );

  const getValue = sortValue[query.sort];
  const direction = query.dir === 'asc' ? 1 : -1;
  const sorted = [...filtered].sort((a, b) => {
    const va = getValue(a);
    const vb = getValue(b);
    // Rows with no value (for example a draft with no page views) always go last, whichever way you sort.
    if (va === null && vb === null) return a.name.localeCompare(b.name);
    if (va === null) return 1;
    if (vb === null) return -1;
    const cmp = typeof va === 'string' ? va.localeCompare(vb as string) : va - (vb as number);
    return cmp !== 0 ? cmp * direction : a.name.localeCompare(b.name);
  });

  const pageCount = Math.max(1, Math.ceil(sorted.length / pageSize));
  const page = Math.min(query.page, pageCount);
  return {
    total: sorted.length,
    page,
    pageCount,
    pageRows: sorted.slice((page - 1) * pageSize, page * pageSize),
  };
}

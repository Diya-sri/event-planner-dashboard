import { screen, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { createMockApi } from '../../api/mockApi';
import { formatCurrency, formatNumber } from '../../lib/format';
import { TEST_TODAY, renderApp } from '../../test/renderApp';

const kpi = (label: string) => screen.getByText(label, { selector: 'dt' }).parentElement!;

describe('Overview dashboard', () => {
  it('shows totals that match the API for the last 30 days', async () => {
    const api = createMockApi({ today: TEST_TODAY, latencyMs: 0, storage: null });
    const expected = await api.getOverview(30);
    renderApp('/', api);
    await screen.findByText('Registrations', { selector: 'dt' });
    expect(within(kpi('Registrations')).getByText(formatNumber(expected.totals.registrations))).toBeInTheDocument();
    expect(within(kpi('Ticket revenue')).getByText(formatCurrency(expected.totals.revenueCents, { compact: true }))).toBeInTheDocument();
    expect(within(kpi('Registrations')).getByText(/vs previous period/)).toBeInTheDocument();
  });

  it('switches the date range and saves it in the URL', async () => {
    const api = createMockApi({ today: TEST_TODAY, latencyMs: 0, storage: null });
    const week = await api.getOverview(7);
    const { user } = renderApp('/', api);
    await screen.findByText('Registrations', { selector: 'dt' });
    await user.click(screen.getByRole('button', { name: '7 days' }));
    expect(screen.getByRole('button', { name: '7 days' })).toHaveAttribute('aria-pressed', 'true');
    expect(await within(kpi('Ticket revenue')).findByText(formatCurrency(week.totals.revenueCents, { compact: true }))).toBeInTheDocument();
    expect(screen.getByTestId('location')).toHaveTextContent('/?range=7');
  });

  it('offers each chart as a data table', async () => {
    const { user } = renderApp('/?range=7');
    const chart = await screen.findByRole('region', { name: 'Daily registrations and page views' });
    await user.click(within(chart).getByText('Show data as a table'));
    const table = within(chart).getByRole('table');
    expect(within(table).getAllByRole('row')).toHaveLength(8); // header plus 7 days
  });
});

import { screen, waitFor, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { renderApp } from '../../test/renderApp';

const location = () => screen.getByTestId('location').textContent;
const bodyRows = () => within(screen.getAllByRole('rowgroup')[1]!).getAllByRole('row');

describe('Events page', () => {
  it('loads events into a paginated table sorted by date', async () => {
    renderApp('/events');
    expect(await screen.findByRole('table')).toBeInTheDocument();
    expect(bodyRows()).toHaveLength(10);
    expect(screen.getByText(/Page 1 of 3/)).toBeInTheDocument();
    expect(screen.getByRole('columnheader', { name: /^Date/ })).toHaveAttribute('aria-sort', 'ascending');
  });

  it('filters by search text and keeps the filter in the URL', async () => {
    const { user } = renderApp('/events');
    await screen.findByRole('table');
    await user.type(screen.getByRole('searchbox', { name: 'Search' }), 'jazz');
    expect(bodyRows()).toHaveLength(1);
    expect(screen.getByRole('link', { name: 'Open Mic and Jazz Night' })).toBeInTheDocument();
    expect(location()).toBe('/events?q=jazz');

    await user.clear(screen.getByRole('searchbox', { name: 'Search' }));
    await user.type(screen.getByRole('searchbox', { name: 'Search' }), 'zzz');
    expect(screen.getByText('No events match your filters.')).toBeInTheDocument();
  });

  it('restores filters from a shared link', async () => {
    renderApp('/events?status=draft');
    await screen.findByRole('table');
    expect(screen.getByRole('combobox', { name: 'Status' })).toHaveValue('draft');
    expect(bodyRows()).toHaveLength(4);
    expect(screen.getAllByText('Not published')).toHaveLength(4);
  });

  it('sorts when a column header is clicked', async () => {
    const { user } = renderApp('/events');
    await screen.findByRole('table');
    await user.click(screen.getByRole('button', { name: /^Event/ }));
    const header = screen.getByRole('columnheader', { name: /^Event/ });
    expect(header).toHaveAttribute('aria-sort', 'ascending');
    expect(within(bodyRows()[0]!).getByRole('link')).toHaveTextContent('Accessibility Testing Lab');
    expect(location()).toBe('/events?sort=name');

    await user.click(screen.getByRole('button', { name: /^Event/ }));
    expect(header).toHaveAttribute('aria-sort', 'descending');
    expect(within(bodyRows()[0]!).getByRole('link')).toHaveTextContent('Women in Tech Breakfast');
    expect(location()).toBe('/events?sort=name&dir=desc');
  });

  it('closes registration right away and confirms it', async () => {
    const { user, api } = renderApp('/events');
    await screen.findByRole('table');
    const toggle = screen.getAllByRole('switch', { checked: true })[0]!;
    const name = toggle.getAttribute('aria-label')!.replace('Registration for ', '');
    await user.click(toggle);
    await waitFor(() => expect(toggle).toHaveAttribute('aria-checked', 'false'));
    expect(await screen.findByText(`Closed registration for ${name}`)).toBeInTheDocument();
    expect((await api.listEvents()).find((e) => e.name === name)?.status).toBe('closed');
  });

  it('rolls the switch back when the API call fails', async () => {
    const { user, api } = renderApp('/events?status=open');
    await screen.findByRole('table');
    const name = screen.getAllByRole('switch')[0]!.getAttribute('aria-label')!;
    api.failNextRequest('The server is unavailable. Please try again.');
    await user.click(screen.getByRole('switch', { name }));
    expect(await screen.findByText(/Couldn't update: The server is unavailable/)).toBeInTheDocument();
    await waitFor(() => expect(screen.getByRole('switch', { name })).toHaveAttribute('aria-checked', 'true'));
  });

  it('closes registration for several selected events at once', async () => {
    const { user, api } = renderApp('/events?status=open');
    await screen.findByRole('table');
    await user.click(screen.getByRole('checkbox', { name: 'Select all events on this page' }));
    const bar = screen.getByRole('region', { name: 'Bulk actions' });
    expect(within(bar).getByText('10 selected')).toBeInTheDocument();
    await user.click(within(bar).getByRole('button', { name: 'Close registration' }));
    expect(await screen.findByText('Closed registration for 10 events')).toBeInTheDocument();
    expect((await api.listEvents()).filter((e) => e.status === 'open')).toHaveLength(0);
  });

  it('shows an error with a retry button when loading fails', async () => {
    const { createMockApi } = await import('../../api/mockApi');
    const api = createMockApi({ today: '2026-12-01', latencyMs: 0, storage: null });
    api.failNextRequest('Network error');
    const { user } = renderApp('/events', api);
    expect(await screen.findByRole('alert')).toHaveTextContent('Network error');
    await user.click(screen.getByRole('button', { name: 'Try again' }));
    expect(await screen.findByRole('table')).toBeInTheDocument();
  });
});

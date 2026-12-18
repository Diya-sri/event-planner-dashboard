import { screen } from '@testing-library/react';
import axe from 'axe-core';
import { describe, expect, it } from 'vitest';
import { renderApp } from './test/renderApp';

/** Runs axe-core on the rendered page. Color contrast needs a real browser, so it is checked there instead. */
async function violations(container: HTMLElement) {
  const results = await axe.run(container, { rules: { 'color-contrast': { enabled: false } } });
  return results.violations.map((v) => `${v.id}: ${v.help} (${v.nodes.length})`);
}

describe('accessibility (axe-core)', () => {
  it.each([
    ['overview', '/', () => screen.findByText('Registrations', { selector: 'dt' })],
    ['event list', '/events', () => screen.findByRole('table')],
    ['event detail', '/events/evt_004', () => screen.findByRole('heading', { name: 'Details' })],
    ['event builder', '/events/new', () => screen.findByLabelText('Event name')],
  ])('%s page has no violations', async (_name, route, ready) => {
    const { container } = renderApp(route);
    await ready();
    expect(await violations(container)).toEqual([]);
  });

  it.each([
    ['overview', '/', () => screen.findByText('Registrations', { selector: 'dt' })],
    ['event list', '/events', () => screen.findByRole('table')],
  ])('%s page has no violations in the dark theme', async (_name, route, ready) => {
    window.localStorage.setItem('event-planner:theme', 'dark');
    const { container } = renderApp(route);
    await ready();
    expect(document.documentElement).toHaveAttribute('data-theme', 'dark');
    expect(await violations(container)).toEqual([]);
  });

  it('builder errors are still accessible', async () => {
    const { container, user } = renderApp('/events/new');
    await screen.findByLabelText('Event name');
    await user.click(screen.getByRole('button', { name: 'Next' }));
    await screen.findByText('Choose a category');
    expect(await violations(container)).toEqual([]);
  });
});

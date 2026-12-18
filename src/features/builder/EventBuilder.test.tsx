import { screen, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { renderApp } from '../../test/renderApp';

const next = () => screen.getByRole('button', { name: 'Next' });

describe('Event builder', () => {
  it('blocks the first step until the name, category and topics are valid', async () => {
    const { user } = renderApp('/events/new');
    await screen.findByRole('heading', { name: /Step 1 of 4: Basics/ });
    await user.click(next());
    expect(await screen.findByText('Name must be at least 3 characters')).toBeInTheDocument();
    expect(screen.getByText('Choose a category')).toBeInTheDocument();
    expect(screen.getByText('Pick at least one topic')).toBeInTheDocument();
    expect(screen.getByLabelText('Event name')).toHaveAttribute('aria-invalid', 'true');
    expect(screen.getByLabelText('Event name')).toHaveFocus();
  });

  it('walks through every step and publishes an event', async () => {
    const { user, api } = renderApp('/events/new');
    await user.type(await screen.findByLabelText('Event name'), 'Winter Design Meetup');
    await user.click(screen.getByRole('radio', { name: /Meetup/ }));
    await user.click(screen.getByRole('checkbox', { name: 'Design' }));
    await user.click(screen.getByRole('checkbox', { name: 'Community' }));
    await user.click(next());

    const step2 = await screen.findByRole('heading', { name: /Step 2 of 4: Location and capacity/ });
    expect(step2).toHaveFocus();
    await user.click(next());
    expect(await screen.findByText('Choose a city for in-person and hybrid events')).toBeInTheDocument();
    await user.selectOptions(screen.getByLabelText('City'), 'Chicago');
    const capacity = screen.getByLabelText('Capacity');
    await user.clear(capacity);
    await user.type(capacity, '80');
    expect(screen.getByRole('complementary', { name: 'Planning estimate' })).toBeInTheDocument();
    await user.click(next());

    await screen.findByRole('heading', { name: /Step 3 of 4/ });
    const price = screen.getByLabelText('Ticket price (USD)');
    await user.clear(price);
    await user.type(price, '15');
    await user.type(screen.getByLabelText(/Early-bird price/), '10');
    await user.click(next());

    const review = await screen.findByRole('heading', { name: /Step 4 of 4: Review/ });
    const summary = review.parentElement!;
    expect(within(summary).getByText('Winter Design Meetup')).toBeInTheDocument();
    expect(within(summary).getByText('Design, Community')).toBeInTheDocument();
    expect(within(summary).getByText('In person, Chicago')).toBeInTheDocument();
    expect(within(summary).getByText('$15.00, early bird $10.00')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Publish event' }));
    expect(await screen.findByRole('heading', { level: 1, name: 'Winter Design Meetup' })).toBeInTheDocument();
    expect(screen.getByText('Published Winter Design Meetup')).toBeInTheDocument();

    const saved = (await api.listEvents()).find((e) => e.name === 'Winter Design Meetup');
    expect(saved).toMatchObject({ status: 'open', category: 'meetup', city: 'Chicago', capacity: 80, priceCents: 1500, earlyBirdCents: 1000 });
    expect(saved?.topics).toEqual(['design', 'community']);
  });

  it('skips the city for online events and the prices for free ones', async () => {
    const { user, api } = renderApp('/events/new');
    await user.type(await screen.findByLabelText('Event name'), 'Online Study Hall');
    await user.click(screen.getByRole('radio', { name: /Workshop/ }));
    await user.click(screen.getByRole('checkbox', { name: 'Education' }));
    await user.click(next());

    await user.click(await screen.findByRole('radio', { name: 'Online' }));
    expect(screen.queryByLabelText('City')).not.toBeInTheDocument();
    await user.click(next());

    await screen.findByRole('heading', { name: /Step 3 of 4/ });
    await user.click(screen.getByRole('radio', { name: /Free, registration only/ }));
    expect(screen.queryByLabelText('Ticket price (USD)')).not.toBeInTheDocument();
    await user.click(next());
    expect(await screen.findByText('Free')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Save as draft' }));
    expect(await screen.findByText('Saved Online Study Hall as a draft')).toBeInTheDocument();
    const saved = (await api.listEvents()).find((e) => e.name === 'Online Study Hall');
    expect(saved).toMatchObject({ status: 'draft', format: 'online', city: null, ticketType: 'free', priceCents: 0 });
  });

  it('checks the early-bird price and the end date', async () => {
    const { user } = renderApp('/events/new');
    await user.type(await screen.findByLabelText('Event name'), 'Price Check');
    await user.click(screen.getByRole('radio', { name: /Social/ }));
    await user.click(screen.getByRole('checkbox', { name: 'Food and drink' }));
    await user.click(next());
    await user.selectOptions(await screen.findByLabelText('City'), 'Austin');
    await user.click(next());

    await screen.findByRole('heading', { name: /Step 3 of 4/ });
    await user.type(screen.getByLabelText(/Early-bird price/), '30');
    await user.type(screen.getByLabelText(/End date/), '2026-12-02');
    await user.click(next());
    expect(await screen.findByText('Early-bird price must be more than $0 and less than the ticket price')).toBeInTheDocument();
    expect(screen.getByText("End date can't be before the start date")).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: /Step 3 of 4/ })).toBeInTheDocument();
  });

  it('sends you back to the name when it is already taken', async () => {
    const { user } = renderApp('/events/new');
    await user.type(await screen.findByLabelText('Event name'), 'Hackathon Weekend');
    await user.click(screen.getByRole('radio', { name: /Conference/ }));
    await user.click(screen.getByRole('checkbox', { name: 'Tech' }));
    await user.click(next());
    await user.selectOptions(await screen.findByLabelText('City'), 'Seattle');
    await user.click(next());
    await screen.findByRole('heading', { name: /Step 3 of 4/ });
    await user.click(next());
    await user.click(await screen.findByRole('button', { name: 'Save as draft' }));
    expect(await screen.findByText('An event with this name already exists')).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: /Step 1 of 4/ })).toBeInTheDocument();
  });

  it('edits an existing event with its saved values filled in', async () => {
    const { user, api } = renderApp('/events/evt_004/edit');
    const original = await api.getEvent('evt_004');
    const name = await screen.findByLabelText('Event name');
    expect(name).toHaveValue(original.name);
    await user.clear(name);
    await user.type(name, 'Renamed Pitch Night');
    for (let i = 0; i < 3; i++) await user.click(await screen.findByRole('button', { name: 'Next' }));
    await user.click(await screen.findByRole('button', { name: 'Save changes' }));
    expect(await screen.findByRole('heading', { level: 1, name: 'Renamed Pitch Night' })).toBeInTheDocument();
    expect((await api.getEvent('evt_004')).name).toBe('Renamed Pitch Night');
  });

  it("doesn't let you edit an event that has already happened", async () => {
    renderApp('/events/evt_006/edit');
    expect(await screen.findByRole('alert')).toHaveTextContent('has already happened');
  });
});

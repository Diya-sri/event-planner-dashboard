import { zodResolver } from '@hookform/resolvers/zod';
import { useEffect, useMemo, useRef, useState } from 'react';
import { useForm, type FieldErrors, type FieldPath } from 'react-hook-form';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { useToday } from '../../api/ApiContext';
import { ApiError } from '../../api/mockApi';
import { useCreateEvent, useEvent, useUpdateEvent } from '../../api/queries';
import { ErrorState, LoadingState, errorMessage } from '../../components/States';
import { useToast } from '../../components/Toast';
import { formatCurrency, formatDate, formatNumber } from '../../lib/format';
import { CATEGORY_LABELS, CITIES, FORMAT_LABELS, TOPIC_LABELS, type PlannedEvent } from '../../types';
import { EventEstimate } from './EventEstimate';
import {
  CATEGORY_VALUES, FORMAT_VALUES, TOPIC_VALUES, buildEventSchema, defaultFormValues, eventToFormValues, toEventInput,
  type EventFormOutput, type EventFormValues,
} from './schema';

type FieldName = keyof EventFormValues & FieldPath<EventFormValues>;

const STEPS: { title: string; fields: FieldName[] }[] = [
  { title: 'Basics', fields: ['name', 'category', 'topics'] },
  { title: 'Location and capacity', fields: ['format', 'city', 'capacity'] },
  { title: 'Tickets and schedule', fields: ['ticketType', 'price', 'earlyBirdPrice', 'startDate', 'endDate'] },
  { title: 'Review', fields: [] },
];

const CATEGORY_HINTS: Record<(typeof CATEGORY_VALUES)[number], string> = {
  conference: 'A larger event with talks, often over several days.',
  workshop: 'A hands-on session for a small group.',
  meetup: 'A casual get-together for a community.',
  social: 'A party, tasting, show or outing.',
};

const dollars = (n: unknown) => formatCurrency(Math.round(Number(n) * 100));

export function NewEventPage() {
  return <EventBuilder />;
}

export function EditEventPage() {
  const { id = '' } = useParams();
  const { data, isPending, isError, error, refetch } = useEvent(id);
  if (isPending) return <LoadingState label="Loading event" />;
  if (isError) return <ErrorState message={errorMessage(error)} onRetry={() => void refetch()} />;
  if (data.status === 'past') return <ErrorState message={`"${data.name}" has already happened, so it can't be edited.`} />;
  return <EventBuilder event={data} />;
}

function EventBuilder({ event }: { event?: PlannedEvent }) {
  const today = useToday();
  const navigate = useNavigate();
  const toast = useToast();
  const isEdit = event !== undefined;
  const create = useCreateEvent();
  const update = useUpdateEvent(event?.id ?? '');
  const [step, setStep] = useState(0);
  const publishRef = useRef(false);
  const headingRef = useRef<HTMLHeadingElement>(null);
  const firstRender = useRef(true);

  const schema = useMemo(() => buildEventSchema({ today, originalStartDate: event?.startDate }), [today, event?.startDate]);
  const {
    register, handleSubmit, trigger, setError, getValues, control, watch,
    formState: { errors, isSubmitting },
  } = useForm<EventFormValues, unknown, EventFormOutput>({
    resolver: zodResolver(schema),
    defaultValues: event ? eventToFormValues(event) : defaultFormValues(today),
    mode: 'onTouched',
  });

  // Move focus to the new step's heading so keyboard and screen reader users know where they are.
  useEffect(() => {
    if (firstRender.current) {
      firstRender.current = false;
      return;
    }
    headingRef.current?.focus();
  }, [step]);

  const isLast = step === STEPS.length - 1;
  const format = watch('format');
  const ticketType = watch('ticketType');

  const goNext = async () => {
    const valid = await trigger(STEPS[step]!.fields, { shouldFocus: true });
    if (valid) setStep((s) => Math.min(s + 1, STEPS.length - 1));
  };

  const onValid = async (values: EventFormOutput) => {
    const input = toEventInput(values);
    try {
      const saved = isEdit ? await update.mutateAsync(input) : await create.mutateAsync({ input, publish: publishRef.current });
      toast.show(isEdit ? `Saved changes to ${saved.name}` : publishRef.current ? `Published ${saved.name}` : `Saved ${saved.name} as a draft`);
      navigate(`/events/${saved.id}`);
    } catch (err) {
      if (err instanceof ApiError && err.field === 'name') {
        setError('name', { message: err.message }, { shouldFocus: false });
        setStep(0);
      } else {
        toast.show(`Couldn't save: ${errorMessage(err)}`, 'error');
      }
    }
  };

  // If the final check finds a problem, jump back to the first step that has one.
  const onInvalid = (errs: FieldErrors<EventFormValues>) => {
    const first = STEPS.findIndex((s) => s.fields.some((f) => f in errs));
    if (first >= 0) setStep(first);
  };

  const describe = (name: FieldName, hint?: boolean) => {
    const ids = [hint ? `${name}-hint` : null, errors[name] ? `${name}-error` : null].filter(Boolean).join(' ');
    return { 'aria-invalid': errors[name] ? true : undefined, 'aria-describedby': ids || undefined } as const;
  };
  const errorText = (name: FieldName) =>
    errors[name] ? (
      <p id={`${name}-error`} className="field__error" role="alert">
        {errors[name]?.message}
      </p>
    ) : null;

  const values = getValues();

  return (
    <>
      <div className="page-header">
        <div>
          <p className="breadcrumb">
            <Link to="/events">Events</Link> /
          </p>
          <h1>{isEdit ? `Edit ${event.name}` : 'New event'}</h1>
        </div>
      </div>

      <ol className="stepper" aria-label="Progress">
        {STEPS.map((s, i) => (
          <li key={s.title} className={i === step ? 'is-current' : i < step ? 'is-done' : undefined} aria-current={i === step ? 'step' : undefined}>
            <span className="stepper__num" aria-hidden="true">{i < step ? '✓' : i + 1}</span>
            <span>{s.title}</span>
            {i < step && <span className="visually-hidden"> (completed)</span>}
          </li>
        ))}
      </ol>

      <div className="builder">
        <form
          className="card builder__form"
          noValidate
          onSubmit={(e) => {
            e.preventDefault();
            if (!isLast) void goNext();
            else void handleSubmit(onValid, onInvalid)(e);
          }}
        >
          <h2 ref={headingRef} tabIndex={-1} className="builder__heading">
            Step {step + 1} of {STEPS.length}: {STEPS[step]!.title}
          </h2>

          {step === 0 && (
            <>
              <div className="field">
                <label htmlFor="name">Event name</label>
                <input id="name" type="text" autoComplete="off" {...register('name')} {...describe('name', true)} />
                <p id="name-hint" className="field__hint">This is what guests see on the event page.</p>
                {errorText('name')}
              </div>
              <fieldset className="field" aria-describedby={errors.category ? 'category-error' : undefined}>
                <legend>Category</legend>
                <div className="choice-grid">
                  {CATEGORY_VALUES.map((c) => (
                    <label key={c} className="choice">
                      <input type="radio" value={c} {...register('category')} />
                      <span>
                        <strong>{CATEGORY_LABELS[c]}</strong>
                        <span className="muted small">{CATEGORY_HINTS[c]}</span>
                      </span>
                    </label>
                  ))}
                </div>
                {errorText('category')}
              </fieldset>
              <fieldset className="field" aria-describedby={['topics-hint', errors.topics ? 'topics-error' : ''].join(' ').trim()}>
                <legend>Topics</legend>
                <p id="topics-hint" className="field__hint">Pick up to 3. They help people find your event.</p>
                <div className="check-grid">
                  {TOPIC_VALUES.map((t) => (
                    <label key={t} className="check">
                      <input type="checkbox" value={t} {...register('topics')} />
                      {TOPIC_LABELS[t]}
                    </label>
                  ))}
                </div>
                {errorText('topics')}
              </fieldset>
            </>
          )}

          {step === 1 && (
            <>
              <fieldset className="field">
                <legend>Format</legend>
                <div className="inline-choices">
                  {FORMAT_VALUES.map((f) => (
                    <label key={f} className="check">
                      <input type="radio" value={f} {...register('format')} />
                      {FORMAT_LABELS[f]}
                    </label>
                  ))}
                </div>
              </fieldset>
              {format !== 'online' && (
                <div className="field">
                  <label htmlFor="city">City</label>
                  <select id="city" {...register('city')} {...describe('city')}>
                    <option value="">Choose a city</option>
                    {CITIES.map((c) => (
                      <option key={c} value={c}>{c}</option>
                    ))}
                  </select>
                  {errorText('city')}
                </div>
              )}
              <div className="field">
                <label htmlFor="capacity">Capacity</label>
                <input id="capacity" type="number" inputMode="numeric" min={1} {...register('capacity', { valueAsNumber: true })} {...describe('capacity', true)} />
                <p id="capacity-hint" className="field__hint">The most people who can register.</p>
                {errorText('capacity')}
              </div>
            </>
          )}

          {step === 2 && (
            <>
              <fieldset className="field">
                <legend>Tickets</legend>
                <label className="check">
                  <input type="radio" value="paid" {...register('ticketType')} />
                  Paid tickets
                </label>
                <label className="check">
                  <input type="radio" value="free" {...register('ticketType')} />
                  Free, registration only
                </label>
              </fieldset>
              {ticketType === 'paid' && (
                <div className="field-row">
                  <div className="field">
                    <label htmlFor="price">Ticket price (USD)</label>
                    <input id="price" type="number" inputMode="decimal" min={1} step="0.01" {...register('price', { valueAsNumber: true })} {...describe('price')} />
                    {errorText('price')}
                  </div>
                  <div className="field">
                    <label htmlFor="earlyBirdPrice">Early-bird price (optional)</label>
                    <input id="earlyBirdPrice" type="number" inputMode="decimal" min={0} step="0.01" {...register('earlyBirdPrice', { valueAsNumber: true })} {...describe('earlyBirdPrice', true)} />
                    <p id="earlyBirdPrice-hint" className="field__hint">A lower price for people who register early.</p>
                    {errorText('earlyBirdPrice')}
                  </div>
                </div>
              )}
              <div className="field-row">
                <div className="field">
                  <label htmlFor="startDate">Start date</label>
                  <input id="startDate" type="date" {...register('startDate')} {...describe('startDate')} />
                  {errorText('startDate')}
                </div>
                <div className="field">
                  <label htmlFor="endDate">End date (optional)</label>
                  <input id="endDate" type="date" {...register('endDate')} {...describe('endDate', true)} />
                  <p id="endDate-hint" className="field__hint">Only for events that run over several days.</p>
                  {errorText('endDate')}
                </div>
              </div>
            </>
          )}

          {step === 3 && (
            <dl className="summary">
              <div><dt>Name</dt><dd>{values.name}</dd></div>
              <div><dt>Category</dt><dd>{values.category ? CATEGORY_LABELS[values.category] : '–'}</dd></div>
              <div><dt>Topics</dt><dd>{values.topics.map((t) => TOPIC_LABELS[t]).join(', ')}</dd></div>
              <div><dt>Where</dt><dd>{values.format === 'online' ? 'Online' : `${FORMAT_LABELS[values.format]}, ${values.city}`}</dd></div>
              <div><dt>Capacity</dt><dd>{formatNumber(Number(values.capacity))} people</dd></div>
              <div>
                <dt>Tickets</dt>
                <dd>
                  {values.ticketType === 'free'
                    ? 'Free'
                    : `${dollars(values.price)}${values.earlyBirdPrice !== undefined && !Number.isNaN(Number(values.earlyBirdPrice)) ? `, early bird ${dollars(values.earlyBirdPrice)}` : ''}`}
                </dd>
              </div>
              <div><dt>When</dt><dd>{formatDate(values.startDate)}{values.endDate ? ` to ${formatDate(values.endDate)}` : ''}</dd></div>
            </dl>
          )}

          <div className="builder__actions">
            {step > 0 && (
              <button type="button" className="btn" onClick={() => setStep((s) => s - 1)}>
                Back
              </button>
            )}
            <span className="spacer" />
            {!isLast && (
              <button type="submit" className="btn btn--primary">
                Next
              </button>
            )}
            {isLast && isEdit && (
              <button type="submit" className="btn btn--primary" disabled={isSubmitting}>
                {isSubmitting ? 'Saving…' : 'Save changes'}
              </button>
            )}
            {isLast && !isEdit && (
              <>
                <button type="submit" className="btn" disabled={isSubmitting} onClick={() => (publishRef.current = false)}>
                  Save as draft
                </button>
                <button type="submit" className="btn btn--primary" disabled={isSubmitting} onClick={() => (publishRef.current = true)}>
                  {isSubmitting ? 'Publishing…' : 'Publish event'}
                </button>
              </>
            )}
          </div>
        </form>

        {step > 0 && <EventEstimate control={control} />}
      </div>
    </>
  );
}

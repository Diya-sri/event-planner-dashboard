import type { EventStatus } from '../types';

interface Props {
  name: string;
  status: EventStatus;
  onChange: (next: 'open' | 'closed') => void;
  disabled?: boolean;
}

/** An on/off switch for registration. Only upcoming, published events can be switched. */
export function RegistrationSwitch({ name, status, onChange, disabled }: Props) {
  const on = status === 'open';
  return (
    <button
      type="button"
      role="switch"
      aria-checked={on}
      aria-label={`Registration for ${name}`}
      className="switch"
      disabled={disabled}
      onClick={() => onChange(on ? 'closed' : 'open')}
    >
      <span className="switch__thumb" aria-hidden="true" />
    </button>
  );
}

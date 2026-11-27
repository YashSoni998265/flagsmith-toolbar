import { ArrowDownRight, ArrowUpRight, Lock } from 'lucide-react';
import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { initials } from '../account';

/**
 * Names the flag behind a part of the page. Hidden until Flagsmith Toolbar is open
 * (it marks <html data-flagsmith-toolbar="open">), so the app looks like a normal
 * product until you start inspecting it.
 */
export function FlagTag({ name }: { name: string }) {
  return (
    <span className="flag-tag" title={`Controlled by the Flagsmith flag "${name}"`}>
      <span aria-hidden="true">⚑</span> {name}
    </span>
  );
}

export function Badge({ tone = 'neutral', children }: { tone?: 'neutral' | 'brand' | 'good' | 'warn' | 'bad' | 'violet'; children: ReactNode }) {
  return <span className={`badge badge--${tone}`}>{children}</span>;
}

interface CardProps {
  title?: ReactNode;
  subtitle?: ReactNode;
  actions?: ReactNode;
  flags?: string[];
  className?: string;
  children: ReactNode;
  id?: string;
}

export function Card({ title, subtitle, actions, flags = [], className = '', children, id }: CardProps) {
  return (
    <section className={`card ${className}`} id={id}>
      {(title || actions) && (
        <header className="card-head">
          <div className="card-title-wrap">
            {title && <h2 className="card-title">{title}</h2>}
            {subtitle && <p className="card-subtitle">{subtitle}</p>}
          </div>
          <div className="card-actions">
            {flags.map((flag) => (
              <FlagTag key={flag} name={flag} />
            ))}
            {actions}
          </div>
        </header>
      )}
      {children}
    </section>
  );
}

/** What a plan doesn't include: a quiet panel with an upgrade link, instead of a missing feature. */
export function Locked({ plan, children }: { plan: 'Pro' | 'Enterprise'; children: ReactNode }) {
  return (
    <div className="locked">
      <span className="locked-icon">
        <Lock size={15} strokeWidth={2.2} />
      </span>
      <div className="locked-text">{children}</div>
      <Link className="button button--ghost button--small" to="/billing">
        {plan === 'Enterprise' ? 'Talk to sales' : 'Upgrade to Pro'}
      </Link>
    </div>
  );
}

// Dark enough for white initials to pass contrast checks.
const AVATAR_COLOURS = ['#0f766e', '#1d4ed8', '#7e22ce', '#b45309', '#b91c1c', '#047857', '#4338ca'];

export function Avatar({ name, size = 32 }: { name: string; size?: number }) {
  const colour = AVATAR_COLOURS[[...name].reduce((sum, char) => sum + char.charCodeAt(0), 0) % AVATAR_COLOURS.length];
  return (
    <span className="avatar" style={{ width: size, height: size, background: colour, fontSize: size * 0.38 }} aria-hidden="true">
      {initials(name)}
    </span>
  );
}

export function Delta({ change, goodWhen = 'up' }: { change: number; goodWhen?: 'up' | 'down' }) {
  const up = change >= 0;
  const good = up === (goodWhen === 'up');
  const Icon = up ? ArrowUpRight : ArrowDownRight;
  return (
    <span className={`delta ${good ? 'delta--good' : 'delta--bad'}`}>
      <Icon size={13} strokeWidth={2.4} />
      {Math.abs(change * 100).toFixed(1)}%
    </span>
  );
}

interface SegmentedOption<T> {
  value: T;
  label: ReactNode;
  disabled?: boolean;
  title?: string;
}

export function Segmented<T extends string | number>({
  options,
  value,
  onChange,
  label,
}: {
  options: SegmentedOption<T>[];
  value: T;
  onChange: (value: T) => void;
  label: string;
}) {
  return (
    <div className="segmented" role="radiogroup" aria-label={label}>
      {options.map((option) => (
        <button
          key={String(option.value)}
          type="button"
          role="radio"
          aria-checked={option.value === value}
          className={option.value === value ? 'is-active' : ''}
          disabled={option.disabled}
          title={option.title}
          onClick={() => onChange(option.value)}
        >
          {option.label}
        </button>
      ))}
    </div>
  );
}

export function PageHeader({ title, subtitle, children }: { title: string; subtitle?: ReactNode; children?: ReactNode }) {
  return (
    <div className="page-head">
      <div>
        <h1 className="page-title">{title}</h1>
        {subtitle && <p className="page-subtitle">{subtitle}</p>}
      </div>
      {children && <div className="page-actions">{children}</div>}
    </div>
  );
}

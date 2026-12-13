import { useEffect, useId, useState, type JSX, type ReactNode } from 'react';

export interface PillOption<T extends string | number> {
  value: T;
  label: ReactNode;
  /** Accessible name when the label is short, e.g. "XL". */
  name?: string;
  lang?: string;
}

/** A row of choices, one pressed. */
export function Pills<T extends string | number>({
  label,
  options,
  value,
  onChange,
}: {
  label: string;
  options: readonly PillOption<T>[];
  value: T;
  onChange: (value: T) => void;
}): JSX.Element {
  return (
    <div className="pills" role="group" aria-label={label}>
      {options.map((option) => (
        <button
          key={String(option.value)}
          type="button"
          className="pill"
          aria-pressed={option.value === value}
          aria-label={option.name}
          lang={option.lang}
          onClick={() => {
            onChange(option.value);
          }}
        >
          {option.label}
        </button>
      ))}
    </div>
  );
}

/** A labelled choice with its pills underneath. */
export function PillField<T extends string | number>(props: {
  label: string;
  detail?: string;
  options: readonly PillOption<T>[];
  value: T;
  onChange: (value: T) => void;
}): JSX.Element {
  return (
    <div className="field">
      <span className="field-label">{props.label}</span>
      {props.detail !== undefined && <span className="muted small">{props.detail}</span>}
      <Pills
        label={props.label}
        options={props.options}
        value={props.value}
        onChange={props.onChange}
      />
    </div>
  );
}

/** An on/off setting: a real checkbox drawn as a switch. */
export function Toggle({
  label,
  detail,
  checked,
  onChange,
}: {
  label: string;
  detail?: string;
  checked: boolean;
  onChange: (checked: boolean) => void;
}): JSX.Element {
  const detailId = useId();
  return (
    <label className="toggle-row">
      <span className="stack tight">
        <span className="field-label">{label}</span>
        {detail !== undefined && (
          <span className="muted small" id={detailId}>
            {detail}
          </span>
        )}
      </span>
      <input
        type="checkbox"
        role="switch"
        className="switch"
        checked={checked}
        aria-describedby={detail === undefined ? undefined : detailId}
        onChange={(event) => {
          onChange(event.target.checked);
        }}
      />
    </label>
  );
}

/** A page section: a display-font heading over a panel. */
export function Section({
  title,
  children,
  className = '',
}: {
  title: string;
  children: ReactNode;
  className?: string;
}): JSX.Element {
  const id = useId();
  return (
    <section className="stack" aria-labelledby={id}>
      <h2 className="section-title" id={id}>
        {title}
      </h2>
      <div className={`panel stack ${className}`.trim()}>{children}</div>
    </section>
  );
}

/** The heading of a page; also names the browser tab while the page is open. */
export function PageHeader({
  title,
  tabTitle,
  lead,
  children,
}: {
  title: ReactNode;
  /** Plain text for the browser tab, when the title is not a string. */
  tabTitle?: string;
  lead?: string;
  children?: ReactNode;
}): JSX.Element {
  const name = tabTitle ?? (typeof title === 'string' ? title : undefined);
  useEffect(() => {
    if (name === undefined) {
      return undefined;
    }
    const previous = document.title;
    document.title = `${name} · 学中文`;
    return () => {
      document.title = previous;
    };
  }, [name]);
  return (
    <header className="stack tight">
      <div className="page-header">
        <h1>{title}</h1>
        {children}
      </div>
      {lead !== undefined && <p className="lead">{lead}</p>}
    </header>
  );
}

/**
 * A folding group whose content is drawn only while it is open, so a long
 * page of folded levels stays light. It opens as `open` says until the
 * learner opens or shuts it, and then stays as they left it.
 */
export function Fold({
  open: suggested,
  summary,
  className,
  children,
}: {
  open: boolean;
  summary: ReactNode;
  className?: string;
  children: ReactNode;
}): JSX.Element {
  const [chosen, setChosen] = useState<boolean | null>(null);
  const open = chosen ?? suggested;
  return (
    <details
      className={className}
      open={open}
      onToggle={(event) => {
        const now = event.currentTarget.open;
        if (now !== open) {
          setChosen(now);
        }
      }}
    >
      <summary>{summary}</summary>
      {open && children}
    </details>
  );
}

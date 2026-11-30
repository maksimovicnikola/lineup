import Link from "next/link";
import { ChevronLeft, Info, type LucideIcon } from "lucide-react";
import type {
  InputHTMLAttributes,
  ReactNode,
  SelectHTMLAttributes,
  TextareaHTMLAttributes,
} from "react";

export type BadgeKind = "ok" | "wait" | "decide" | "late";

/** Reflektor StatusBadge: always text, never color alone. */
export function StatusBadge({ kind, children }: { kind: BadgeKind; children: ReactNode }) {
  return (
    <span className={`rf-badge rf-badge--${kind}`}>
      {kind === "ok" && <span className="rf-badge__dot" aria-hidden />}
      {children}
    </span>
  );
}

export function Logo({ href }: { href?: string }) {
  return href ? (
    <Link href={href} className="lu-logo">
      LINEUP
    </Link>
  ) : (
    <span className="lu-logo">LINEUP</span>
  );
}

export function PageHeader({
  eyebrow,
  title,
  actions,
}: {
  eyebrow?: ReactNode;
  title: ReactNode;
  actions?: ReactNode;
}) {
  return (
    <header className="lu-header">
      <div className="lu-header__text">
        {eyebrow && <p className="lu-eyebrow">{eyebrow}</p>}
        <h1 className="lu-title">{title}</h1>
      </div>
      {actions && <div className="lu-actions">{actions}</div>}
    </header>
  );
}

export function Kpi({
  value,
  label,
  strong,
}: {
  value: ReactNode;
  label: ReactNode;
  strong?: boolean;
}) {
  return (
    <div className={strong ? "lu-kpi lu-kpi--strong" : "lu-kpi"}>
      <span className="lu-kpi__value">{value}</span>
      <span className="lu-kpi__label">{label}</span>
    </div>
  );
}

/** Reflektor ListItem inside a Reflektor list card. */
export function List({ children, label }: { children: ReactNode; label?: string }) {
  return (
    <ul className="rf-list lu-list" aria-label={label}>
      {children}
    </ul>
  );
}

export function ListItem({
  title,
  meta,
  action,
}: {
  title: ReactNode;
  meta?: ReactNode;
  action?: ReactNode;
}) {
  return (
    <li className="rf-item">
      <div>
        <div className="rf-item__title">{title}</div>
        {meta && <div className="rf-item__meta">{meta}</div>}
      </div>
      {action && <div className="lu-row">{action}</div>}
    </li>
  );
}

type FieldProps = { label: string; help?: ReactNode; error?: string | null; id?: string };

/**
 * Reflektor field: visible label, the control, then help or the error below it. The control
 * gets the id, the error state and the description through `control`.
 */
function Field({
  label,
  help,
  error,
  id,
  children,
}: Omit<FieldProps, "id"> & {
  id: string;
  children: (control: {
    id: string;
    "aria-invalid"?: true;
    "aria-describedby"?: string;
  }) => ReactNode;
}) {
  const message = error || help;
  const helpId = `${id}-help`;
  return (
    <label className={error ? "rf-field rf-field--error" : "rf-field"} htmlFor={id}>
      {label}
      {children({
        id,
        "aria-invalid": error ? true : undefined,
        "aria-describedby": message ? helpId : undefined,
      })}
      {message && (
        <span id={helpId} className="rf-field__help">
          {message}
        </span>
      )}
    </label>
  );
}

/** Reflektor TextField: visible label, help below, error state. */
export function TextField({
  label,
  help,
  error,
  id,
  name,
  ...input
}: FieldProps & InputHTMLAttributes<HTMLInputElement>) {
  return (
    <Field label={label} help={help} error={error} id={id ?? `field-${name}`}>
      {(control) => <input {...control} name={name} {...input} />}
    </Field>
  );
}

export function SelectField({
  label,
  help,
  error,
  id,
  name,
  children,
  ...select
}: FieldProps & SelectHTMLAttributes<HTMLSelectElement>) {
  return (
    <Field label={label} help={help} error={error} id={id ?? `field-${name}`}>
      {(control) => (
        <select {...control} name={name} {...select}>
          {children}
        </select>
      )}
    </Field>
  );
}

export function TextAreaField({
  label,
  help,
  error,
  id,
  name,
  ...area
}: FieldProps & TextareaHTMLAttributes<HTMLTextAreaElement>) {
  return (
    <Field label={label} help={help} error={error} id={id ?? `field-${name}`}>
      {(control) => <textarea {...control} name={name} {...area} />}
    </Field>
  );
}

export function Note({ children, icon: Icon = Info }: { children: ReactNode; icon?: LucideIcon }) {
  return (
    <p className="lu-note">
      <Icon size={18} aria-hidden />
      <span>{children}</span>
    </p>
  );
}

export function Skeleton() {
  return (
    <div className="lu-skeleton" role="status">
      <span className="lu-sr-only">Učitavanje…</span>
    </div>
  );
}

export function BackLink({ href }: { href: string }) {
  return (
    <Link href={href} className="lu-back">
      <ChevronLeft size={18} aria-hidden />
      Nazad
    </Link>
  );
}

function initials(name: string): string {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]!.toUpperCase())
    .join("");
}

export function Avatar({ name, accent }: { name: string; accent?: boolean }) {
  return (
    <span className={accent ? "lu-avatar lu-avatar--accent" : "lu-avatar"} aria-hidden>
      {initials(name)}
    </span>
  );
}

export function FormError({ error }: { error?: string | null }) {
  return error ? (
    <p role="alert" className="lu-error">
      {error}
    </p>
  ) : null;
}

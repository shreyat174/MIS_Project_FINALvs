import { AlertCircle, Check, ChevronRight, Inbox, Search, X } from "lucide-react";
import { useEffect, useRef } from "react";
import { Link } from "react-router";
import { date } from "../lib/formatting";

export function Button({ children, variant = "primary", compact = false, className = "", ...props }) {
  return <button className={`button button--${variant} ${compact ? "button--compact" : ""} ${className}`} {...props}>{children}</button>;
}

export function IconButton({ label, children, ...props }) {
  return <button className="icon-button" aria-label={label} title={label} {...props}>{children}</button>;
}

export function Input({ label, error, help, id, ...props }) {
  return <div className="field">
    {label && <label htmlFor={id}>{label}</label>}
    <input id={id} aria-invalid={Boolean(error)} aria-describedby={error ? `${id}-error` : help ? `${id}-help` : undefined} {...props} />
    {help && !error && <span className="field__help" id={`${id}-help`}>{help}</span>}
    {error && <span className="field__error" id={`${id}-error`}><AlertCircle size={14} />{error}</span>}
  </div>;
}

export function Select({ label, id, children, ...props }) {
  return <div className="field"><label htmlFor={id}>{label}</label><select id={id} {...props}>{children}</select></div>;
}

export function Textarea({ label, id, error, ...props }) {
  return <div className="field"><label htmlFor={id}>{label}</label><textarea id={id} aria-invalid={Boolean(error)} {...props} />{error && <span className="field__error"><AlertCircle size={14} />{error}</span>}</div>;
}

export function SearchInput({ value, onChange, placeholder = "Search", label = "Search" }) {
  return <label className="search-input"><Search size={18} /><span className="sr-only">{label}</span><input type="search" value={value} onChange={onChange} placeholder={placeholder} /></label>;
}

export function PageHeader({ eyebrow, title, description, actions, children }) {
  return <header className="page-header"><div>{eyebrow && <p className="eyebrow">{eyebrow}</p>}<h1>{title}</h1>{description && <p>{description}</p>}</div>{actions && <div className="page-header__actions">{actions}</div>}{children}</header>;
}

export function Card({ title, description, action, children, className = "" }) {
  return <section className={`card ${className}`}>{(title || action) && <header className="card__header"><div>{title && <h2>{title}</h2>}{description && <p>{description}</p>}</div>{action}</header>}{children}</section>;
}

export function StatusBadge({ children, tone }) {
  const normalized = tone || String(children).toLowerCase().replaceAll(" ", "-");
  return <span className={`badge badge--${normalized}`}>{children}</span>;
}

export function MetricCard({ label, value, detail, icon: Icon }) {
  return <article className="metric-card"><div className="metric-card__top"><span>{label}</span>{Icon && <Icon size={19} />}</div><strong>{value}</strong>{detail && <small>{detail}</small>}</article>;
}

export function DataTable({ columns, rows, getKey = (row) => row.id, empty = "No records found." }) {
  if (!rows.length) return <EmptyState title={empty} />;
  return <div className="table-wrap"><table><thead><tr>{columns.map((column) => <th key={column.key} scope="col">{column.label}</th>)}</tr></thead><tbody>{rows.map((row, rowIndex) => <tr key={`${getKey(row)}-${rowIndex}`}>{columns.map((column) => <td key={column.key} data-label={column.label}>{column.render ? column.render(row) : row[column.key]}</td>)}</tr>)}</tbody></table></div>;
}

export function EmptyState({ title = "Nothing here yet", description = "Records will appear here when available.", action }) {
  return <div className="empty-state"><Inbox size={30} /><h2>{title}</h2><p>{description}</p>{action}</div>;
}

export function Modal({ title, description, onClose, children, footer }) {
  const dialogRef = useRef(null);
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;
  useEffect(() => {
    const previousFocus = document.activeElement;
    const dialog = dialogRef.current;
    dialog?.querySelector("button, input, select, textarea, a[href]")?.focus();
    function handleKeyDown(event) {
      if (event.key === "Escape") onCloseRef.current();
    }
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("keydown", handleKeyDown);
      previousFocus?.focus();
    };
  }, []);
  return <div className="modal-backdrop" role="presentation" onMouseDown={(event) => event.target === event.currentTarget && onClose()}>
    <section ref={dialogRef} className="modal" role="dialog" aria-modal="true" aria-labelledby="modal-title">
      <header><div><h2 id="modal-title">{title}</h2>{description && <p>{description}</p>}</div><IconButton label="Close dialog" onClick={onClose}><X size={20} /></IconButton></header>
      <div className="modal__body">{children}</div>{footer && <footer>{footer}</footer>}
    </section>
  </div>;
}

export function Tabs({ items, active, onChange }) {
  return <div className="tabs" role="tablist" aria-label="Sections">{items.map((item) => <button key={item} role="tab" aria-selected={active === item} onClick={() => onChange(item)}>{item}</button>)}</div>;
}

export function DateDisplay({ value }) {
  return <time className="numeric" dateTime={value}>{date(value)}</time>;
}

export function DetailLink({ to, children = "View details" }) {
  return <Link className="detail-link" to={to}>{children}<ChevronRight size={15} /></Link>;
}

export function Toast({ message }) {
  if (!message) return null;
  return <div className="toast" role="status"><Check size={18} />{message}</div>;
}

export function PrototypeBanner({ demoMode }) {
  const dataSource = demoMode ? "Synthetic demo data" : "Supabase-backed records";
  return <div className="prototype-banner"><strong>Prototype environment</strong><span>{dataSource} · No connected accounting, courier, or payment integrations</span></div>;
}

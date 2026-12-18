import type { ReactNode } from "react";

export function Modal({
  title,
  kicker,
  onClose,
  children,
  footer,
  wide = false,
}: {
  title: string;
  kicker?: string;
  onClose?: () => void;
  children: ReactNode;
  footer?: ReactNode;
  wide?: boolean;
}) {
  return (
    <div
      className="modal-backdrop"
      role="presentation"
      onMouseDown={() => onClose?.()}
    >
      <div
        className={`modal ${wide ? "modal-wide" : ""}`}
        role="dialog"
        aria-modal="true"
        onMouseDown={(event) => event.stopPropagation()}
      >
        <div className="modal-head">
          <div className="modal-heading">
            {kicker ? <div className="kicker">{kicker}</div> : null}
            <h2>{title}</h2>
          </div>
          {onClose ? (
            <button className="icon-btn" onClick={onClose} aria-label="关闭">
              ×
            </button>
          ) : null}
        </div>
        <div className="modal-body">{children}</div>
        {footer ? <div className="modal-foot">{footer}</div> : null}
      </div>
    </div>
  );
}

export function Bar({
  value,
  color,
  height = 6,
}: {
  value: number;
  color?: string;
  height?: number;
}) {
  const pct = Math.max(0, Math.min(100, value));
  return (
    <div className="bar" style={{ height }}>
      <span style={{ width: `${pct}%`, background: color }} />
    </div>
  );
}

export function Tag({
  children,
  tone = "neutral",
}: {
  children: ReactNode;
  tone?: "neutral" | "accent" | "gold" | "green" | "red" | "blue";
}) {
  return <span className={`tag tag-${tone}`}>{children}</span>;
}

export function Stat({
  label,
  value,
  sub,
}: {
  label: string;
  value: ReactNode;
  sub?: ReactNode;
}) {
  return (
    <div className="stat">
      <div className="stat-label">{label}</div>
      <div className="stat-value">{value}</div>
      {sub ? <div className="stat-sub">{sub}</div> : null}
    </div>
  );
}

export function WeightDots({ value }: { value: number }) {
  const safe = Math.max(1, Math.min(3, Math.round(value)));
  return (
    <span className="weight-dots" aria-label={`权重 ${safe}`}>
      {"●".repeat(safe)}
      <span className="weight-dim">{"○".repeat(3 - safe)}</span>
    </span>
  );
}

export function ScoreLine({
  label,
  value,
  tone = "accent",
}: {
  label: string;
  value: number;
  tone?: "accent" | "gold" | "green" | "blue";
}) {
  const colors: Record<string, string> = {
    accent: "var(--accent-bright)",
    gold: "var(--gold)",
    green: "var(--green)",
    blue: "var(--blue)",
  };
  return (
    <div className="score-line">
      <div className="score-line-head">
        <span>{label}</span>
        <strong>{Math.round(value)}</strong>
      </div>
      <Bar value={value} color={colors[tone]} />
    </div>
  );
}

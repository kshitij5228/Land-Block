import React, { useEffect, useRef } from "react";
import {
  X,
  Loader2,
  CheckCircle2,
  XCircle,
  ChevronLeft,
  ChevronRight,
  Lock,
  ShieldAlert,
  Info,
} from "lucide-react";
import { PARCEL_STATUS, DISPUTE_STATUS } from "../../utils/constants";
import { formatTimestamp, shortenHash } from "../../utils/web3";

/* Custom geometric cadastral plot brand mark (SVG, zero emojis) */
export function BrandMark({ size = 24, light = false }) {
  const stroke = light ? "#ffffff" : "#0b5d4b";
  const accent = light ? "#8fd3c2" : "#111827";
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      aria-hidden="true"
      style={{ flexShrink: 0 }}
    >
      <rect x="2.5" y="2.5" width="19" height="19" rx="2.5" stroke={accent} strokeWidth="2" />
      <path d="M2.5 9.5h19" stroke={stroke} strokeWidth="2" />
      <path d="M11.5 9.5v12" stroke={stroke} strokeWidth="2" />
      <rect x="11.5" y="9.5" width="10" height="12" fill={light ? "rgba(255,255,255,0.14)" : "rgba(11,93,75,0.12)"} />
    </svg>
  );
}

/* Deterministic architectural parcel plot thumbnail (flat hairline survey geometry, no gradients/stock photos) */
export function SurveyDiagram({ parcelId = 1, areaSqFt = 0, height = 112 }) {
  const seed = Number(parcelId || 1);
  const splitX = 48 + ((seed * 19) % 42);
  const splitY = 26 + ((seed * 13) % 34);
  const parcelW = 46 + ((seed * 17) % 36);
  const parcelH = 34 + ((seed * 11) % 24);
  const px = 22 + ((seed * 23) % 60);
  const py = 18 + ((seed * 7) % 24);

  return (
    <svg
      viewBox="0 0 240 112"
      preserveAspectRatio="xMidYMid slice"
      style={{ width: "100%", height, display: "block", background: "#f2f5f6", borderBottom: "1px solid var(--rule-subtle)" }}
      aria-hidden="true"
    >
      <defs>
        <pattern id={`grid-${seed}`} width="20" height="20" patternUnits="userSpaceOnUse">
          <path d="M 20 0 L 0 0 0 20" fill="none" stroke="#dce2e6" strokeWidth="0.7" />
        </pattern>
      </defs>
      <rect width="240" height="112" fill={`url(#grid-${seed})`} />
      <line x1={splitX} y1="0" x2={splitX + 36} y2="112" stroke="#c3cdd4" strokeWidth="1" strokeDasharray="3 3" />
      <line x1="0" y1={splitY} x2="240" y2={splitY + 18} stroke="#c3cdd4" strokeWidth="1" />
      <polygon
        points={`${px},${py} ${px + parcelW + 18},${py + 6} ${px + parcelW + 6},${py + parcelH + 14} ${px - 6},${py + parcelH + 4}`}
        fill="rgba(11, 93, 75, 0.13)"
        stroke="#0b5d4b"
        strokeWidth="1.6"
      />
      <circle cx={px} cy={py} r="2.6" fill="#0b5d4b" />
      <circle cx={px + parcelW + 18} cy={py + 6} r="2.6" fill="#0b5d4b" />
      <circle cx={px + parcelW + 6} cy={py + parcelH + 14} r="2.6" fill="#0b5d4b" />
      <circle cx={px - 6} cy={py + parcelH + 4} r="2.6" fill="#0b5d4b" />
      <text x="14" y="98" fontSize="9.5" fill="#5b6572" fontFamily="IBM Plex Mono, monospace">
        {`P-${String(seed).padStart(4, "0")}  ${areaSqFt ? `${Number(areaSqFt).toLocaleString()} sf` : ""}`}
      </text>
    </svg>
  );
}

const PARCEL_TONE = { 0: "warn", 1: "ok", 2: "err", 3: "info", 4: "err" };
const DISPUTE_TONE = {
  PENDING: "warn",
  UNDER_INVESTIGATION: "info",
  RESOLVED_DISMISSED: "",
  RESOLVED_UPHELD: "ok",
};

export function StatusTag({ status, type = "parcel" }) {
  const meta = type === "dispute" ? DISPUTE_STATUS[status] : PARCEL_STATUS[status];
  const tone = type === "dispute" ? DISPUTE_TONE[status] || "" : PARCEL_TONE[status] || "";
  const dotClass = tone === "ok" ? "ok" : tone === "warn" ? "warn" : tone === "err" ? "err" : tone === "info" ? "info" : "muted";
  return (
    <span className={`status-tag ${tone}`}>
      <span className={`dot ${dotClass}`} aria-hidden="true" />
      <span>{meta?.label || String(status ?? "Unknown")}</span>
    </span>
  );
}

export function MetricStrip({ items = [] }) {
  return (
    <div className="metric-strip" role="region" aria-label="Registry summary metrics">
      {items.map((item) => (
        <div key={item.label} className="metric-cell">
          <span className="metric-label">{item.label}</span>
          <span className={`metric-value ${item.tone || ""}`}>{item.value}</span>
          {item.note && <span className="metric-note">{item.note}</span>}
        </div>
      ))}
    </div>
  );
}

export function Notice({ tone = "info", children, action, style }) {
  return (
    <div className={`notice ${tone}`} style={{ justifyContent: action ? "space-between" : undefined, alignItems: action ? "center" : "flex-start", flexWrap: action ? "wrap" : undefined, ...style }}>
      <div style={{ display: "flex", alignItems: "flex-start", gap: "0.6rem", flex: 1, minWidth: 200 }}>
        {children}
      </div>
      {action && <div style={{ flexShrink: 0 }}>{action}</div>}
    </div>
  );
}

export function EmptyBlock({ icon, title, description, action }) {
  return (
    <div className="empty-block">
      {icon && (
        <div style={{ color: "var(--ink-faint)", marginBottom: "0.2rem" }}>
          {icon}
        </div>
      )}
      <h3 style={{ fontSize: "1rem", fontWeight: 600 }}>{title}</h3>
      {description && (
        <p style={{ fontSize: "0.875rem", color: "var(--ink-muted)", maxWidth: 440, lineHeight: 1.55 }}>
          {description}
        </p>
      )}
      {action && <div style={{ marginTop: "0.65rem" }}>{action}</div>}
    </div>
  );
}

export function Spinner({ label = "Loading..." }) {
  return (
    <span style={{ display: "inline-flex", alignItems: "center", gap: "0.5rem", fontSize: "0.85rem", color: "var(--ink-muted)" }}>
      <Loader2 size={16} className="spin" aria-hidden="true" />
      <span>{label}</span>
    </span>
  );
}

export function TxBanner({ state }) {
  if (!state) return null;
  const tone = state.phase === "confirmed" ? "ok" : state.phase === "error" ? "err" : "info";
  const icon =
    state.phase === "confirmed" ? (
      <CheckCircle2 size={17} style={{ flexShrink: 0, marginTop: 2 }} />
    ) : state.phase === "error" ? (
      <XCircle size={17} style={{ flexShrink: 0, marginTop: 2 }} />
    ) : (
      <Loader2 size={17} className="spin" style={{ flexShrink: 0, marginTop: 2 }} />
    );

  return (
    <div className={`notice ${tone}`} role="status" aria-live="polite">
      {icon}
      <div style={{ flex: 1, minWidth: 0 }}>
        <div style={{ fontWeight: 600 }}>{state.message}</div>
        {state.txHash && (
          <div className="hash" style={{ marginTop: 2, fontSize: "0.78rem" }}>
            Transaction: {shortenHash(state.txHash)}
          </div>
        )}
      </div>
    </div>
  );
}

export function ErrorSummary({ errors = [], title = "Check the highlighted fields" }) {
  const ref = useRef(null);
  useEffect(() => {
    if (errors.length > 0 && ref.current) {
      ref.current.focus();
    }
  }, [errors.length]);

  if (!errors.length) return null;
  return (
    <div ref={ref} role="alert" tabIndex={-1} className="error-summary" style={{ marginBottom: "1rem" }}>
      <div style={{ fontWeight: 600 }}>{title}</div>
      <ul>
        {errors.map((err) => (
          <li key={err.id || err.message}>
            {err.id ? <a href={`#${err.id}`}>{err.message}</a> : err.message}
          </li>
        ))}
      </ul>
    </div>
  );
}

/* Right Slide-Over Drawer (Primary detail view across LandBlock) */
export function Drawer({ open, onClose, title, subtitle, wide = false, footer, children }) {
  useEffect(() => {
    if (!open) return;
    const onKey = (e) => {
      if (e.key === "Escape") onClose?.();
    };
    window.addEventListener("keydown", onKey);
    document.body.style.overflow = "hidden";
    return () => {
      window.removeEventListener("keydown", onKey);
      document.body.style.overflow = "";
    };
  }, [open, onClose]);

  if (!open) return null;
  return (
    <div
      className="overlay-backdrop"
      role="dialog"
      aria-modal="true"
      aria-label={title}
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose?.();
      }}
    >
      <div className={`drawer-panel ${wide ? "wide" : ""}`}>
        <div className="drawer-head">
          <div style={{ minWidth: 0 }}>
            <h2 className="drawer-title">{title}</h2>
            {subtitle && <div className="drawer-sub">{subtitle}</div>}
          </div>
          <button type="button" className="btn btn-ghost btn-icon" onClick={onClose} aria-label="Close panel">
            <X size={18} />
          </button>
        </div>
        <div className="drawer-body">{children}</div>
        {footer && <div className="drawer-foot">{footer}</div>}
      </div>
    </div>
  );
}

/* Centered Confirmation / Folio Dialog */
export function Dialog({ open, onClose, title, subtitle, large = false, footer, children }) {
  useEffect(() => {
    if (!open) return;
    const onKey = (e) => {
      if (e.key === "Escape") onClose?.();
    };
    window.addEventListener("keydown", onKey);
    document.body.style.overflow = "hidden";
    return () => {
      window.removeEventListener("keydown", onKey);
      document.body.style.overflow = "";
    };
  }, [open, onClose]);

  if (!open) return null;
  return (
    <div
      className="dialog-backdrop"
      role="dialog"
      aria-modal="true"
      aria-label={title}
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose?.();
      }}
    >
      <div className={`dialog-box ${large ? "lg" : ""}`}>
        <div className="dialog-head">
          <div>
            <h2 className="drawer-title">{title}</h2>
            {subtitle && <div className="drawer-sub">{subtitle}</div>}
          </div>
          <button type="button" className="btn btn-ghost btn-icon" onClick={onClose} aria-label="Close dialog">
            <X size={18} />
          </button>
        </div>
        <div className="dialog-body">{children}</div>
        {footer && <div className="dialog-foot">{footer}</div>}
      </div>
    </div>
  );
}

export function ConfirmDialog({
  open,
  onClose,
  onConfirm,
  title,
  message,
  confirmLabel = "Confirm",
  variant = "primary",
  loading = false,
  children,
}) {
  const cls = variant === "danger" ? "btn btn-danger" : "btn btn-primary";
  return (
    <Dialog
      open={open}
      onClose={loading ? undefined : onClose}
      title={title}
      footer={
        <>
          <button type="button" className="btn btn-secondary" onClick={onClose} disabled={loading}>
            Cancel
          </button>
          <button type="button" className={cls} onClick={onConfirm} disabled={loading}>
            {loading && <Loader2 size={14} className="spin" />}
            <span>{loading ? "Processing..." : confirmLabel}</span>
          </button>
        </>
      }
    >
      {message && (
        <p style={{ fontSize: "0.9rem", color: "var(--ink-secondary)", marginBottom: children ? "1rem" : 0 }}>
          {message}
        </p>
      )}
      {children}
    </Dialog>
  );
}

export function Timeline({ items = [] }) {
  if (!items.length) {
    return <p style={{ fontSize: "0.84rem", color: "var(--ink-muted)" }}>No activity recorded yet.</p>;
  }
  return (
    <div className="tl">
      {items.map((item, idx) => (
        <div key={item.id || idx} className="tl-item">
          <div className="tl-axis">
            <span className={`tl-node ${item.tone || "info"}`} aria-hidden="true" />
            {idx < items.length - 1 && <span className="tl-line" aria-hidden="true" />}
          </div>
          <div className="tl-body">
            <div className="tl-title">{item.title}</div>
            {item.detail && <div className="tl-detail">{item.detail}</div>}
            {(item.timestamp || item.txHash) && (
              <div className="tl-meta">
                {item.timestamp ? formatTimestamp(item.timestamp) : ""}
                {item.txHash ? (
                  <span className="hash" style={{ marginLeft: item.timestamp ? 8 : 0, fontSize: "0.75rem" }}>
                    TX {shortenHash(item.txHash)}
                  </span>
                ) : null}
              </div>
            )}
          </div>
        </div>
      ))}
    </div>
  );
}

export function Pager({ page, pageSize, total, onPageChange }) {
  const totalPages = Math.max(1, Math.ceil(total / pageSize));
  if (total <= pageSize) return null;
  const start = (page - 1) * pageSize + 1;
  const end = Math.min(total, page * pageSize);

  return (
    <div className="pager">
      <span className="tabular">
        Showing {start} to {end} of {total}
      </span>
      <div className="pager-btns">
        <button
          type="button"
          className="btn btn-secondary btn-sm"
          onClick={() => onPageChange(page - 1)}
          disabled={page <= 1}
        >
          <ChevronLeft size={14} /> Previous
        </button>
        <span className="tabular" style={{ padding: "0 0.45rem", fontWeight: 500, color: "var(--ink)" }}>
          {page} / {totalPages}
        </span>
        <button
          type="button"
          className="btn btn-secondary btn-sm"
          onClick={() => onPageChange(page + 1)}
          disabled={page >= totalPages}
        >
          Next <ChevronRight size={14} />
        </button>
      </div>
    </div>
  );
}

export function AccessGate({ mode = "denied", title, description, primaryAction, secondaryAction }) {
  const icon = mode === "auth" ? <Lock size={22} /> : mode === "info" ? <Info size={22} /> : <ShieldAlert size={22} />;
  const fg = mode === "auth" ? "var(--info-fg)" : mode === "info" ? "var(--warn-fg)" : "var(--err-fg)";
  return (
    <div style={{ maxWidth: 520, margin: "4rem auto", padding: "2.5rem 2rem", background: "var(--surface)", border: "1px solid var(--rule)", borderRadius: "var(--r-md)" }}>
      <div style={{ color: fg, marginBottom: "0.85rem" }}>{icon}</div>
      <h1 style={{ fontSize: "1.35rem", fontWeight: 700, marginBottom: "0.45rem" }}>{title}</h1>
      <p style={{ fontSize: "0.9rem", color: "var(--ink-muted)", marginBottom: "1.5rem" }}>{description}</p>
      <div style={{ display: "flex", gap: "0.6rem", flexWrap: "wrap" }}>
        {primaryAction}
        {secondaryAction}
      </div>
    </div>
  );
}

"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { Icon, type IconName } from "./Icon";

export function Card({
  className = "",
  children,
  as: Tag = "div",
}: {
  className?: string;
  children: React.ReactNode;
  as?: "div" | "section";
}) {
  return <Tag className={`card ${className}`}>{children}</Tag>;
}

export function SectionHead({
  title,
  desc,
  right,
  icon,
}: {
  title: string;
  desc?: string;
  right?: React.ReactNode;
  icon?: IconName;
}) {
  return (
    <div className="flex items-start justify-between gap-4">
      <div className="flex items-start gap-2.5">
        {icon && (
          <span className="mt-0.5 grid h-7 w-7 place-items-center rounded-lg bg-brandsoft text-brand">
            <Icon name={icon} size={15} />
          </span>
        )}
        <div>
          <div className="h-section">{title}</div>
          {desc && <div className="sub mt-0.5">{desc}</div>}
        </div>
      </div>
      {right}
    </div>
  );
}

const TONES: Record<string, string> = {
  brand: "bg-[#eef0ff] text-[#4f46e5] border-[#dfe3ff]",
  ok: "bg-[#e7f8f1] text-[#0d9488] border-[#cfefe4]",
  warn: "bg-[#fef3e2] text-[#b45309] border-[#f8e3c2]",
  danger: "bg-[#feecec] text-[#dc2626] border-[#fbd5d5]",
  neutral: "bg-[#f2f3f8] text-[#5b6478] border-[#e5e7f0]",
  sky: "bg-[#e8f4fe] text-[#0284c7] border-[#d3ebfb]",
  violet: "bg-[#f2ecfe] text-[#7c3aed] border-[#e6dbfd]",
};

export function Badge({
  tone = "neutral",
  children,
  dot,
}: {
  tone?: keyof typeof TONES;
  children: React.ReactNode;
  dot?: boolean;
}) {
  return (
    <span className={`chip ${TONES[tone]}`}>
      {dot && <span className="h-1.5 w-1.5 rounded-full bg-current opacity-70" />}
      {children}
    </span>
  );
}

export function Stat({
  label,
  value,
  unit,
  sub,
  delta,
  icon,
  tone = "brand",
  spark,
}: {
  label: string;
  value: string | number;
  unit?: string;
  sub?: string;
  delta?: { v: string; up: boolean };
  icon?: IconName;
  tone?: keyof typeof TONES;
  spark?: number[];
}) {
  return (
    <div className="card card-pad">
      <div className="flex items-center justify-between">
        <span className="label">{label}</span>
        {icon && (
          <span className={`grid h-6 w-6 place-items-center rounded-md border ${TONES[tone]}`}>
            <Icon name={icon} size={13} />
          </span>
        )}
      </div>
      <div className="mt-2.5 flex items-end gap-1.5">
        <span className="num text-[26px] font-semibold leading-none">{value}</span>
        {unit && <span className="pb-0.5 text-[12px] text-muted">{unit}</span>}
        {delta && (
          <span
            className={`mb-0.5 ml-auto inline-flex items-center gap-0.5 text-[11.5px] font-medium ${
              delta.up ? "text-[#0d9488]" : "text-[#dc2626]"
            }`}
          >
            <Icon name={delta.up ? "arrowUp" : "arrowDown"} size={11} />
            {delta.v}
          </span>
        )}
      </div>
      {spark && <Sparkline data={spark} className="mt-3" />}
      {sub && <div className="sub mt-2">{sub}</div>}
    </div>
  );
}

export function Sparkline({
  data,
  className = "",
  color = "#4f46e5",
  height = 34,
}: {
  data: number[];
  className?: string;
  color?: string;
  height?: number;
}) {
  const w = 120;
  const pts = useMemo(() => {
    if (data.length < 2) return null;
    const min = Math.min(...data);
    const max = Math.max(...data);
    const span = max - min || 1;
    return data.map((v, i) => {
      const x = (i / (data.length - 1)) * w;
      const y = height - 4 - ((v - min) / span) * (height - 10);
      return [x, y] as const;
    });
  }, [data, height]);

  if (!pts) return null;
  const id = `sp-${color.replace("#", "")}`;
  const line = pts.map((p) => `${p[0].toFixed(1)},${p[1].toFixed(1)}`).join(" ");
  const area = `0,${height} ${line} ${w},${height}`;

  return (
    <svg
      viewBox={`0 0 ${w} ${height}`}
      className={`w-full ${className}`}
      style={{ height }}
      preserveAspectRatio="none"
    >
      <defs>
        <linearGradient id={id} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor={color} stopOpacity="0.18" />
          <stop offset="100%" stopColor={color} stopOpacity="0" />
        </linearGradient>
      </defs>
      <polygon points={area} fill={`url(#${id})`} />
      <polyline points={line} fill="none" stroke={color} strokeWidth="1.6" />
    </svg>
  );
}

export function Progress({
  value,
  tone = "#4f46e5",
  height = 6,
}: {
  value: number;
  tone?: string;
  height?: number;
}) {
  return (
    <div className="w-full rounded-full bg-[#eef0f7]" style={{ height }}>
      <div
        className="h-full rounded-full transition-all duration-500"
        style={{ width: `${Math.max(0, Math.min(100, value * 100))}%`, background: tone }}
      />
    </div>
  );
}

export function Ring({
  value,
  size = 64,
  label,
}: {
  value: number;
  size?: number;
  label?: string;
}) {
  const r = size / 2 - 5;
  const c = 2 * Math.PI * r;
  const pct = Math.max(0, Math.min(100, value)) / 100;
  const color = value >= 70 ? "#4f46e5" : value >= 45 ? "#0ea5e9" : "#f59e0b";
  return (
    <div className="relative grid place-items-center" style={{ width: size, height: size }}>
      <svg width={size} height={size} className="-rotate-90">
        <circle cx={size / 2} cy={size / 2} r={r} stroke="#eef0f7" strokeWidth="5" fill="none" />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          stroke={color}
          strokeWidth="5"
          fill="none"
          strokeDasharray={`${c * pct} ${c}`}
          strokeLinecap="round"
        />
      </svg>
      <div className="absolute text-center">
        <div className="num text-[14px] font-semibold leading-none">{Math.round(value)}</div>
        {label && <div className="text-[9px] text-muted">{label}</div>}
      </div>
    </div>
  );
}

export function Bars({
  data,
  height = 132,
}: {
  data: { label: string; value: number; color?: string; suffix?: string }[];
  height?: number;
}) {
  const max = Math.max(...data.map((d) => d.value), 1);
  return (
    <div className="flex items-end gap-3" style={{ height }}>
      {data.map((d) => (
        <div key={d.label} className="group flex flex-1 flex-col items-center justify-end gap-1.5">
          <span className="num text-[10.5px] font-medium text-muted opacity-0 transition-opacity group-hover:opacity-100">
            {d.value}
            {d.suffix}
          </span>
          <div
            className="w-full rounded-t-[4px] transition-all duration-500"
            style={{
              height: `${Math.max(3, (d.value / max) * (height - 42))}px`,
              background: d.color || "#4f46e5",
              opacity: 0.9,
            }}
          />
          <span className="whitespace-nowrap text-[10px] text-muted">{d.label}</span>
        </div>
      ))}
    </div>
  );
}

export function Modal({
  open,
  onClose,
  title,
  desc,
  children,
  footer,
  width = 640,
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  desc?: string;
  children: React.ReactNode;
  footer?: React.ReactNode;
  width?: number;
}) {
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    document.addEventListener("keydown", onKey);
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = "";
    };
  }, [open, onClose]);

  if (!open) return null;
  return (
    <div className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto p-4 sm:p-8">
      <div
        className="fixed inset-0 bg-[#0f172a]/28 backdrop-blur-[2px]"
        onClick={onClose}
      />
      <div
        className="fade-up relative my-auto w-full rounded-xl2 border border-line bg-white shadow-[0_24px_60px_-24px_rgba(15,23,42,.35)]"
        style={{ maxWidth: width }}
      >
        <div className="flex items-start justify-between gap-4 border-b border-line px-5 py-4">
          <div>
            <div className="text-[14px] font-semibold">{title}</div>
            {desc && <div className="sub mt-0.5">{desc}</div>}
          </div>
          <button
            onClick={onClose}
            className="grid h-7 w-7 place-items-center rounded-md text-muted hover:bg-[#f3f4f9]"
            aria-label="关闭"
          >
            <Icon name="x" size={15} />
          </button>
        </div>
        <div className="px-5 py-4">{children}</div>
        {footer && (
          <div className="flex items-center justify-end gap-2 border-t border-line px-5 py-3.5">
            {footer}
          </div>
        )}
      </div>
    </div>
  );
}

export function Field({
  label,
  hint,
  children,
  className = "",
}: {
  label: string;
  hint?: string;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <label className={`block ${className}`}>
      <span className="label mb-1.5 block">{label}</span>
      {children}
      {hint && <span className="mt-1 block text-[11px] text-[#8b93a7]">{hint}</span>}
    </label>
  );
}

export function Segmented<T extends string>({
  options,
  value,
  onChange,
  size = "md",
}: {
  options: { value: T; label: string }[];
  value: T;
  onChange: (v: T) => void;
  size?: "sm" | "md";
}) {
  return (
    <div className="inline-flex rounded-lg border border-line bg-[#f7f8fc] p-0.5">
      {options.map((o) => (
        <button
          key={o.value}
          onClick={() => onChange(o.value)}
          className={`shrink-0 whitespace-nowrap rounded-[6px] px-2.5 font-medium transition-all ${
            size === "sm" ? "h-6 text-[11.5px]" : "h-7 text-[12.5px]"
          } ${
            value === o.value
              ? "bg-white text-ink shadow-[0_1px_2px_rgba(15,23,42,.1)]"
              : "text-muted hover:text-ink"
          }`}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}

export function Empty({
  icon = "doc",
  title,
  desc,
  action,
}: {
  icon?: IconName;
  title: string;
  desc?: string;
  action?: React.ReactNode;
}) {
  return (
    <div className="flex flex-col items-center justify-center gap-2 px-6 py-14 text-center">
      <span className="grid h-11 w-11 place-items-center rounded-xl bg-[#f3f4fa] text-[#8b93a7]">
        <Icon name={icon} size={20} />
      </span>
      <div className="text-[13.5px] font-medium">{title}</div>
      {desc && <div className="sub max-w-sm">{desc}</div>}
      {action && <div className="mt-2">{action}</div>}
    </div>
  );
}

export function CopyButton({ text, label = "复制" }: { text: string; label?: string }) {
  const [done, setDone] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  return (
    <button
      className="btn-ghost h-7 px-2 text-[11.5px]"
      onClick={async () => {
        try {
          await navigator.clipboard.writeText(text);
        } catch {
          const ta = document.createElement("textarea");
          ta.value = text;
          document.body.appendChild(ta);
          ta.select();
          document.execCommand("copy");
          ta.remove();
        }
        setDone(true);
        if (timer.current) clearTimeout(timer.current);
        timer.current = setTimeout(() => setDone(false), 1400);
      }}
    >
      <Icon name={done ? "check" : "copy"} size={12} />
      {done ? "已复制" : label}
    </button>
  );
}

export function KeyVal({ k, v }: { k: string; v: React.ReactNode }) {
  return (
    <div className="flex items-baseline justify-between gap-3 border-b border-[#f1f3f8] py-1.5 last:border-0">
      <span className="text-[12px] text-muted">{k}</span>
      <span className="text-right text-[12.5px] font-medium">{v}</span>
    </div>
  );
}

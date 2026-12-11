"use client";

export function TrendChart({
  data,
  height = 190,
  color = "#4f46e5",
  unit = "小时",
}: {
  data: { label: string; value: number }[];
  height?: number;
  color?: string;
  unit?: string;
}) {
  const W = 620;
  const H = height;
  const padL = 40;
  const padR = 16;
  const padT = 14;
  const padB = 30;
  const maxV = Math.max(...data.map((d) => d.value), 1);
  const minV = 0;
  const innerW = W - padL - padR;
  const innerH = H - padT - padB;

  const x = (i: number) => padL + (data.length > 1 ? (i / (data.length - 1)) * innerW : innerW / 2);
  const y = (v: number) => padT + innerH - ((v - minV) / (maxV - minV || 1)) * innerH;

  const line = data.map((d, i) => `${x(i)},${y(d.value)}`).join(" ");
  const area = `${padL},${padT + innerH} ${line} ${x(data.length - 1)},${padT + innerH}`;
  const ticks = 4;

  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="w-full" style={{ height: H }}>
      <defs>
        <linearGradient id="trendFill" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor={color} stopOpacity="0.22" />
          <stop offset="100%" stopColor={color} stopOpacity="0.01" />
        </linearGradient>
      </defs>
      {Array.from({ length: ticks + 1 }).map((_, i) => {
        const gy = padT + (innerH / ticks) * i;
        const val = Math.round(maxV - (maxV / ticks) * i);
        return (
          <g key={i}>
            <line
              x1={padL}
              x2={W - padR}
              y1={gy}
              y2={gy}
              stroke="#eef0f7"
              strokeWidth="1"
              strokeDasharray={i === ticks ? "0" : "3 4"}
            />
            <text x={padL - 8} y={gy + 3.5} textAnchor="end" fontSize="10" fill="#9aa1b4">
              {val}
            </text>
          </g>
        );
      })}
      <polygon points={area} fill="url(#trendFill)" />
      <polyline points={line} fill="none" stroke={color} strokeWidth="2" strokeLinejoin="round" />
      {data.map((d, i) => (
        <g key={d.label}>
          <circle cx={x(i)} cy={y(d.value)} r="3" fill="#fff" stroke={color} strokeWidth="2" />
          <text x={x(i)} y={H - 10} textAnchor="middle" fontSize="10.5" fill="#7a8299">
            {d.label}
          </text>
        </g>
      ))}
    </svg>
  );
}

export function Donut({
  segments,
  size = 148,
  centerLabel,
  centerValue,
}: {
  segments: { label: string; value: number; color: string }[];
  size?: number;
  centerLabel?: string;
  centerValue?: string;
}) {
  const total = segments.reduce((s, x) => s + x.value, 0) || 1;
  const r = size / 2 - 14;
  const c = 2 * Math.PI * r;
  let acc = 0;

  return (
    <div className="relative" style={{ width: size, height: size }}>
      <svg width={size} height={size} className="-rotate-90">
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="#f1f2f8" strokeWidth="13" />
        {segments.map((s) => {
          const len = (s.value / total) * c;
          const el = (
            <circle
              key={s.label}
              cx={size / 2}
              cy={size / 2}
              r={r}
              fill="none"
              stroke={s.color}
              strokeWidth="13"
              strokeDasharray={`${len} ${c - len}`}
              strokeDashoffset={-acc}
              strokeLinecap="butt"
            />
          );
          acc += len;
          return el;
        })}
      </svg>
      <div className="absolute inset-0 grid place-items-center text-center">
        <div>
          <div className="num text-[19px] font-semibold leading-none">{centerValue}</div>
          <div className="mt-1 text-[10px] text-muted">{centerLabel}</div>
        </div>
      </div>
    </div>
  );
}

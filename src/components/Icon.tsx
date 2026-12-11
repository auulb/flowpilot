import type { SVGProps } from "react";

const S = {
  fill: "none",
  stroke: "currentColor",
  strokeWidth: 1.7,
  strokeLinecap: "round" as const,
  strokeLinejoin: "round" as const,
};

const ICONS: Record<string, React.ReactNode> = {
  grid: (
    <>
      <rect x="3" y="3" width="7" height="7" rx="1.5" {...S} />
      <rect x="14" y="3" width="7" height="7" rx="1.5" {...S} />
      <rect x="3" y="14" width="7" height="7" rx="1.5" {...S} />
      <rect x="14" y="14" width="7" height="7" rx="1.5" {...S} />
    </>
  ),
  funnel: (
    <>
      <path d="M3 4h18l-7 8.5V20l-4 1.5v-9L3 4Z" {...S} />
    </>
  ),
  layers: (
    <>
      <path d="M12 3 3 8l9 5 9-5-9-5Z" {...S} />
      <path d="M3 13l9 5 9-5" {...S} />
      <path d="M3 17.5 12 22l9-4.5" {...S} opacity=".5" />
    </>
  ),
  flow: (
    <>
      <circle cx="5.5" cy="6" r="2.5" {...S} />
      <circle cx="18.5" cy="6" r="2.5" {...S} />
      <circle cx="12" cy="18" r="2.5" {...S} />
      <path d="M8 6h8M7 8.2 10.6 16M17 8.2 13.4 16" {...S} />
    </>
  ),
  book: (
    <>
      <path d="M4 5.5A2.5 2.5 0 0 1 6.5 3H20v15H6.5A2.5 2.5 0 0 0 4 20.5V5.5Z" {...S} />
      <path d="M20 18v3H6.5" {...S} />
      <path d="M8 7.5h8M8 11h5" {...S} opacity=".6" />
    </>
  ),
  users: (
    <>
      <circle cx="9" cy="8" r="3.2" {...S} />
      <path d="M3 20c0-3.3 2.7-5.5 6-5.5s6 2.2 6 5.5" {...S} />
      <path d="M16 5.2a3.2 3.2 0 0 1 0 5.6M18 20c0-2.6-.9-4.4-2.5-5.3" {...S} opacity=".6" />
    </>
  ),
  repeat: (
    <>
      <path d="M4 9V7a3 3 0 0 1 3-3h10l-3-3M20 15v2a3 3 0 0 1-3 3H7l3 3" {...S} />
      <path d="M4 9h3M17 18h3" {...S} opacity=".5" />
    </>
  ),
  gear: (
    <>
      <circle cx="12" cy="12" r="3" {...S} />
      <path
        d="M12 2.8v2.4M12 18.8v2.4M4.5 7.5l2 1.2M17.5 15.3l2 1.2M4.5 16.5l2-1.2M17.5 8.7l2-1.2"
        {...S}
      />
    </>
  ),
  plus: <path d="M12 5v14M5 12h14" {...S} />,
  search: (
    <>
      <circle cx="10.8" cy="10.8" r="6.8" {...S} />
      <path d="m16 16 4.5 4.5" {...S} />
    </>
  ),
  check: <path d="m4.5 12.5 5 5 10-11" {...S} />,
  x: <path d="M6 6l12 12M18 6 6 18" {...S} />,
  chevron: <path d="m9 6 6 6-6 6" {...S} />,
  down: <path d="m6 9 6 6 6-6" {...S} />,
  play: <path d="M7 4.5v15l13-7.5-13-7.5Z" {...S} />,
  spark: (
    <>
      <path d="M12 3.5 13.7 9l5.5 1.7-5.5 1.7L12 18l-1.7-5.6L4.8 10.7 10.3 9 12 3.5Z" {...S} />
      <path d="M18.5 16.5 19.2 19l2.3.7-2.3.7-.7 2.1" {...S} opacity=".5" />
    </>
  ),
  upload: (
    <>
      <path d="M12 16V4m0 0L7.5 8.5M12 4l4.5 4.5" {...S} />
      <path d="M4 15v3a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-3" {...S} />
    </>
  ),
  download: (
    <>
      <path d="M12 4v12m0 0-4.5-4.5M12 16l4.5-4.5" {...S} />
      <path d="M4 15v3a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-3" {...S} />
    </>
  ),
  alert: (
    <>
      <path d="M12 4.5 2.8 20h18.4L12 4.5Z" {...S} />
      <path d="M12 10v4.2M12 17.2v.1" {...S} />
    </>
  ),
  copy: (
    <>
      <rect x="8.5" y="8.5" width="11.5" height="11.5" rx="2" {...S} />
      <path d="M15.5 5.5A2 2 0 0 0 13.5 4H6a2 2 0 0 0-2 2v7.5a2 2 0 0 0 1.5 1.9" {...S} />
    </>
  ),
  trash: (
    <>
      <path d="M4.5 7h15M9 7V5.2A1.2 1.2 0 0 1 10.2 4h3.6A1.2 1.2 0 0 1 15 5.2V7" {...S} />
      <path d="M6.5 7l.8 12a2 2 0 0 0 2 1.9h5.4a2 2 0 0 0 2-1.9l.8-12" {...S} />
    </>
  ),
  edit: (
    <>
      <path d="M4 20h4L19 9l-4-4L4 16v4Z" {...S} />
      <path d="m14.5 5.5 4 4" {...S} />
    </>
  ),
  clock: (
    <>
      <circle cx="12" cy="12" r="8.5" {...S} />
      <path d="M12 7.5V12l3 2" {...S} />
    </>
  ),
  arrowUp: <path d="M12 19V5m0 0-6 6m6-6 6 6" {...S} />,
  arrowDown: <path d="M12 5v14m0 0 6-6m-6 6-6-6" {...S} />,
  target: (
    <>
      <circle cx="12" cy="12" r="8.5" {...S} />
      <circle cx="12" cy="12" r="4" {...S} />
      <circle cx="12" cy="12" r="1" fill="currentColor" stroke="none" />
    </>
  ),
  bolt: <path d="M13.5 3 5.5 13.5H11l-1 7.5L18.5 10H13l.5-7Z" {...S} />,
  doc: (
    <>
      <path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8l-5-5Z" {...S} />
      <path d="M14 3v5h5M8.5 13h7M8.5 16.5h5" {...S} />
    </>
  ),
  send: <path d="M21 3 3 10.5l7 3 3 7L21 3Z" {...S} />,
  menu: <path d="M4 6h16M4 12h16M4 18h16" {...S} />,
  flag: (
    <>
      <path d="M5 21V4h9l-1 3.5h6L16.5 13H5" {...S} />
    </>
  ),
};

export type IconName = keyof typeof ICONS;

export function Icon({
  name,
  size = 16,
  className,
  ...rest
}: { name: IconName; size?: number } & SVGProps<SVGSVGElement>) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      className={className}
      aria-hidden="true"
      {...rest}
    >
      {ICONS[name]}
    </svg>
  );
}

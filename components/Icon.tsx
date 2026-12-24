// Line icons in the same style as the portal navigation (24px grid, 1.9 stroke, currentColor).
// Use instead of emoji: <Icon name="lock" className="h-4 w-4" />. Decorative by default (aria-hidden);
// pass `label` when the icon carries meaning on its own.

const PATHS = {
  check: "M20 6 9 17l-5-5",
  x: "M18 6 6 18M6 6l12 12",
  circle: "M12 3a9 9 0 1 0 0 18a9 9 0 1 0 0-18",
  checkCircle: "M12 3a9 9 0 1 0 0 18a9 9 0 1 0 0-18M8.5 12.2l2.4 2.4 4.6-4.8",
  lock: "M6 11h12v10H6zM8.5 11V7.5a3.5 3.5 0 0 1 7 0V11M12 15v2",
  volume: "M11 5 6 9H3v6h3l5 4zM15.5 9a4.5 4.5 0 0 1 0 6M18.5 6a9 9 0 0 1 0 12",
  pause: "M8 5v14M16 5v14",
  play: "M7 4.5v15l12.5-7.5z",
  stop: "M6.5 6.5h11v11h-11z",
  alert: "M12 3.5 2.5 20h19zM12 10v4.5M12 17.5v.01",
  award: "M12 3a6 6 0 1 0 0 12a6 6 0 1 0 0-12M8.5 13.8 7 21l5-3 5 3-1.5-7.2",
  compass: "M12 3a9 9 0 1 0 0 18a9 9 0 1 0 0-18M15.5 8.5l-2 5-5 2 2-5z",
  smartphone: "M7.5 2.5h9a1 1 0 0 1 1 1v17a1 1 0 0 1-1 1h-9a1 1 0 0 1-1-1v-17a1 1 0 0 1 1-1zM11 18h2",
  bus: "M6 3.5h12a2 2 0 0 1 2 2V17H4V5.5a2 2 0 0 1 2-2zM4 11h16M7 17v3M17 17v3M7.5 14h.01M16.5 14h.01",
  wallet: "M4 7h15a1 1 0 0 1 1 1v11a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1zM4 7l11-3.5V7M16 13.5h.01",
  shield: "M12 3l8 3v6c0 4.8-3.4 8.1-8 9-4.6-.9-8-4.2-8-9V6zM9 12l2 2 4-4",
  flag: "M5 21V4M5 4h12l-2.5 4L17 12H5",
  star: "M12 3.5l2.6 5.4 5.9.8-4.3 4.1 1 5.8L12 16.8l-5.2 2.8 1-5.8-4.3-4.1 5.9-.8z",
  chat: "M4 20l1.4-4.2A8 8 0 1 1 8.5 19z M9 10.5h.01M12 10.5h.01M15 10.5h.01",
  play_circle: "M12 3a9 9 0 1 0 0 18a9 9 0 1 0 0-18M10 8.5v7l5.5-3.5z",
} as const;

export type IconName = keyof typeof PATHS;

export function Icon({
  name,
  className = "h-4 w-4",
  label,
  filled = false,
}: {
  name: IconName;
  className?: string;
  label?: string;
  /** Fill the shape (e.g. a selected star). */
  filled?: boolean;
}) {
  return (
    <svg viewBox="0 0 24 24" fill={filled ? "currentColor" : "none"} stroke="currentColor" strokeWidth={1.9}
      strokeLinecap="round" strokeLinejoin="round" className={`inline-block shrink-0 ${className}`}
      role={label ? "img" : undefined} aria-label={label} aria-hidden={label ? undefined : true}>
      <path d={PATHS[name]} />
    </svg>
  );
}

import type { ReactNode } from "react";

const cities = ["San Francisco", "San Diego", "Santa Monica", "Santiago"];

export function AutocompleteFigure() {
  return (
    <figure className="space-y-3">
      <CityField
        query="san"
        open
        rows={cities}
        highlighted={0}
        label="A city field containing san, with a menu of matching cities and San Francisco highlighted."
      />
      <ul className="grid grid-cols-2 gap-3 sm:grid-cols-5" aria-label="Other states of the field">
        <StateFrame caption="Empty">
          <CityField query="" placeholder="Search cities" label="Empty city field" />
        </StateFrame>
        <StateFrame caption="Typing">
          <CityField query="san" open rows={cities} highlighted={0} label="Typing in the city field" />
        </StateFrame>
        <StateFrame caption="Selected">
          <CityField query="San Francisco" label="Selected city San Francisco" />
        </StateFrame>
        <StateFrame caption="No matches">
          <CityField query="zzz" open message="No cities found" label="No matching cities" />
        </StateFrame>
        <StateFrame caption="Loading">
          <CityField query="san" open message="Searching…" label="Searching for cities" />
        </StateFrame>
      </ul>
    </figure>
  );
}

function StateFrame({ caption, children }: { caption: string; children: ReactNode }) {
  return (
    <li className="space-y-1">
      {children}
      <p className="text-center text-[11px] text-muted">{caption}</p>
    </li>
  );
}

function CityField({
  query,
  placeholder,
  open = false,
  rows = [],
  highlighted = -1,
  message,
  label,
}: {
  query: string;
  placeholder?: string;
  open?: boolean;
  rows?: string[];
  highlighted?: number;
  message?: string;
  label: string;
}) {
  const rowHeight = 22;
  const listHeight = open ? 8 + (message ? rowHeight : rows.length * rowHeight) : 0;
  const height = 72 + listHeight;
  const shown = query || placeholder || "";
  const faded = !query;

  return (
    <svg viewBox={`0 0 280 ${height}`} role="img" aria-label={label} className="h-auto w-full">
      <rect width="280" height={height} rx="8" fill="var(--surface)" stroke="var(--border)" />
      <text x="12" y="18" fill="var(--muted)" fontSize="11" fontFamily="ui-sans-serif, system-ui, sans-serif">
        City
      </text>
      <rect x="12" y="26" width="256" height="32" rx="6" fill="var(--bg)" stroke="var(--border)" />
      <text
        x="22"
        y="46"
        fill={faded ? "var(--muted)" : "var(--fg)"}
        fontSize="13"
        fontFamily="ui-sans-serif, system-ui, sans-serif"
      >
        {shown}
      </text>
      {open && message && (
        <text x="22" y="78" fill="var(--muted)" fontSize="12" fontFamily="ui-sans-serif, system-ui, sans-serif">
          {message}
        </text>
      )}
      {open &&
        !message &&
        rows.map((row, index) => {
          const y = 66 + index * rowHeight;
          const active = index === highlighted;
          return (
            <g key={row}>
              {active && <rect x="16" y={y} width="248" height={rowHeight} rx="4" fill="var(--accent)" />}
              <text
                x="22"
                y={y + 15}
                fill={active ? "var(--accent-fg)" : "var(--fg)"}
                fontSize="12"
                fontFamily="ui-sans-serif, system-ui, sans-serif"
              >
                {row}
              </text>
            </g>
          );
        })}
    </svg>
  );
}

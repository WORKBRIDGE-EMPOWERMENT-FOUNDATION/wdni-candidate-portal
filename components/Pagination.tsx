import Link from "next/link";
import { PageSizeSelect } from "./PageSizeSelect";

export const PAGE_SIZES = [10, 25, 50, 100];

/** Slices a list for the current page. `page` and `size` come straight from the URL. */
export function paginate<T>(items: T[], pageParam?: string, sizeParam?: string, defaultSize = 25) {
  const size = PAGE_SIZES.includes(Number(sizeParam)) ? Number(sizeParam) : defaultSize;
  const pageCount = Math.max(1, Math.ceil(items.length / size));
  const page = Math.min(Math.max(1, Number.parseInt(pageParam ?? "1", 10) || 1), pageCount);
  return {
    items: items.slice((page - 1) * size, page * size),
    page,
    size,
    pageCount,
    total: items.length,
    from: items.length ? (page - 1) * size + 1 : 0,
    to: Math.min(page * size, items.length),
  };
}

/** 1 … 4 5 6 … 12 */
function pageList(page: number, count: number): (number | "…")[] {
  if (count <= 7) return Array.from({ length: count }, (_, i) => i + 1);
  const set = new Set([1, count, page - 1, page, page + 1].filter((p) => p >= 1 && p <= count));
  const sorted = [...set].sort((a, b) => a - b);
  const out: (number | "…")[] = [];
  sorted.forEach((p, i) => {
    if (i > 0 && p - sorted[i - 1] > 1) out.push("…");
    out.push(p);
  });
  return out;
}

function PageLink({
  href, children, current, disabled, label,
}: { href: string; children: React.ReactNode; current?: boolean; disabled?: boolean; label: string }) {
  const base = "grid h-8 min-w-8 place-items-center rounded-md px-2 font-semibold";
  if (disabled) return <span aria-disabled className={`${base} text-line`}>{children}</span>;
  return (
    <Link href={href} aria-label={label} aria-current={current ? "page" : undefined}
      className={`${base} ${current ? "bg-brand text-white" : "text-ink hover:bg-mist"}`}>
      {children}
    </Link>
  );
}

/** Footer for a data table: "Showing 1–25 of 137", rows per page, and page links. */
export function Pagination({
  page, pageCount, size, total, from, to, hrefFor, noun = "",
}: {
  page: number; pageCount: number; size: number; total: number; from: number; to: number;
  /** URL for a given page number (keep the table's other filters in it). */
  hrefFor: (page: number) => string;
  noun?: string;
}) {
  if (!total) return null;
  return (
    <div className="flex flex-wrap items-center justify-between gap-3 border-t border-line px-4 py-3 text-[14px] text-muted">
      <div className="flex flex-wrap items-center gap-4">
        <span>
          Showing <strong className="text-ink">{from}–{to}</strong> of <strong className="text-ink">{total}</strong>{noun ? ` ${noun}` : ""}
        </span>
        <PageSizeSelect value={size} options={PAGE_SIZES} />
      </div>
      {pageCount > 1 && (
        <nav aria-label="Pagination" className="flex items-center gap-1">
          <PageLink href={hrefFor(page - 1)} disabled={page === 1} label="Previous page">‹ Prev</PageLink>
          {pageList(page, pageCount).map((p, i) =>
            p === "…" ? <span key={`gap${i}`} className="px-1.5">…</span> : (
              <PageLink key={p} href={hrefFor(p)} current={p === page} label={`Page ${p}`}>{p}</PageLink>
            ),
          )}
          <PageLink href={hrefFor(page + 1)} disabled={page === pageCount} label="Next page">Next ›</PageLink>
        </nav>
      )}
    </div>
  );
}

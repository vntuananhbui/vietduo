import { useEffect, useState } from "react";

/** How many of a filtered list to show before "Load more": the same page size everywhere apps are listed. */
export const APPS_PAGE_SIZE = 12;

/** Plain, case-insensitive substring match: the same rule search uses everywhere apps are listed. */
export function matchesQuery(name: string, query: string): boolean {
  const q = query.trim().toLowerCase();
  return q === "" || name.toLowerCase().includes(q);
}

/** The first `pageSize` of a list, with a "Load more" step; resets to the first page whenever `resetKey` changes
 * (a new search term), so a narrower search never leaves an old "show more" count stuck past what's left to show. */
export function usePagedList<T>(items: readonly T[], resetKey: unknown, pageSize: number = APPS_PAGE_SIZE) {
  const [shown, setShown] = useState(pageSize);
  useEffect(() => setShown(pageSize), [resetKey, pageSize]);
  return { visible: items.slice(0, shown), hasMore: items.length > shown, showMore: () => setShown((count) => count + pageSize) };
}

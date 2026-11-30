import {useEffect, useRef, useState} from 'react';
import {Link, useFetcher, useLocation} from 'react-router';
import type {PageInfo} from '@shopify/hydrogen/storefront-api-types';

/**
 * ─────────────────────────────────────────────────────────────────────────
 * Local pagination component (Phase 4: retired out of the Phase 1 legacy
 * bridge into the app's own component layer, alongside the local
 * pagination lib in ~/lib/pagination).
 *
 * Client-accumulating behavior (restored 2026-11-30): Previous / Next are
 * real links carrying the direction / cursor search params that
 * `getPaginationVariables` (~/lib/pagination) reads, but activating one
 * no longer navigates. The click is intercepted and the adjacent page is
 * fetched from the SAME route loader with React Router's `useFetcher`;
 * its nodes are prepended / appended to the rendered list in place — no
 * navigation, no scroll reset — and `isLoading` is true while a page
 * fetch is in flight. The link href stays a working paginated URL, so
 * the target page is still reachable as a full request.
 *
 * History: the classic Hydrogen `Pagination` accumulated pages in client
 * state. Commit 383d6b0 (2026-11-25, "Phase 4 Batch 2") replaced it with
 * a server-rendered variant whose header documented the tradeoff — each
 * page became its own request and `isLoading` was always false.
 * Shoppers read the resulting full-grid swap (and jump back to the top)
 * as a broken "Load more" button, so the accumulating behavior is
 * restored here. The route loaders and ~/lib/pagination were never part
 * of the problem and are untouched.
 *
 * The accumulated list re-seeds only when a genuinely different
 * connection arrives (another collection, a new search term, changed
 * filters): an incoming connection is identified by its boundary cursors
 * plus its first node, so a loader revalidation that returns the same
 * first page does not discard pages the shopper already loaded.
 * ─────────────────────────────────────────────────────────────────────────
 */

export type PaginationConnection<NodesType> = {
  nodes: NodesType[];
  pageInfo: PageInfo;
};

type PaginationLinkProps = {
  children?: React.ReactNode;
  className?: string;
  style?: React.CSSProperties;
  onClick?: React.MouseEventHandler;
  preventScrollReset?: boolean;
};

export type PaginationRenderArgs<NodesType> = {
  nodes: NodesType[];
  isLoading: boolean;
  hasNextPage: boolean;
  hasPreviousPage: boolean;
  NextLink: React.ComponentType<PaginationLinkProps>;
  PreviousLink: React.ComponentType<PaginationLinkProps>;
  nextPageUrl: string;
  previousPageUrl: string;
  state: {pageInfo: PageInfo; nodes: NodesType[]};
};

export function Pagination<NodesType>({
  connection,
  children,
}: {
  connection: PaginationConnection<NodesType>;
  children: (args: PaginationRenderArgs<NodesType>) => React.ReactNode;
}) {
  const location = useLocation();
  const fetcher = useFetcher();
  const isLoading = fetcher.state !== 'idle';

  // Pages accumulated so far, seeded from the loader-provided connection.
  const [accumulated, setAccumulated] = useState(() => ({
    key: connectionKey(connection),
    nodes: connection.nodes,
    pageInfo: connection.pageInfo,
  }));

  // Re-seed when a genuinely different connection arrives (see header).
  const incomingKey = connectionKey(connection);
  if (accumulated.key !== incomingKey) {
    setAccumulated({
      key: incomingKey,
      nodes: connection.nodes,
      pageInfo: connection.pageInfo,
    });
  }

  const {nodes, pageInfo} = accumulated;

  // The page fetch currently in flight, tagged with the connection it was
  // started from, so a late response for a stale connection (e.g. the
  // shopper submitted a new search mid-fetch) is ignored instead of being
  // folded into the new list.
  const pendingFetch = useRef<{
    direction: 'next' | 'previous';
    key: string;
  } | null>(null);
  const lastHandledData = useRef<unknown>(null);

  // Fold a fetched page into the accumulated list.
  useEffect(() => {
    const data: unknown = fetcher.data;
    if (data == null || data === lastHandledData.current) return;
    lastHandledData.current = data;

    const pending = pendingFetch.current;
    pendingFetch.current = null;
    if (!pending || pending.key !== accumulated.key) return;

    const fetched = findConnection<NodesType>(data);
    if (!fetched) return;

    setAccumulated((current) => {
      if (pending.direction === 'next') {
        return {
          ...current,
          nodes: mergeNodes(current.nodes, fetched.nodes),
          pageInfo: {
            ...fetched.pageInfo,
            startCursor: current.pageInfo.startCursor,
            hasPreviousPage: current.pageInfo.hasPreviousPage,
          },
        };
      }
      return {
        ...current,
        nodes: mergeNodes(fetched.nodes, current.nodes),
        pageInfo: {
          ...fetched.pageInfo,
          endCursor: current.pageInfo.endCursor,
          hasNextPage: current.pageInfo.hasNextPage,
        },
      };
    });
  }, [fetcher.data, accumulated.key]);

  const buildUrl = (
    direction: 'next' | 'previous',
    cursor: string | null | undefined,
  ) => {
    const params = new URLSearchParams(location.search);
    params.set('direction', direction);
    if (cursor) params.set('cursor', cursor);
    else params.delete('cursor');
    return `${location.pathname}?${params.toString()}`;
  };

  const nextPageUrl = buildUrl('next', pageInfo.endCursor);
  const previousPageUrl = buildUrl('previous', pageInfo.startCursor);

  const fetchPage = (direction: 'next' | 'previous', url: string) => {
    if (fetcher.state !== 'idle') return;
    pendingFetch.current = {direction, key: accumulated.key};
    fetcher.load(url);
  };

  const NextLink: React.ComponentType<PaginationLinkProps> = ({
    children: linkChildren,
    onClick,
    ...props
  }) =>
    pageInfo.hasNextPage ? (
      <Link
        to={nextPageUrl}
        preventScrollReset
        aria-disabled={isLoading || undefined}
        {...props}
        onClick={(event) => {
          onClick?.(event);
          if (event.defaultPrevented) return;
          event.preventDefault();
          fetchPage('next', nextPageUrl);
        }}
      >
        {linkChildren}
      </Link>
    ) : (
      <span {...props} onClick={onClick}>
        {linkChildren}
      </span>
    );

  const PreviousLink: React.ComponentType<PaginationLinkProps> = ({
    children: linkChildren,
    onClick,
    ...props
  }) =>
    pageInfo.hasPreviousPage ? (
      <Link
        to={previousPageUrl}
        preventScrollReset
        aria-disabled={isLoading || undefined}
        {...props}
        onClick={(event) => {
          onClick?.(event);
          if (event.defaultPrevented) return;
          event.preventDefault();
          fetchPage('previous', previousPageUrl);
        }}
      >
        {linkChildren}
      </Link>
    ) : (
      <span {...props} onClick={onClick}>
        {linkChildren}
      </span>
    );

  return (
    <>
      {children({
        nodes,
        isLoading,
        hasNextPage: pageInfo.hasNextPage,
        hasPreviousPage: pageInfo.hasPreviousPage,
        NextLink,
        PreviousLink,
        nextPageUrl,
        previousPageUrl,
        state: {pageInfo, nodes},
      })}
    </>
  );
}

/**
 * Identity of a connection's first page: boundary cursors plus the first
 * node. Two loader responses for the same first page share a key even
 * when they are different object instances (loader revalidation).
 */
function connectionKey<NodesType>(
  connection: PaginationConnection<NodesType>,
): string {
  const {pageInfo, nodes} = connection;
  return [
    pageInfo.startCursor ?? '',
    pageInfo.endCursor ?? '',
    nodeId(nodes[0]) ?? '',
    String(nodes.length),
  ].join('|');
}

function nodeId(node: unknown): string | null {
  if (node != null && typeof node === 'object' && 'id' in node) {
    const id = (node as {id: unknown}).id;
    return typeof id === 'string' ? id : null;
  }
  return null;
}

/**
 * Concatenate two pages, dropping nodes that are already present (by id)
 * so a re-delivered page can never duplicate a product in the grid.
 */
function mergeNodes<NodesType>(
  first: NodesType[],
  second: NodesType[],
): NodesType[] {
  const seen = new Set<string>();
  const merged: NodesType[] = [];
  for (const node of [...first, ...second]) {
    const id = nodeId(node);
    if (id != null) {
      if (seen.has(id)) continue;
      seen.add(id);
    }
    merged.push(node);
  }
  return merged;
}

function isPageInfo(value: unknown): value is PageInfo {
  if (value == null || typeof value !== 'object') return false;
  const pageInfo = value as Partial<PageInfo>;
  return (
    typeof pageInfo.hasNextPage === 'boolean' &&
    typeof pageInfo.hasPreviousPage === 'boolean'
  );
}

/**
 * Find the paginated connection inside a route loader response. The
 * loaders that render <Pagination> nest it differently — collection
 * products at `collection.products`, the catalog at `products`, search
 * results at `result.items.products` — so locate the first value that
 * has both a `nodes` array and a `pageInfo`. Only the paginated
 * connection matches: the other connections in these responses (e.g.
 * product media, search articles/pages) have `nodes` but no `pageInfo`.
 */
function findConnection<NodesType>(
  data: unknown,
): PaginationConnection<NodesType> | null {
  if (data == null || typeof data !== 'object') return null;
  const record = data as Record<string, unknown>;
  if (Array.isArray(record.nodes) && isPageInfo(record.pageInfo)) {
    return {
      nodes: record.nodes as NodesType[],
      pageInfo: record.pageInfo,
    };
  }
  for (const value of Object.values(record)) {
    const found = findConnection<NodesType>(value);
    if (found) return found;
  }
  return null;
}

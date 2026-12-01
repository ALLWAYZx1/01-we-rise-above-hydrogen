import * as React from 'react';
import {Pagination} from '~/components/Pagination';

/**
 * <PaginatedResourceSection> encapsulates the previous and next pagination behaviors throughout your application.
 */
export function PaginatedResourceSection<NodesType>({
  connection,
  children,
  ariaLabel,
  resourcesClassName,
}: {
  connection: React.ComponentProps<typeof Pagination<NodesType>>['connection'];
  children: (args: {node: NodesType; index: number}) => React.ReactNode;
  ariaLabel?: string;
  resourcesClassName?: string;
}) {
  return (
    <Pagination connection={connection}>
      {({nodes, isLoading, hasNextPage, hasPreviousPage, PreviousLink, NextLink}) => {
        const resourcesMarkup = nodes.map((node, index) =>
          children({node, index}),
        );

        return (
          <div>
            {resourcesClassName ? (
              <div
                aria-label={ariaLabel}
                className={resourcesClassName}
                role={ariaLabel ? 'region' : undefined}
              >
                {resourcesMarkup}
              </div>
            ) : (
              resourcesMarkup
            )}
            {/* Pagination controls live below the grid (ALLWAYZ
                2026-11-29): no Load previous above the products.
                Only controls that lead somewhere render (2026-12-01):
                Pagination's fallback for a missing page is an inert
                span that still shows the label, which reads as a
                broken button — on a first page "Load previous" sat
                in the footer in front of a live "Load more". */}
            {(hasPreviousPage || hasNextPage) && (
              <div className="pagination-controls">
                {hasPreviousPage && (
                  <PreviousLink>
                    {isLoading ? (
                      'Loading...'
                    ) : (
                      <span>
                        <span aria-hidden="true">↑</span> Load previous
                      </span>
                    )}
                  </PreviousLink>
                )}
                {hasNextPage && (
                  <NextLink>
                    {isLoading ? (
                      'Loading...'
                    ) : (
                      <span>
                        Load more <span aria-hidden="true">↓</span>
                      </span>
                    )}
                  </NextLink>
                )}
              </div>
            )}
          </div>
        );
      }}
    </Pagination>
  );
}

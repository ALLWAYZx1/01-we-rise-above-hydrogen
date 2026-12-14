import {type FetcherWithComponents} from 'react-router';
import {CartForm, type OptimisticCartLineInput} from '~/lib/legacy-components';
import {useAnalytics} from '~/lib/analytics';

export function AddToCartButton({
  analytics,
  children,
  disabled,
  lines,
  onClick,
}: {
  analytics?: unknown;
  children: React.ReactNode;
  disabled?: boolean;
  lines: Array<OptimisticCartLineInput>;
  onClick?: () => void;
}) {
  const {publish} = useAnalytics();
  return (
    <CartForm route="/api/cart" inputs={{lines}} action={CartForm.ACTIONS.LinesAdd}>
      {(fetcher: FetcherWithComponents<any>) => (
        <>
          <input
            name="analytics"
            type="hidden"
            value={JSON.stringify(analytics)}
          />
          <button
            type="submit"
            onClick={() => {
              // Meta AddToCart: publish the analytics payload (products[]
              // with product/variant IDs + price) so the pixel event
              // carries catalog content_ids. Previously this payload only
              // rode a hidden form field and no event ever fired.
              if (analytics && typeof analytics === 'object') {
                publish(
                  'product_added_to_cart',
                  analytics as Record<string, unknown>,
                );
              }
              onClick?.();
            }}
            disabled={disabled ?? fetcher.state !== 'idle'}
          >
            {children}
          </button>
        </>
      )}
    </CartForm>
  );
}

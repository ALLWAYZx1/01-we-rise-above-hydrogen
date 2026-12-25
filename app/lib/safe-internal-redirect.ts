export function safeInternalRedirectPath(
  requested: string | null | undefined,
  origin: string,
): string {
  if (!requested) return '/';

  try {
    const base = new URL(origin);
    const target = new URL(requested, base.origin);
    if (target.origin !== base.origin) return '/';
    return `${target.pathname}${target.search}${target.hash}`;
  } catch {
    return '/';
  }
}

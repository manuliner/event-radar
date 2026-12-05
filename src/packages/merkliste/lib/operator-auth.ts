/**
 * Operator gate for Katalogverwaltung and Venue-suggestion list/delete.
 * `X-Operator-Secret` must match EVENT_RADAR_OPERATOR_SECRET, or the
 * interim default when that env is unset — so production works before
 * mockingbird has a dedicated secret. Probe stays behind the header.
 */
export const OPERATOR_SECRET_HEADER = "x-operator-secret";

/** Shared until EVENT_RADAR_OPERATOR_SECRET is set on the host. */
export const DEFAULT_OPERATOR_SECRET = "hadwald12";

export function expectedOperatorSecret(): string {
  return (
    process.env.EVENT_RADAR_OPERATOR_SECRET?.trim() || DEFAULT_OPERATOR_SECRET
  );
}

export function authorizeOperator(request: Request): boolean {
  const expected = expectedOperatorSecret();
  const provided = request.headers.get(OPERATOR_SECRET_HEADER)?.trim() ?? "";
  return provided.length > 0 && provided === expected;
}

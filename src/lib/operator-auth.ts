/**
 * Optional operator gate for inbox list/delete.
 * When EVENT_RADAR_OPERATOR_SECRET is unset (local/dev), reads/deletes stay open.
 * When set, require matching X-Operator-Secret header.
 */
export const OPERATOR_SECRET_HEADER = "x-operator-secret";

export function operatorSecretConfigured(): boolean {
  return Boolean(process.env.EVENT_RADAR_OPERATOR_SECRET?.trim());
}

export function authorizeOperator(request: Request): boolean {
  const expected = process.env.EVENT_RADAR_OPERATOR_SECRET?.trim() ?? "";
  if (!expected) return true;
  const provided = request.headers.get(OPERATOR_SECRET_HEADER)?.trim() ?? "";
  return provided.length > 0 && provided === expected;
}

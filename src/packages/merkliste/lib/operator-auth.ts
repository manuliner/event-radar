/**
 * Optional operator gate for inbox list/delete.
 * When EVENT_RADAR_OPERATOR_SECRET is unset, reads/deletes stay open in
 * development only. Production fails closed.
 * When set, require matching X-Operator-Secret header.
 */
export const OPERATOR_SECRET_HEADER = "x-operator-secret";

export function operatorSecretConfigured(): boolean {
  return Boolean(process.env.EVENT_RADAR_OPERATOR_SECRET?.trim());
}

/** Production requires a configured secret; local/dev may stay open. */
export function operatorBypassAllowed(
  nodeEnv = process.env.NODE_ENV,
): boolean {
  return nodeEnv !== "production";
}

export function authorizeOperator(request: Request): boolean {
  const expected = process.env.EVENT_RADAR_OPERATOR_SECRET?.trim() ?? "";
  if (!expected) return operatorBypassAllowed();
  const provided = request.headers.get(OPERATOR_SECRET_HEADER)?.trim() ?? "";
  return provided.length > 0 && provided === expected;
}

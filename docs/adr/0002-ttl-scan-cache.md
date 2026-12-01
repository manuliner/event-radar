# TTL Scan cache (~6h) instead of a database

A **Scan** hits many external **Source pages** and changes slowly. Cache the last **Feed** in memory plus a best-effort on-disk JSON snapshot; treat it as stale after ~6 hours or when the user forces refresh. No durable multi-user DB in v1 — a cold start just rescans.

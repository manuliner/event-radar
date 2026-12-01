# TTL Scan cache instead of a database

A **Scan** is expensive (many external sites) and changes slowly. We cache the last **Feed** in memory plus an optional on-disk JSON file, refresh on demand or when the TTL (6h) expires, and skip a durable DB for v1. Persistence across hosts is best-effort; a cold start just rescans.

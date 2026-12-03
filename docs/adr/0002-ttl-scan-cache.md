# TTL Scan cache (~6h) instead of a database

A **Scan** hits many external **Source pages** and changes slowly. Cache the last **Feed** in memory plus a best-effort on-disk JSON snapshot; treat it as stale after ~6 hours, when the user forces refresh, or when the snapshot’s Venue set does not match the current catalog (a deploy that adds Venues must not serve a still-fresh pre-deploy Feed). A stale-but-usable snapshot is served immediately and rebuilt in the background — callers only wait on a true cold start (no snapshot) or a catalog mismatch. No durable multi-user DB in v1.

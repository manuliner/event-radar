# ADR 0015: Controlled Event Tags via heuristics

## Status

Accepted (previously numbered 0010; that number is Friends / Write token)

## Context

Venues and Aggregators expose uneven `category` / tag strings. Free Aggregator tags are too noisy to filter the Feed. An LLM classifier would work but is costly and non-deterministic for a personal tool locked by HTML fixtures.

## Decision

- Maintain a fixed Tag taxonomy (seven kinds in v1).
- Assign 0–2 Tags per Event in the `events` module from title + raw `category` + short description (keyword/regex, taxonomy priority).
- Keep scraped `category` unchanged; use it only as display fallback when Tags are empty.
- Stamp Tags on the Scan snapshot (and refresh when serving cache) so the client only filters and displays.
- No LLM in v1.

## Consequences

- Art filter chips stay predictable; untaggable Events simply omit Tags.
- Keyword map evolves via tests/literals, not per-Venue parser forks.

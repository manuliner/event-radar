# One parser adapter per Venue

Each **Venue** gets its own HTML/JSON parser because Karlsruhe programme sites share almost no markup. A generic CSS-selector config would stay shallow and fragile. Depth lives behind a small shared interface: `(html) => Listing[]`. Fixtures of real HTML are the regression seam. Shared **Parser-Familien** plus **Venue-Probe** sit beside that (ADR-0018); specialist adapters stay until a pattern is duplicated.

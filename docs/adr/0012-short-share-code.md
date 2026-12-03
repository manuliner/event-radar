# Short Share code for Friends

The Friend-facing identifier for a **Merkliste** is an 8-character Crockford **Share code** (`XXXX-XXXX`), stored beside the existing 32-hex id. Friends type that code into their local Friend book; GET by code is read-only. Writes still use the 32-hex id plus **Write token** (ADR-0010). This amends ADR-0009’s “share the 32-hex deep link” for human exchange without reopening the write split.

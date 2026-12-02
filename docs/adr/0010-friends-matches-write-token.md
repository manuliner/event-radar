# Friends, Matches, and a Merkliste Write token

**Friends** store another person's shareable **Merkliste** id locally (with a display name). A **Match** is a upcoming **Feed** **Event** whose **Fingerprint** is saved in my Merkliste and in at least one Friend's Merkliste. Sharing that id for matching must not let Friends overwrite my list, so we split credentials: the deep-link id stays read-capable for Friends; mutations require a separate **Write token** kept on-device (export/import for multi-device). This amends ADR-0009's "possession of the link is read/write access" for the Friends use case.

## Considered Options

- **Single share id for read and write (ADR-0009 as shipped):** simplest sync; unsafe once the id is given to Friends.
- **Cursor identity for writes only:** works for private Cursor apps, adds host coupling and fails for public/self-hosted deploys without that gate.
- **Read id + Write token (chosen):** keeps capability-URL sharing, Friends can load gemerkte Fingerprints, writers stay private.

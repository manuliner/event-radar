# Server-authoritative mutual Friends via Einladung

**Friends** from an accepted **Einladung** live on the server and are always mutual: accept links both **Friend** books; unfriend revokes the invite pair and clears both books. The client treats Connections (accepted, non-revoked invites) as the source of truth and caches them locally. One-way manual Handle/Share-code add is removed — Share code stays only as invite-share fallback chrome. Amends ADR-0013; does not reopen ADR-0010’s Write-token split.

## Considered Options

- **Keep local-first merge + one-way manual add (ADR-0013):** sender still depends on refresh; books can diverge; delete is one-sided and Connections re-add the Friend.
- **Full account Friend graph:** true social sync; rejected to stay login-free.
- **Invite accept/revoke as mutual SoT (chosen):** same credential model; reciprocity is enforced; client cache only.

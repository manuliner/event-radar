import { describe, expect, it } from "vitest";
import {
  encodeCredentialsCookieValue,
  formatCredentialsSetCookie,
  getOrCreateMerklisteCredentials,
  MERKLISTE_CREDENTIALS_COOKIE,
  MERKLISTE_CREDENTIALS_MAX_AGE_SEC,
  parseCredentialsCookieValue,
  parseMerklisteCredentials,
  readCredentialsFromCookieHeader,
} from "@/packages/merkliste/credentials";

const credentials = {
  listId: "a".repeat(32),
  writeToken: "b".repeat(32),
  shareCode: "AB3K7N2Q",
};

describe("Merkliste credentials cookie", () => {
  it("round-trips credentials through the cookie value encoding", () => {
    const encoded = encodeCredentialsCookieValue(credentials);
    expect(encoded).toBeTruthy();
    expect(parseCredentialsCookieValue(encoded)).toEqual(credentials);
  });

  it("rejects malformed cookie values", () => {
    expect(parseCredentialsCookieValue("not-json")).toBeNull();
    expect(
      parseCredentialsCookieValue(
        encodeURIComponent(JSON.stringify({ listId: "short" })),
      ),
    ).toBeNull();
  });

  it("reads credentials from a Cookie header among siblings", () => {
    const value = encodeCredentialsCookieValue(credentials);
    const header = `theme=dark; ${MERKLISTE_CREDENTIALS_COOKIE}=${value}; other=1`;
    expect(readCredentialsFromCookieHeader(header)).toEqual(credentials);
  });

  it("builds a persistent SameSite=Lax Set-Cookie line", () => {
    const line = formatCredentialsSetCookie(credentials, { secure: true });
    expect(line).toContain(`${MERKLISTE_CREDENTIALS_COOKIE}=`);
    expect(line).toContain("Path=/");
    expect(line).toContain(`Max-Age=${MERKLISTE_CREDENTIALS_MAX_AGE_SEC}`);
    expect(line).toContain("SameSite=Lax");
    expect(line).toContain("Secure");
    const value = line!.split(";", 1)[0]!.slice(
      MERKLISTE_CREDENTIALS_COOKIE.length + 1,
    );
    expect(parseCredentialsCookieValue(value)).toEqual(credentials);
  });

  it("omits Secure when not requested", () => {
    const line = formatCredentialsSetCookie(credentials);
    expect(line).not.toContain("Secure");
  });
});

describe("getOrCreateMerklisteCredentials", () => {
  it("mints for a given list id when nothing is stored", () => {
    // Vitest runs in node (no window): read/write persistence no-ops, but the
    // minted pair must still be valid for the first client session.
    const listId = "c".repeat(32);
    const minted = getOrCreateMerklisteCredentials(listId);
    expect(parseMerklisteCredentials(minted)).toEqual({
      listId,
      writeToken: minted.writeToken,
    });
    expect(minted.listId).toBe(listId);
    expect(minted.writeToken).toHaveLength(32);
  });
});

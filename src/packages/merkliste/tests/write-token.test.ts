import { describe, expect, it } from "vitest";
import {
  createWriteToken,
  evaluateWriteToken,
  isValidWriteToken,
} from "@/packages/merkliste/write-token";
import {
  formatCredentialExport,
  formatCredentialExportPreview,
  maskSecretForDisplay,
  parseCredentialExport,
  parseMerklisteCredentials,
} from "@/packages/merkliste/credentials";

describe("Merkliste Write token auth", () => {
  it("mints a 32-char hex Write token", () => {
    const token = createWriteToken();
    expect(isValidWriteToken(token)).toBe(true);
    expect(token).toHaveLength(32);
  });

  it("rejects PUT when the Write token is missing", () => {
    expect(evaluateWriteToken({ provided: null, stored: null })).toEqual({
      ok: false,
      status: 401,
      message: "Write-Token fehlt oder ist ungültig",
    });
  });

  it("allows the first PUT to claim a Merkliste without a stored token", () => {
    const provided = "a".repeat(32);
    expect(evaluateWriteToken({ provided, stored: null })).toEqual({
      ok: true,
      claim: true,
    });
  });

  it("accepts a matching Write token and rejects a mismatch", () => {
    const token = "b".repeat(32);
    expect(evaluateWriteToken({ provided: token, stored: token })).toEqual({
      ok: true,
      claim: false,
    });
    expect(
      evaluateWriteToken({ provided: "c".repeat(32), stored: token }),
    ).toMatchObject({ ok: false, status: 401 });
  });
});

describe("Merkliste credential export", () => {
  it("round-trips a credential block", () => {
    const credentials = {
      listId: "d".repeat(32),
      writeToken: "e".repeat(32),
    };
    const block = formatCredentialExport(credentials);
    expect(block).toContain("event-radar-merkliste");
    expect(parseCredentialExport(block)).toEqual(credentials);
  });

  it("round-trips an optional Share code on the credential block", () => {
    const credentials = {
      listId: "d".repeat(32),
      writeToken: "e".repeat(32),
      shareCode: "AB3K7N2Q",
    };
    expect(parseCredentialExport(formatCredentialExport(credentials))).toEqual(
      credentials,
    );
  });

  it("rejects malformed credential blocks", () => {
    expect(parseCredentialExport("nope")).toBeNull();
    expect(
      parseMerklisteCredentials({
        listId: "short",
        writeToken: "e".repeat(32),
      }),
    ).toBeNull();
  });

  it("masks write secrets in the on-screen export preview", () => {
    const credentials = {
      listId: "d".repeat(32),
      writeToken: "e".repeat(32),
      shareCode: "AB3K7N2Q",
    };
    expect(maskSecretForDisplay(credentials.writeToken)).toBe("eeee…eeee");
    const preview = formatCredentialExportPreview(credentials);
    expect(preview).toContain(`id: ${credentials.listId}`);
    expect(preview).toContain("write: eeee…eeee");
    expect(preview).not.toContain(credentials.writeToken);
    expect(parseCredentialExport(preview)).toBeNull();
  });
});

import { afterEach, describe, expect, it } from "vitest";
import {
  DEFAULT_OPERATOR_SECRET,
  OPERATOR_SECRET_HEADER,
  authorizeOperator,
} from "@/packages/merkliste/operator-auth";

const ORIGINAL_SECRET = process.env.EVENT_RADAR_OPERATOR_SECRET;

afterEach(() => {
  if (ORIGINAL_SECRET === undefined) {
    delete process.env.EVENT_RADAR_OPERATOR_SECRET;
  } else {
    process.env.EVENT_RADAR_OPERATOR_SECRET = ORIGINAL_SECRET;
  }
});

function request(secret?: string): Request {
  const headers = new Headers();
  if (secret) headers.set(OPERATOR_SECRET_HEADER, secret);
  return new Request("http://example.test/api/venue-suggestions", { headers });
}

describe("operator auth", () => {
  it("accepts the interim default password when no env secret is set", () => {
    delete process.env.EVENT_RADAR_OPERATOR_SECRET;
    expect(authorizeOperator(request())).toBe(false);
    expect(authorizeOperator(request("wrong"))).toBe(false);
    expect(authorizeOperator(request(DEFAULT_OPERATOR_SECRET))).toBe(true);
  });

  it("treats a blank env secret as the interim default", () => {
    process.env.EVENT_RADAR_OPERATOR_SECRET = "   ";
    expect(authorizeOperator(request(DEFAULT_OPERATOR_SECRET))).toBe(true);
  });

  it("requires the configured operator secret instead of the default", () => {
    process.env.EVENT_RADAR_OPERATOR_SECRET = "inbox-secret";
    expect(authorizeOperator(request())).toBe(false);
    expect(authorizeOperator(request(DEFAULT_OPERATOR_SECRET))).toBe(false);
    expect(authorizeOperator(request("inbox-secret"))).toBe(true);
  });
});

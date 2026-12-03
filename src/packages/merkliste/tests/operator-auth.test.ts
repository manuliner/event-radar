import { afterEach, describe, expect, it } from "vitest";
import {
  OPERATOR_SECRET_HEADER,
  authorizeOperator,
  operatorBypassAllowed,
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
  it("fails closed in production when no operator secret is configured", () => {
    expect(operatorBypassAllowed("production")).toBe(false);
    delete process.env.EVENT_RADAR_OPERATOR_SECRET;
    process.env.EVENT_RADAR_OPERATOR_SECRET = "";
    expect(operatorBypassAllowed("production")).toBe(false);
  });

  it("stays open outside production when no operator secret is configured", () => {
    expect(operatorBypassAllowed("development")).toBe(true);
    expect(operatorBypassAllowed("test")).toBe(true);
  });

  it("requires the configured operator secret", () => {
    process.env.EVENT_RADAR_OPERATOR_SECRET = "inbox-secret";
    expect(authorizeOperator(request())).toBe(false);
    expect(authorizeOperator(request("inbox-secret"))).toBe(true);
  });
});

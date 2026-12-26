import { describe, it } from "node:test";
import { strict as assert } from "node:assert";
import { isFailure } from "tyforge/result";
import { DtoGraphQLRequest } from "../dto-graphql-request";

const query = "query GetUsers { users { id } }";

describe("DtoGraphQLRequest -- headers", () => {
  it("accepts regular header names", () => {
    const headers = { "X-Request-Id": "abc", authorization: "token" };
    const result = DtoGraphQLRequest.create({ query, headers });

    if (isFailure(result)) throw result.error;
    assert.deepEqual(result.value.toJSON(), { query, headers });
  });

  it("rejects header names with line breaks", () => {
    const name = "X-Id\r\nX-Injected";
    const result = DtoGraphQLRequest.create({
      query,
      headers: { [name]: "abc" },
    });

    assert.ok(isFailure(result));
    assert.equal(
      Reflect.get(result.error, "field"),
      "headers.key(X-Id\\u000d\\u000aX-Injected)",
    );
  });
});

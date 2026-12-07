import { describe, expect, it } from "vitest";
import { aliasProbe } from "@/test/alias-probe";

describe("test setup", () => {
  it("resolves the @/ import alias", () => {
    expect(aliasProbe).toBe("ok");
  });
});

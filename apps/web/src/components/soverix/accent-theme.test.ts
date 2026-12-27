import { describe, expect, it } from "vitest";
import { accentCss, inkOn } from "./accent-theme";

describe("accent theme", () => {
  it("stays out of the way without a custom accent", () => {
    expect(accentCss(undefined)).toBeNull();
    expect(accentCss("#0B5F46")).toBeNull();
  });

  it("refuses anything that is not a plain hex colour", () => {
    expect(accentCss("red")).toBeNull();
    expect(accentCss("#fff}</style><script>")).toBeNull();
  });

  it("covers the product and the portal, in both themes", () => {
    const css = accentCss("#1D4ED8")!;
    expect(css).toContain(":root{--brand:#1D4ED8;");
    expect(css).toContain('[data-theme="dark"]{--brand:');
    expect(css).toContain(".surface-portal{--acc:#1D4ED8;");
  });

  it("keeps labels readable on the accent", () => {
    expect(inkOn("#1D4ED8")).toBe("#ffffff");
    expect(inkOn("#FFD84D")).toBe("#0b0d12");
  });
});

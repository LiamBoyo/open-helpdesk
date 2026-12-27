import { afterEach, describe, expect, it, vi } from "vitest";
import { surfaceUrl } from "@openhelpdesk/config";
import { matchAcceptLanguage, portalLocales } from "./portal-locale";

afterEach(() => vi.unstubAllEnvs());

describe("portal languages", () => {
  it("offers only the workspace's language unless PORTAL_LOCALES says otherwise", () => {
    vi.stubEnv("PORTAL_LOCALES", "");
    expect(portalLocales("en")).toEqual(["en"]);
  });

  it("puts the workspace's language first and drops unknown codes", () => {
    vi.stubEnv("PORTAL_LOCALES", "hu, EN,xx");
    expect(portalLocales("en")).toEqual(["en", "hu"]);
  });

  it("follows the browser's weights, not its order", () => {
    expect(matchAcceptLanguage("en;q=0.5,hu-HU;q=0.9", ["en", "hu"])).toBe("hu");
    expect(matchAcceptLanguage("de,en;q=0.3", ["en", "hu"])).toBe("en");
    expect(matchAcceptLanguage("hu;q=0,en", ["en", "hu"])).toBe("en");
    expect(matchAcceptLanguage("fr", ["en", "hu"])).toBeNull();
    expect(matchAcceptLanguage(null, ["en", "hu"])).toBeNull();
  });
});

describe("surfaceUrl", () => {
  it("sends agents to the staff host and customers to the portal", () => {
    vi.stubEnv("STAFF_HOST", "staff.example.com");
    vi.stubEnv("PORTAL_URL", "https://help.example.com/");
    expect(surfaceUrl("/app/tickets/5")).toBe("https://staff.example.com/app/tickets/5");
    expect(surfaceUrl("/desk/auth?token=x")).toBe("https://help.example.com/desk/auth?token=x");
  });

  it("leaves the upstream address alone when the hosts are not set", () => {
    vi.stubEnv("STAFF_HOST", "");
    vi.stubEnv("PORTAL_URL", "");
    expect(surfaceUrl("/app/tickets")).toBeNull();
    expect(surfaceUrl("/desk")).toBeNull();
  });
});

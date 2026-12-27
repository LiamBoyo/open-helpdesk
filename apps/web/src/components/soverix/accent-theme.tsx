/**
 * Soverix: the whole colour theme derived from the workspace's accent (Settings > General).
 *
 * Upstream replaces the accent on the portal's buttons and links, but the tints, the
 * neutrals and the entire agent workspace stay in the product's green. This writes the
 * missing tokens (packages/ui/src/tokens.css) for the light and the dark theme. Status
 * colours are left alone: green still means solved. No accent set: nothing is written.
 */

const DEFAULT_ACCENT = "#0b5f46";

function channel(hex: string, at: number): number {
  const c = parseInt(hex.slice(at, at + 2), 16) / 255;
  return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
}

/** White or dark label on a fill of this colour, whichever reads better. */
export function inkOn(hex: string): string {
  const luminance =
    0.2126 * channel(hex, 1) + 0.7152 * channel(hex, 3) + 0.0722 * channel(hex, 5);
  return 1.05 / (luminance + 0.05) >= (luminance + 0.05) / 0.05 ? "#ffffff" : "#0b0d12";
}

/** The style sheet for this accent, or null when the product's own colours apply. */
export function accentCss(accent: unknown): string | null {
  // The value ends up inside a <style>: anything but a plain hex colour is refused.
  if (typeof accent !== "string" || !/^#[0-9a-f]{6}$/i.test(accent)) return null;
  if (accent.toLowerCase() === DEFAULT_ACCENT) return null;
  const mix = (percent: number, base: string) => `color-mix(in srgb, ${accent} ${percent}%, ${base})`;

  const lightNeutrals = `--sunk:${mix(5, "#f7f8fa")};--line:${mix(6, "#e9ebef")};--line-2:${mix(4, "#f2f3f6")};--ink:${mix(10, "#10131a")};--ink-2:${mix(8, "#525866")};--ink-3:${mix(8, "#7d8494")};--mute:${mix(8, "#7d8494")};`;
  const lightBrand = `-t:${mix(9, "#fff")}|-b:${mix(26, "#fff")}|-2:${mix(88, "#fff")}`;
  const names = (prefix: string, values: string) =>
    values.split("|").map((v) => `--${prefix}${v};`).join("");
  const darkAccent = mix(58, "#fff");
  const darkBrand = `:${darkAccent}|-2:${mix(46, "#fff")}|-t:${mix(20, "#11141b")}|-b:${mix(42, "#11141b")}`;
  const darkNeutrals =
    "--canvas:#090b10;--bg:#0f1218;--panel:#151922;--sunk:#0b0e13;--line:#262c39;--line-2:#1c212c;--ink:#e8ebf2;--ink-2:#9aa3b5;--ink-3:#707a8f;--mute:#9aa3b5;";

  return [
    `:root{--brand:${accent};${names("brand", lightBrand)}--on-brand:${inkOn(accent)};--canvas:${mix(2, "#f6f7f9")};${lightNeutrals}--series-mute:${mix(26, "#fff")};--veil:${mix(4, "rgb(246 247 249 / 60%)")}}`,
    `[data-theme="dark"]{${names("brand", darkBrand)}--on-brand:#0b0d12;${darkNeutrals}--series-mute:${mix(55, "#11141b")};--veil:rgb(9 11 16 / 62%)}`,
    `.surface-portal{--acc:${accent};${names("acc", lightBrand)}--cta-a:${accent};--cta-b:${mix(65, "#000")};--canvas:${mix(3, "#f8f9fb")};${lightNeutrals}--sh-3:0 2px 4px rgb(16 19 26 / 5%),0 26px 54px -22px ${mix(34, "transparent")}}`,
    `[data-theme="dark"] .surface-portal,.surface-portal[data-theme="dark"]{${names("acc", darkBrand)}${darkNeutrals}--sh-3:0 2px 6px rgb(0 0 0 / 40%),0 28px 56px -24px rgb(0 0 0 / 80%)}`,
  ].join("\n");
}

export function AccentTheme({ accent }: { accent: unknown }) {
  const css = accentCss(accent);
  return css ? <style dangerouslySetInnerHTML={{ __html: css }} /> : null;
}

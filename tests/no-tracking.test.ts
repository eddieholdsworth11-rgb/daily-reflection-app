import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

// Story 40: no analytics, tracking or telemetry libraries. Guards the direct
// dependencies against the common ones.
const TRACKING = [
  /analytics/i,
  /speed-insights/i,
  /telemetry/i,
  /^posthog/,
  /^mixpanel/,
  /^@segment\//,
  /^@amplitude\//,
  /^@sentry\//,
  /^react-ga/,
  /^@datadog\//,
  /^logrocket/,
  /^hotjar/,
  /^plausible/,
  /^@fullstory\//,
];

describe("privacy", () => {
  it("includes no analytics or tracking dependencies", () => {
    const pkg = JSON.parse(readFileSync("package.json", "utf8"));
    const deps = Object.keys({ ...pkg.dependencies, ...pkg.devDependencies });
    const found = deps.filter((d) => TRACKING.some((pattern) => pattern.test(d)));
    expect(found).toEqual([]);
  });
});

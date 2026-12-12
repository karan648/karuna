import { describe, expect, it } from "vitest";

import { api } from "./_generated/api";
import { fuzzGeo } from "@karuna/shared";
import { convexTest, modules } from "./test.setup";
import { convexTestWithAuth, signInAs } from "./test.setup";
import schema from "./schema";

const BENGALURU = { lat: 12.9716, lng: 77.5946 };

const BENCH_VIEWPORT = {
  ne: { lat: 13.05, lng: 77.68 },
  sw: { lat: 12.89, lng: 77.51 },
};

async function insertCase(
  t: ReturnType<typeof convexTest>,
  reporterId: string,
  overrides: Partial<Parameters<typeof buildCase>[0]> = {},
) {
  const base = buildCase({ reporterId, ...overrides });
  return await t.run(async (ctx) => ctx.db.insert("cases", base));
}

function buildCase(args: { reporterId: string; urgency?: "critical" | "low" }) {
  return {
    title: "Injured dog",
    description: "Limping near the market",
    species: "dog" as const,
    condition: "injured" as const,
    urgency: args.urgency ?? ("critical" as const),
    photoIds: [],
    geo: BENGALURU,
    geoFuzzed: fuzzGeo(BENGALURU),
    address: "Bengaluru, Karnataka",
    reporterId: args.reporterId as never,
    anonymous: false,
    caseCode: "KA-1001",
    status: "reported" as const,
  };
}

describe("fuzzGeo", () => {
  it("keeps the public point within the jitter radius", () => {
    const fuzzed = fuzzGeo(BENGALURU);
    expect(Math.abs(fuzzed.lat - BENGALURU.lat)).toBeLessThan(0.003);
    expect(Math.abs(fuzzed.lng - BENGALURU.lng)).toBeLessThan(0.003);
  });
});

describe("cases.inViewport", () => {
  it("returns only cases inside the bounding box", async () => {
    const t = convexTest(schema, modules);
    const reporterId = await t.run(async (ctx) =>
      ctx.db.insert("users", { name: "Reporter", handle: "reporter" }),
    );
    await insertCase(t, reporterId);

    const inside = await t.query(api.cases.inViewport, BENCH_VIEWPORT);
    const outside = await t.query(api.cases.inViewport, {
      ne: { lat: 19.15, lng: 72.98 },
      sw: { lat: 19.0, lng: 72.78 },
    });

    expect(inside.cases).toHaveLength(1);
    expect(outside.cases).toHaveLength(0);
  });

  it("filters by urgency", async () => {
    const t = convexTest(schema, modules);
    const reporterId = await t.run(async (ctx) =>
      ctx.db.insert("users", { name: "Reporter", handle: "reporter" }),
    );
    await insertCase(t, reporterId, { urgency: "critical" });

    const critical = await t.query(api.cases.inViewport, {
      ...BENCH_VIEWPORT,
      urgency: "critical",
    });
    const low = await t.query(api.cases.inViewport, {
      ...BENCH_VIEWPORT,
      urgency: "low",
    });

    expect(critical.cases).toHaveLength(1);
    expect(low.cases).toHaveLength(0);
  });

  it("hides exact coordinates from anonymous viewers", async () => {
    const t = convexTest(schema, modules);
    const reporterId = await t.run(async (ctx) =>
      ctx.db.insert("users", { name: "Reporter", handle: "reporter" }),
    );
    await insertCase(t, reporterId);

    const result = await t.query(api.cases.inViewport, BENCH_VIEWPORT);
    const [first] = result.cases;

    expect(first?.exactLocation).toBe(false);
    expect(first?.geo).not.toEqual(BENGALURU);
  });

  it("shows exact coordinates to the reporter", async () => {
    const { t, authComponent } = convexTestWithAuth();
    const reporterId = await t.run(async (ctx) =>
      ctx.db.insert("users", { name: "Reporter", handle: "reporter" }),
    );
    await insertCase(t, reporterId);

    const identity = await signInAs(t, authComponent, reporterId);
    const asReporter = t.withIdentity(identity);
    const result = await asReporter.query(api.cases.inViewport, BENCH_VIEWPORT);
    const [first] = result.cases;

    expect(first?.exactLocation).toBe(true);
    expect(first?.geo).toEqual(BENGALURU);
  });
});

describe("cases.create", () => {
  it("requires a signed-in user", async () => {
    const t = convexTest(schema, modules);

    await expect(
      t.mutation(api.cases.create, {
        title: "Injured dog",
        description: "Limping",
        species: "dog",
        condition: "injured",
        urgency: "critical",
        photoIds: [],
        geo: BENGALURU,
        address: "Bengaluru",
        anonymous: false,
      }),
    ).rejects.toThrow(/sign in/i);
  });

  it("rejects a report with no photos", async () => {
    const { t, authComponent } = convexTestWithAuth();
    const reporterId = await t.run(async (ctx) =>
      ctx.db.insert("users", { name: "Reporter", handle: "reporter" }),
    );
    const identity = await signInAs(t, authComponent, reporterId);
    const asReporter = t.withIdentity(identity);

    await expect(
      asReporter.mutation(api.cases.create, {
        title: "Injured dog",
        description: "Limping",
        species: "dog",
        condition: "injured",
        urgency: "critical",
        photoIds: [],
        geo: BENGALURU,
        address: "Bengaluru",
        anonymous: false,
      }),
    ).rejects.toThrow(/photo/i);
  });
});

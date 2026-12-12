import { describe, expect, it } from "vitest";

import { api } from "./_generated/api";
import type { Id } from "./_generated/dataModel";
import { fuzzGeo } from "@karuna/shared";
import { convexTestWithAuth, signInAs } from "./test.setup";

const GEO = { lat: 19.0607, lng: 72.8362 };

type TestCtx = ReturnType<typeof convexTestWithAuth>["t"];

async function seedUsers(t: TestCtx) {
  const reporterId = await t.run(async (ctx) =>
    ctx.db.insert("users", { name: "Reporter", handle: "reporter" }),
  );
  const helperId = await t.run(async (ctx) =>
    ctx.db.insert("users", { name: "Helper", handle: "helper" }),
  );
  const strangerId = await t.run(async (ctx) =>
    ctx.db.insert("users", { name: "Stranger", handle: "stranger" }),
  );
  return { reporterId, helperId, strangerId };
}

async function insertCase(
  t: TestCtx,
  reporterId: Id<"users">,
  overrides: Partial<{ status: "reported" | "on_site_care"; urgency: "critical" | "low" }> = {},
) {
  return await t.run(async (ctx) =>
    ctx.db.insert("cases", {
      title: "Injured dog near the market",
      description: "Limping badly on the front left leg.",
      species: "dog",
      condition: "injured",
      urgency: overrides.urgency ?? "critical",
      photoIds: [],
      geo: GEO,
      geoFuzzed: fuzzGeo(GEO),
      geoSource: "gps",
      address: "Bandra West, Mumbai",
      caseCode: "BW-1001",
      reporterId,
      anonymous: false,
      status: overrides.status ?? "reported",
      lastActivityAt: Date.now(),
    }),
  );
}

describe("caseContacts", () => {
  it("shows phone numbers only to viewers who can see the exact case", async () => {
    const { t, authComponent } = convexTestWithAuth();
    const { reporterId } = await seedUsers(t);
    const caseId = await insertCase(t, reporterId);

    const identity = await signInAs(t, authComponent, reporterId);
    const asReporter = t.withIdentity(identity);

    await asReporter.mutation(api.caseContacts.add, {
      caseId,
      kind: "unregistered",
      name: "Rohan",
      phone: "+919819033445",
      label: "Gate guard",
    });

    const anonymous = await t.query(api.caseContacts.listForCase, { caseId });
    expect(anonymous.canSeePhones).toBe(false);
    expect(anonymous.contacts[0]?.phone).toBeUndefined();

    const visible = await asReporter.query(api.caseContacts.listForCase, { caseId });
    expect(visible.canSeePhones).toBe(true);
    expect(visible.contacts[0]?.phone).toBe("+919819033445");
  });
});

describe("caseBookmarks", () => {
  it("toggles a bookmark and lists it for the owner", async () => {
    const { t, authComponent } = convexTestWithAuth();
    const { reporterId, helperId } = await seedUsers(t);
    const caseId = await insertCase(t, reporterId);

    const identity = await signInAs(t, authComponent, helperId);
    const asHelper = t.withIdentity(identity);

    const first = await asHelper.mutation(api.caseBookmarks.toggle, { caseId });
    expect(first.bookmarked).toBe(true);

    const mine = await asHelper.query(api.caseBookmarks.mine, {});
    expect(mine).toHaveLength(1);
    expect(mine[0]?._id).toBe(caseId);

    const second = await asHelper.mutation(api.caseBookmarks.toggle, { caseId });
    expect(second.bookmarked).toBe(false);
  });
});

describe("pledges", () => {
  it("records a pledge and totals it for the case", async () => {
    const { t, authComponent } = convexTestWithAuth();
    const { reporterId, helperId } = await seedUsers(t);
    const caseId = await insertCase(t, reporterId);

    const identity = await signInAs(t, authComponent, helperId);
    const asHelper = t.withIdentity(identity);

    await asHelper.mutation(api.pledges.create, { caseId, amountMinor: 250_000 });

    const summary = await asHelper.query(api.pledges.listForCase, { caseId });
    expect(summary?.totalMinor).toBe(250_000);
    expect(summary?.count).toBe(1);
    expect(summary?.mine?.amountMinor).toBe(250_000);
  });

  it("rejects a pledge below the minimum", async () => {
    const { t, authComponent } = convexTestWithAuth();
    const { reporterId, helperId } = await seedUsers(t);
    const caseId = await insertCase(t, reporterId);
    const identity = await signInAs(t, authComponent, helperId);
    const asHelper = t.withIdentity(identity);

    await expect(
      asHelper.mutation(api.pledges.create, { caseId, amountMinor: 50 }),
    ).rejects.toThrow(/between/i);
  });
});

describe("community", () => {
  it("adds a case comment and toggles a like", async () => {
    const { t, authComponent } = convexTestWithAuth();
    const { reporterId, helperId } = await seedUsers(t);
    const caseId = await insertCase(t, reporterId);

    const identity = await signInAs(t, authComponent, helperId);
    const asHelper = t.withIdentity(identity);

    const commentId = await asHelper.mutation(api.community.addComment, {
      targetType: "case",
      targetId: caseId,
      body: "On my way with a carrier.",
    });

    const before = await asHelper.query(api.community.listComments, {
      targetType: "case",
      targetId: caseId,
    });
    expect(before).toHaveLength(1);
    expect(before[0]?.likedByMe).toBe(false);

    const reaction = await asHelper.mutation(api.community.toggleReaction, {
      targetType: "comment",
      targetId: commentId,
    });
    expect(reaction.reacted).toBe(true);
    expect(reaction.count).toBe(1);

    const after = await asHelper.query(api.community.listComments, {
      targetType: "case",
      targetId: caseId,
    });
    expect(after[0]?.likeCount).toBe(1);
    expect(after[0]?.likedByMe).toBe(true);
  });

  it("returns a feed filtered by kind", async () => {
    const { t, authComponent } = convexTestWithAuth();
    const { helperId } = await seedUsers(t);
    const identity = await signInAs(t, authComponent, helperId);
    const asHelper = t.withIdentity(identity);

    await asHelper.mutation(api.community.createPost, {
      kind: "community",
      body: "Free anti-rabies drive this Sunday at Carter Road.",
    });
    await asHelper.mutation(api.community.createPost, {
      kind: "announcement",
      body: "Shelter intake paused for the weekend.",
    });

    const community = await t.query(api.community.feed, { kind: "community" });
    expect(community).toHaveLength(1);
    expect(community[0]?.body).toContain("anti-rabies");

    const all = await t.query(api.community.feed, {});
    expect(all.length).toBe(2);
  });
});

describe("caseUpdates", () => {
  it("rejects updates from users who do not manage the case", async () => {
    const { t, authComponent } = convexTestWithAuth();
    const { reporterId, strangerId } = await seedUsers(t);
    const caseId = await insertCase(t, reporterId);

    const identity = await signInAs(t, authComponent, strangerId);
    const asStranger = t.withIdentity(identity);

    await expect(
      asStranger.mutation(api.caseUpdates.add, {
        caseId,
        kind: "note",
        body: "I am not part of this case.",
      }),
    ).rejects.toThrow(/cannot update/i);
  });
});

describe("events", () => {
  it("creates and lists an upcoming event", async () => {
    const { t, authComponent } = convexTestWithAuth();
    const { helperId } = await seedUsers(t);
    const identity = await signInAs(t, authComponent, helperId);
    const asHelper = t.withIdentity(identity);

    await asHelper.mutation(api.events.create, {
      title: "Free anti-rabies vaccination drive",
      description: "All community feeders welcome.",
      kind: "vaccination_drive",
      venue: "Carter Road promenade",
      startsAt: Date.now() + 60 * 60 * 1000,
    });

    const events = await t.query(api.events.list, {});
    expect(events).toHaveLength(1);
    expect(events[0]?.title).toContain("anti-rabies");
  });
});

describe("users onboarding", () => {
  it("stores the account type, area, and phone", async () => {
    const { t, authComponent } = convexTestWithAuth();
    const { helperId } = await seedUsers(t);
    const identity = await signInAs(t, authComponent, helperId);
    const asHelper = t.withIdentity(identity);

    await asHelper.mutation(api.users.completeOnboarding, {
      name: "Aarav Sharma",
      locale: "en",
      accountType: "individual",
      phone: "+919820155432",
    });

    const me = await asHelper.query(api.users.me, {});
    expect(me?.name).toBe("Aarav Sharma");
    expect(me?.accountType).toBe("individual");
    expect(me?.phone).toBe("+919820155432");
    expect(me?.onboardedAt).toBeGreaterThan(0);
  });
});

describe("search", () => {
  it("finds a case by title", async () => {
    const { t } = convexTestWithAuth();
    const { reporterId } = await seedUsers(t);
    await insertCase(t, reporterId);

    const results = await t.query(api.search.global, { term: "injured dog" });
    expect(results.cases).toHaveLength(1);
    expect(results.cases[0]?.caseCode).toBe("BW-1001");
  });
});

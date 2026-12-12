import { ConvexError, v } from "convex/values";

import { mutation, query } from "./_generated/server";
import { getCurrentUser, requireOrgRole, requireStaff, requireUser } from "./lib/authz";
import { geoPoint, orgKind, orgRole } from "./lib/validators";
import { distanceKm, isActiveCase } from "@karuna/shared";

export const list = query({
  args: { cityId: v.optional(v.id("cities")) },
  handler: async (ctx, { cityId }) => {
    const orgs = await ctx.db.query("organizations").collect();
    const filtered = cityId
      ? orgs.filter((o) => o.cityIds.includes(cityId))
      : orgs;

    return await Promise.all(
      filtered.map(async (org) => ({
        _id: org._id,
        name: org.name,
        slug: org.slug,
        kind: org.kind,
        about: org.about,
        logoId: org.logoId,
        verified: org.verifiedAt !== undefined,
      })),
    );
  },
});

export const getBySlug = query({
  args: { slug: v.string() },
  handler: async (ctx, { slug }) => {
    const org = await ctx.db
      .query("organizations")
      .withIndex("by_slug", (q) => q.eq("slug", slug))
      .unique();

    if (org === null) return null;

    const cities = await Promise.all(org.cityIds.map((id) => ctx.db.get(id)));
    const areas = await Promise.all((org.areaIds ?? []).map((id) => ctx.db.get(id)));
    const members = await ctx.db
      .query("orgMembers")
      .withIndex("by_org", (q) => q.eq("orgId", org._id))
      .collect();

    return {
      ...org,
      verified: org.verifiedAt !== undefined,
      cities: cities.filter((c) => c !== null),
      areas: areas.filter((a) => a !== null),
      memberCount: members.filter((m) => m.status === "active").length,
    };
  },
});

export const register = mutation({
  args: {
    name: v.string(),
    slug: v.string(),
    kind: orgKind,
    about: v.string(),
    contact: v.string(),
    website: v.optional(v.string()),
    cityIds: v.array(v.id("cities")),
    areaIds: v.optional(v.array(v.id("areas"))),
    address: v.optional(v.string()),
    geo: v.optional(geoPoint),
  },
  handler: async (ctx, args) => {
    const user = await requireUser(ctx);

    for (const cityId of args.cityIds) {
      if ((await ctx.db.get(cityId)) === null) {
        throw new ConvexError({ code: "NOT_FOUND", message: "City not found." });
      }
    }
    for (const areaId of args.areaIds ?? []) {
      if ((await ctx.db.get(areaId)) === null) {
        throw new ConvexError({ code: "NOT_FOUND", message: "Area not found." });
      }
    }

    const slug = args.slug
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "")
      .slice(0, 60);

    if (slug.length < 3) {
      throw new ConvexError({ code: "INVALID", message: "Pick a longer slug." });
    }

    const existing = await ctx.db
      .query("organizations")
      .withIndex("by_slug", (q) => q.eq("slug", slug))
      .unique();
    if (existing !== null) {
      throw new ConvexError({ code: "SLUG_TAKEN", message: "That slug is already in use." });
    }

    const orgId = await ctx.db.insert("organizations", {
      name: args.name.trim().slice(0, 120),
      slug,
      kind: args.kind,
      about: args.about.trim().slice(0, 2000),
      contact: args.contact.trim().slice(0, 200),
      website: args.website?.trim(),
      cityIds: args.cityIds,
      areaIds: args.areaIds,
      address: args.address?.trim().slice(0, 240),
      geo: args.geo,
      createdBy: user._id,
    });

    await ctx.db.insert("orgMembers", {
      orgId,
      userId: user._id,
      role: "owner",
      status: "active",
    });

    return orgId;
  },
});

export const verify = mutation({
  args: { orgId: v.id("organizations"), approved: v.boolean() },
  handler: async (ctx, args) => {
    const staff = await requireStaff(ctx);
    const org = await ctx.db.get(args.orgId);
    if (org === null) {
      throw new ConvexError({ code: "NOT_FOUND", message: "Organization not found." });
    }

    if (args.approved) {
      await ctx.db.patch(args.orgId, { verifiedAt: Date.now() });
    } else {
      await ctx.db.delete(args.orgId);
    }

    await ctx.db.insert("moderationActions", {
      actorId: staff._id,
      action: args.approved ? "verify_org" : "reject_org",
      targetType: "org",
      targetId: args.orgId,
    });
  },
});

export const members = query({
  args: { orgId: v.id("organizations") },
  handler: async (ctx, { orgId }) => {
    await requireOrgRole(ctx, orgId, ["owner", "admin", "responder", "member"]);

    const rows = await ctx.db
      .query("orgMembers")
      .withIndex("by_org", (q) => q.eq("orgId", orgId))
      .collect();

    return await Promise.all(
      rows.map(async (row) => {
        const user = await ctx.db.get(row.userId);
        return {
          _id: row._id,
          role: row.role,
          status: row.status,
          user: { _id: user?._id, name: user?.name, handle: user?.handle, image: user?.image },
        };
      }),
    );
  },
});

export const changeMemberRole = mutation({
  args: {
    orgId: v.id("organizations"),
    userId: v.id("users"),
    role: orgRole,
  },
  handler: async (ctx, args) => {
    await requireOrgRole(ctx, args.orgId, ["owner", "admin"]);

    const membership = await ctx.db
      .query("orgMembers")
      .withIndex("by_org_and_user", (q) =>
        q.eq("orgId", args.orgId).eq("userId", args.userId),
      )
      .unique();

    if (membership === null) {
      throw new ConvexError({ code: "NOT_FOUND", message: "Not a member." });
    }

    await ctx.db.patch(membership._id, { role: args.role });
  },
});

/** The queue an organization works from. */
export const openCases = query({
  args: { orgId: v.id("organizations") },
  handler: async (ctx, { orgId }) => {
    await requireOrgRole(ctx, orgId, ["owner", "admin", "responder", "member"]);

    const assigned = await ctx.db
      .query("cases")
      .withIndex("by_assignedOrg", (q) => q.eq("assignedOrgId", orgId))
      .collect();

    const org = await ctx.db.get(orgId);
    const cityIds = new Set(org?.cityIds.map(String) ?? []);

    const unassigned = (await ctx.db.query("cases").collect()).filter(
      (c) =>
        isActiveCase(c.status) &&
        (c.cityId === undefined || cityIds.has(String(c.cityId))),
    );

    return { assigned, unassigned };
  },
});

export const mine = query({
  args: {},
  handler: async (ctx) => {
    const user = await getCurrentUser(ctx);
    if (user === null) return [];

    const rows = await ctx.db
      .query("orgMembers")
      .withIndex("by_user", (q) => q.eq("userId", user._id))
      .collect();

    const orgs = await Promise.all(rows.map((row) => ctx.db.get(row.orgId)));

    return orgs
      .filter((org) => org !== null)
      .map((org) => ({
        _id: org._id,
        name: org.name,
        slug: org.slug,
        kind: org.kind,
        verified: org.verifiedAt !== undefined,
      }));
  },
});

/** Verified shelters/clinics with a pin, nearest first, for the case-log distance rows. */
export const nearbyShelters = query({
  args: { geo: geoPoint, limit: v.optional(v.number()) },
  handler: async (ctx, args) => {
    const limit = Math.min(args.limit ?? 5, 20);
    const orgs = (await ctx.db.query("organizations").collect()).filter(
      (org) => org.verifiedAt !== undefined && org.geo !== undefined,
    );

    return orgs
      .map((org) => ({
        _id: org._id,
        name: org.name,
        slug: org.slug,
        kind: org.kind,
        address: org.address,
        geo: org.geo!,
        distanceKm: distanceKm(args.geo, org.geo!),
      }))
      .sort((a, b) => a.distanceKm - b.distanceKm)
      .slice(0, limit);
  },
});

import { ConvexError, v } from "convex/values";

import type { Doc } from "./_generated/dataModel";
import { mutation, query } from "./_generated/server";
import { requireOrgRole, requireUser } from "./lib/authz";
import { rateLimiter } from "./lib/rateLimits";
import { eventKind, geoPoint } from "./lib/validators";

async function orgSummary(ctx: Parameters<typeof requireUser>[0], orgId?: Doc<"events">["orgId"]) {
  if (orgId === undefined) return null;
  const org = await ctx.db.get(orgId);
  if (org === null) return null;
  return {
    _id: org._id,
    name: org.name,
    slug: org.slug,
    kind: org.kind,
    verified: org.verifiedAt !== undefined,
  };
}

export const list = query({
  args: {
    areaId: v.optional(v.id("areas")),
    cityId: v.optional(v.id("cities")),
    from: v.optional(v.number()),
    limit: v.optional(v.number()),
  },
  handler: async (ctx, args) => {
    const from = args.from ?? Date.now() - 60 * 60 * 1000;
    const limit = Math.min(args.limit ?? 30, 100);

    let rows: Doc<"events">[];
    if (args.areaId !== undefined) {
      rows = await ctx.db
        .query("events")
        .withIndex("by_area_and_startsAt", (q) =>
          q.eq("areaId", args.areaId!).gte("startsAt", from),
        )
        .order("asc")
        .take(limit);
    } else if (args.cityId !== undefined) {
      rows = await ctx.db
        .query("events")
        .withIndex("by_city_and_startsAt", (q) =>
          q.eq("cityId", args.cityId!).gte("startsAt", from),
        )
        .order("asc")
        .take(limit);
    } else {
      rows = (await ctx.db.query("events").collect())
        .filter((event) => event.startsAt >= from)
        .sort((a, b) => a.startsAt - b.startsAt)
        .slice(0, limit);
    }

    return await Promise.all(
      rows
        .filter((event) => event.publishedAt !== undefined)
        .map(async (event) => ({
          ...event,
          org: await orgSummary(ctx, event.orgId),
        })),
    );
  },
});

export const getById = query({
  args: { eventId: v.id("events") },
  handler: async (ctx, { eventId }) => {
    const event = await ctx.db.get(eventId);
    if (event === null) return null;

    const [author, area, city] = await Promise.all([
      ctx.db.get(event.authorId),
      event.areaId ? ctx.db.get(event.areaId) : Promise.resolve(null),
      event.cityId ? ctx.db.get(event.cityId) : Promise.resolve(null),
    ]);

    return {
      ...event,
      org: await orgSummary(ctx, event.orgId),
      author: {
        _id: author?._id,
        name: author?.name,
        handle: author?.handle,
        image: author?.image,
      },
      area,
      city,
    };
  },
});

export const create = mutation({
  args: {
    title: v.string(),
    description: v.string(),
    kind: eventKind,
    orgId: v.optional(v.id("organizations")),
    areaId: v.optional(v.id("areas")),
    cityId: v.optional(v.id("cities")),
    venue: v.string(),
    geo: v.optional(geoPoint),
    startsAt: v.number(),
    endsAt: v.optional(v.number()),
    photoIds: v.optional(v.array(v.id("_storage"))),
  },
  handler: async (ctx, args) => {
    const user = await requireUser(ctx);

    if (args.orgId !== undefined) {
      await requireOrgRole(ctx, args.orgId, ["owner", "admin", "responder"]);
    }

    const { ok } = await rateLimiter.limit(ctx, "eventCreate", { key: user._id });
    if (!ok) {
      throw new ConvexError({ code: "RATE_LIMITED", message: "Too many events. Slow down." });
    }

    if (args.title.trim().length < 3) {
      throw new ConvexError({ code: "INVALID", message: "Give the event a title." });
    }
    if (args.venue.trim().length < 2) {
      throw new ConvexError({ code: "INVALID", message: "Add a venue." });
    }
    if (args.endsAt !== undefined && args.endsAt <= args.startsAt) {
      throw new ConvexError({ code: "INVALID", message: "The end time must be after the start." });
    }
    if (args.areaId !== undefined && (await ctx.db.get(args.areaId)) === null) {
      throw new ConvexError({ code: "NOT_FOUND", message: "Area not found." });
    }
    if (args.cityId !== undefined && (await ctx.db.get(args.cityId)) === null) {
      throw new ConvexError({ code: "NOT_FOUND", message: "City not found." });
    }

    return await ctx.db.insert("events", {
      title: args.title.trim().slice(0, 120),
      description: args.description.trim().slice(0, 2000),
      kind: args.kind,
      orgId: args.orgId,
      authorId: user._id,
      areaId: args.areaId,
      cityId: args.cityId,
      venue: args.venue.trim().slice(0, 200),
      geo: args.geo,
      startsAt: args.startsAt,
      endsAt: args.endsAt,
      photoIds: args.photoIds,
      publishedAt: Date.now(),
    });
  },
});

export const update = mutation({
  args: {
    eventId: v.id("events"),
    title: v.optional(v.string()),
    description: v.optional(v.string()),
    kind: v.optional(eventKind),
    venue: v.optional(v.string()),
    areaId: v.optional(v.id("areas")),
    cityId: v.optional(v.id("cities")),
    geo: v.optional(geoPoint),
    startsAt: v.optional(v.number()),
    endsAt: v.optional(v.number()),
    photoIds: v.optional(v.array(v.id("_storage"))),
  },
  handler: async (ctx, args) => {
    const user = await requireUser(ctx);
    const event = await ctx.db.get(args.eventId);
    if (event === null) {
      throw new ConvexError({ code: "NOT_FOUND", message: "Event not found." });
    }

    const isAuthor = event.authorId === user._id;
    const isStaff = user.role === "moderator" || user.role === "admin";
    let isOrgManager = false;
    if (event.orgId !== undefined) {
      const membership = await ctx.db
        .query("orgMembers")
        .withIndex("by_org_and_user", (q) =>
          q.eq("orgId", event.orgId!).eq("userId", user._id),
        )
        .unique();
      isOrgManager =
        membership !== null &&
        membership.status === "active" &&
        (membership.role === "owner" || membership.role === "admin");
    }

    if (!isAuthor && !isStaff && !isOrgManager) {
      throw new ConvexError({ code: "FORBIDDEN", message: "You cannot edit this event." });
    }

    const startsAt = args.startsAt ?? event.startsAt;
    const endsAt = args.endsAt ?? event.endsAt;
    if (endsAt !== undefined && endsAt <= startsAt) {
      throw new ConvexError({ code: "INVALID", message: "The end time must be after the start." });
    }

    const patch: {
      title?: string;
      description?: string;
      kind?: Doc<"events">["kind"];
      venue?: string;
      areaId?: Doc<"events">["areaId"];
      cityId?: Doc<"events">["cityId"];
      geo?: Doc<"events">["geo"];
      startsAt?: number;
      endsAt?: number;
      photoIds?: Doc<"events">["photoIds"];
    } = {};

    if (args.title !== undefined) patch.title = args.title.trim().slice(0, 120);
    if (args.description !== undefined) {
      patch.description = args.description.trim().slice(0, 2000);
    }
    if (args.kind !== undefined) patch.kind = args.kind;
    if (args.venue !== undefined) patch.venue = args.venue.trim().slice(0, 200);
    if (args.areaId !== undefined) patch.areaId = args.areaId;
    if (args.cityId !== undefined) patch.cityId = args.cityId;
    if (args.geo !== undefined) patch.geo = args.geo;
    if (args.startsAt !== undefined) patch.startsAt = args.startsAt;
    if (args.endsAt !== undefined) patch.endsAt = args.endsAt;
    if (args.photoIds !== undefined) patch.photoIds = args.photoIds;

    if (Object.keys(patch).length > 0) await ctx.db.patch(args.eventId, patch);
  },
});

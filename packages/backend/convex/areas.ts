import { ConvexError, v } from "convex/values";

import { mutation, query } from "./_generated/server";
import { requireStaff } from "./lib/authz";
import { geoPoint } from "./lib/validators";
import { distanceKm } from "@karuna/shared";

function normalizeSlug(value: string): string {
  return value
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 60);
}

export const list = query({
  args: {
    cityId: v.optional(v.id("cities")),
    includeInactive: v.optional(v.boolean()),
  },
  handler: async (ctx, args) => {
    if (args.includeInactive) await requireStaff(ctx);

    const rows =
      args.cityId === undefined
        ? await ctx.db.query("areas").collect()
        : await ctx.db
            .query("areas")
            .withIndex("by_city", (q) => q.eq("cityId", args.cityId!))
            .collect();

    return rows
      .filter((area) => args.includeInactive || area.active)
      .sort((a, b) => a.name.localeCompare(b.name));
  },
});

export const bySlug = query({
  args: { slug: v.string() },
  handler: async (ctx, { slug }) => {
    return await ctx.db
      .query("areas")
      .withIndex("by_slug", (q) => q.eq("slug", slug))
      .unique();
  },
});

export const nearest = query({
  args: { geo: geoPoint },
  handler: async (ctx, { geo }) => {
    const areas = (await ctx.db.query("areas").collect()).filter((area) => area.active);

    let best: { area: (typeof areas)[number]; distance: number } | null = null;
    for (const area of areas) {
      const distance = distanceKm(geo, area.center);
      if (best === null || distance < best.distance) best = { area, distance };
    }

    if (best === null) return null;
    return {
      ...best.area,
      distanceKm: best.distance,
      withinArea: best.distance <= best.area.radiusKm,
    };
  },
});

export const create = mutation({
  args: {
    name: v.string(),
    slug: v.string(),
    cityId: v.id("cities"),
    center: geoPoint,
    radiusKm: v.number(),
    active: v.optional(v.boolean()),
  },
  handler: async (ctx, args) => {
    await requireStaff(ctx);

    const name = args.name.trim().slice(0, 80);
    const slug = normalizeSlug(args.slug);
    if (name.length < 2) {
      throw new ConvexError({ code: "INVALID", message: "Give the area a name." });
    }
    if (slug.length < 3) {
      throw new ConvexError({ code: "INVALID", message: "Pick a longer slug." });
    }
    if (args.radiusKm < 0.5 || args.radiusKm > 50) {
      throw new ConvexError({ code: "INVALID", message: "Radius must be 0.5–50 km." });
    }

    const city = await ctx.db.get(args.cityId);
    if (city === null) {
      throw new ConvexError({ code: "NOT_FOUND", message: "City not found." });
    }

    const existing = await ctx.db
      .query("areas")
      .withIndex("by_slug", (q) => q.eq("slug", slug))
      .unique();
    if (existing !== null) {
      throw new ConvexError({ code: "SLUG_TAKEN", message: "That slug is already in use." });
    }

    return await ctx.db.insert("areas", {
      name,
      slug,
      cityId: args.cityId,
      center: args.center,
      radiusKm: args.radiusKm,
      active: args.active ?? true,
    });
  },
});

export const update = mutation({
  args: {
    areaId: v.id("areas"),
    name: v.optional(v.string()),
    slug: v.optional(v.string()),
    center: v.optional(geoPoint),
    radiusKm: v.optional(v.number()),
    active: v.optional(v.boolean()),
  },
  handler: async (ctx, args) => {
    await requireStaff(ctx);

    const area = await ctx.db.get(args.areaId);
    if (area === null) {
      throw new ConvexError({ code: "NOT_FOUND", message: "Area not found." });
    }

    const patch: {
      name?: string;
      slug?: string;
      center?: { lat: number; lng: number };
      radiusKm?: number;
      active?: boolean;
    } = {};

    if (args.name !== undefined) {
      const name = args.name.trim().slice(0, 80);
      if (name.length < 2) {
        throw new ConvexError({ code: "INVALID", message: "Give the area a name." });
      }
      patch.name = name;
    }

    if (args.slug !== undefined) {
      const slug = normalizeSlug(args.slug);
      if (slug.length < 3) {
        throw new ConvexError({ code: "INVALID", message: "Pick a longer slug." });
      }
      const existing = await ctx.db
        .query("areas")
        .withIndex("by_slug", (q) => q.eq("slug", slug))
        .unique();
      if (existing !== null && existing._id !== args.areaId) {
        throw new ConvexError({ code: "SLUG_TAKEN", message: "That slug is already in use." });
      }
      patch.slug = slug;
    }

    if (args.center !== undefined) patch.center = args.center;

    if (args.radiusKm !== undefined) {
      if (args.radiusKm < 0.5 || args.radiusKm > 50) {
        throw new ConvexError({ code: "INVALID", message: "Radius must be 0.5–50 km." });
      }
      patch.radiusKm = args.radiusKm;
    }

    if (args.active !== undefined) patch.active = args.active;

    if (Object.keys(patch).length > 0) await ctx.db.patch(args.areaId, patch);
  },
});

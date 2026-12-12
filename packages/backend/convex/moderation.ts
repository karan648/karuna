import { ConvexError, v } from "convex/values";

import { mutation, query } from "./_generated/server";
import { requireStaff, requireUser } from "./lib/authz";
import { rateLimiter } from "./lib/rateLimits";
import { targetType } from "./lib/validators";

export const report = mutation({
  args: {
    targetType,
    targetId: v.string(),
    reason: v.string(),
    detail: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    const user = await requireUser(ctx);

    const { ok } = await rateLimiter.limit(ctx, "contentReport", { key: user._id });
    if (!ok) {
      throw new ConvexError({
        code: "RATE_LIMITED",
        message: "You have sent a lot of reports. Please wait before sending more.",
      });
    }

    return await ctx.db.insert("contentReports", {
      targetType: args.targetType,
      targetId: args.targetId,
      reporterId: user._id,
      reason: args.reason.trim().slice(0, 120),
      detail: args.detail?.trim().slice(0, 1000),
      status: "open",
    });
  },
});

export const queue = query({
  args: {},
  handler: async (ctx) => {
    await requireStaff(ctx);

    const reports = await ctx.db
      .query("contentReports")
      .withIndex("by_status", (q) => q.eq("status", "open"))
      .order("desc")
      .collect();

    return await Promise.all(
      reports.map(async (report) => {
        const reporter = await ctx.db.get(report.reporterId);
        return {
          ...report,
          reporter: { name: reporter?.name, handle: reporter?.handle },
        };
      }),
    );
  },
});

export const resolve = mutation({
  args: {
    reportId: v.id("contentReports"),
    outcome: v.union(v.literal("actioned"), v.literal("dismissed")),
    note: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    const staff = await requireStaff(ctx);
    const report = await ctx.db.get(args.reportId);
    if (report === null) {
      throw new ConvexError({ code: "NOT_FOUND", message: "Report not found." });
    }

    await ctx.db.patch(args.reportId, {
      status: args.outcome,
      handledBy: staff._id,
    });

    await ctx.db.insert("moderationActions", {
      actorId: staff._id,
      action: args.outcome,
      targetType: report.targetType,
      targetId: report.targetId,
      note: args.note,
    });
  },
});

export const pendingOrganizations = query({
  args: {},
  handler: async (ctx) => {
    await requireStaff(ctx);
    const orgs = await ctx.db.query("organizations").collect();
    return orgs
      .filter((org) => org.verifiedAt === undefined)
      .map((org) => ({
        _id: org._id,
        name: org.name,
        slug: org.slug,
        kind: org.kind,
        about: org.about,
        contact: org.contact,
      }));
  },
});

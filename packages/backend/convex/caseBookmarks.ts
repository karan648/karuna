import { ConvexError, v } from "convex/values";

import { mutation, query } from "./_generated/server";
import { canSeeExactLocation, getCurrentUser, requireUser } from "./lib/authz";
import { toPublicCase } from "./lib/caseIndex";
import { rateLimiter } from "./lib/rateLimits";

export const toggle = mutation({
  args: { caseId: v.id("cases") },
  handler: async (ctx, { caseId }) => {
    const user = await requireUser(ctx);
    const caseDoc = await ctx.db.get(caseId);
    if (caseDoc === null) {
      throw new ConvexError({ code: "NOT_FOUND", message: "Case not found." });
    }

    const { ok } = await rateLimiter.limit(ctx, "bookmarkToggle", { key: user._id });
    if (!ok) {
      throw new ConvexError({ code: "RATE_LIMITED", message: "Too many changes. Slow down." });
    }

    const existing = await ctx.db
      .query("caseBookmarks")
      .withIndex("by_case_and_user", (q) =>
        q.eq("caseId", caseId).eq("userId", user._id),
      )
      .unique();

    if (existing !== null) {
      await ctx.db.delete(existing._id);
      return { bookmarked: false };
    }

    await ctx.db.insert("caseBookmarks", { caseId, userId: user._id });
    return { bookmarked: true };
  },
});

export const mine = query({
  args: {},
  handler: async (ctx) => {
    const user = await getCurrentUser(ctx);
    if (user === null) return [];

    const bookmarks = await ctx.db
      .query("caseBookmarks")
      .withIndex("by_user", (q) => q.eq("userId", user._id))
      .order("desc")
      .take(100);

    const rows = await Promise.all(
      bookmarks.map(async (bookmark) => {
        const caseDoc = await ctx.db.get(bookmark.caseId);
        if (caseDoc === null) return null;
        const exact = await canSeeExactLocation(ctx, caseDoc, user);
        return {
          ...toPublicCase(caseDoc, exact),
          bookmarkedAt: bookmark._creationTime,
        };
      }),
    );

    return rows.filter((row): row is NonNullable<typeof row> => row !== null);
  },
});

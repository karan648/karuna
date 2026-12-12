import { ConvexError, v } from "convex/values";

import { mutation, query } from "./_generated/server";
import { getCurrentUser, requireUser } from "./lib/authz";
import { pushNotifications } from "./lib/push";
import { geoPoint, notificationCategory, urgency } from "./lib/validators";

/**
 * The user's notification area. Kept separate from push delivery so the inbox
 * works even when the app has no push permission.
 */
export const inbox = query({
  args: {
    category: v.optional(notificationCategory),
    limit: v.optional(v.number()),
  },
  handler: async (ctx, { category, limit }) => {
    const user = await getCurrentUser(ctx);
    if (user === null) return [];

    const take = Math.min(limit ?? 30, 100);

    return category === undefined
      ? await ctx.db
          .query("notifications")
          .withIndex("by_user", (q) => q.eq("userId", user._id))
          .order("desc")
          .take(take)
      : await ctx.db
          .query("notifications")
          .withIndex("by_user_and_category", (q) =>
            q.eq("userId", user._id).eq("category", category),
          )
          .order("desc")
          .take(take);
  },
});

export const unreadCount = query({
  args: { category: v.optional(notificationCategory) },
  handler: async (ctx, { category }) => {
    const user = await getCurrentUser(ctx);
    if (user === null) return 0;

    const rows =
      category === undefined
        ? await ctx.db
            .query("notifications")
            .withIndex("by_user", (q) => q.eq("userId", user._id))
            .collect()
        : await ctx.db
            .query("notifications")
            .withIndex("by_user_and_category", (q) =>
              q.eq("userId", user._id).eq("category", category),
            )
            .collect();

    return rows.filter((row) => row.readAt === undefined).length;
  },
});

export const markRead = mutation({
  args: { notificationId: v.id("notifications") },
  handler: async (ctx, { notificationId }) => {
    const user = await requireUser(ctx);
    const notification = await ctx.db.get(notificationId);
    if (notification === null) {
      throw new ConvexError({ code: "NOT_FOUND", message: "Notification not found." });
    }
    if (notification.userId !== user._id) {
      throw new ConvexError({ code: "FORBIDDEN", message: "This is not your notification." });
    }
    if (notification.readAt === undefined) {
      await ctx.db.patch(notificationId, { readAt: Date.now() });
    }
  },
});

export const markAllRead = mutation({
  args: { category: v.optional(notificationCategory) },
  handler: async (ctx, { category }) => {
    const user = await requireUser(ctx);

    const rows =
      category === undefined
        ? await ctx.db
            .query("notifications")
            .withIndex("by_user", (q) => q.eq("userId", user._id))
            .collect()
        : await ctx.db
            .query("notifications")
            .withIndex("by_user_and_category", (q) =>
              q.eq("userId", user._id).eq("category", category),
            )
            .collect();

    const unread = rows.filter((row) => row.readAt === undefined);
    await Promise.all(unread.map((row) => ctx.db.patch(row._id, { readAt: Date.now() })));
    return unread.length;
  },
});

export const registerPushToken = mutation({
  args: {
    token: v.string(),
    platform: v.union(v.literal("ios"), v.literal("android")),
  },
  handler: async (ctx, args) => {
    const user = await requireUser(ctx);

    const existing = await ctx.db
      .query("pushTokens")
      .withIndex("by_token", (q) => q.eq("token", args.token))
      .unique();

    if (existing !== null) {
      await ctx.db.patch(existing._id, {
        userId: user._id,
        platform: args.platform,
        lastSeenAt: Date.now(),
      });
      try {
        await pushNotifications.recordToken(ctx, {
          userId: user._id,
          pushToken: args.token,
        });
      } catch {
        // The local token row still lets the inbox work without Expo.
      }
      return existing._id;
    }

    const tokenId = await ctx.db.insert("pushTokens", {
      userId: user._id,
      token: args.token,
      platform: args.platform,
      lastSeenAt: Date.now(),
    });

    try {
      await pushNotifications.recordToken(ctx, {
        userId: user._id,
        pushToken: args.token,
      });
    } catch {
      // The local token row still lets the inbox work without Expo.
    }

    return tokenId;
  },
});

export const myAlertSubscription = query({
  args: {},
  handler: async (ctx) => {
    const user = await getCurrentUser(ctx);
    if (user === null) return null;

    return await ctx.db
      .query("alertSubscriptions")
      .withIndex("by_user", (q) => q.eq("userId", user._id))
      .first();
  },
});

export const setAlertSubscription = mutation({
  args: {
    areaId: v.optional(v.id("areas")),
    center: geoPoint,
    radiusKm: v.number(),
    minUrgency: urgency,
    push: v.boolean(),
    email: v.boolean(),
  },
  handler: async (ctx, args) => {
    const user = await requireUser(ctx);

    if (args.areaId !== undefined && (await ctx.db.get(args.areaId)) === null) {
      throw new ConvexError({ code: "NOT_FOUND", message: "Area not found." });
    }

    const existing = await ctx.db
      .query("alertSubscriptions")
      .withIndex("by_user", (q) => q.eq("userId", user._id))
      .first();

    const payload = {
      areaId: args.areaId,
      center: args.center,
      radiusKm: Math.min(Math.max(args.radiusKm, 1), 50),
      minUrgency: args.minUrgency,
      channels: { push: args.push, email: args.email },
      active: true,
    };

    if (existing !== null) {
      await ctx.db.patch(existing._id, payload);
      return existing._id;
    }

    return await ctx.db.insert("alertSubscriptions", { userId: user._id, ...payload });
  },
});

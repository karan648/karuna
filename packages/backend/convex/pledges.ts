import { ConvexError, v } from "convex/values";

import { mutation, query } from "./_generated/server";
import { canManageCase, getCurrentUser, requireUser } from "./lib/authz";
import { rateLimiter } from "./lib/rateLimits";
import { enqueueUserNotification } from "./notifications";

const MIN_PLEDGE_MINOR = 10_000; // ₹100
const MAX_PLEDGE_MINOR = 10_000_000; // ₹1,00,000

function formatInr(amountMinor: number): string {
  return `₹${(amountMinor / 100).toLocaleString("en-IN")}`;
}

export const create = mutation({
  args: {
    caseId: v.id("cases"),
    amountMinor: v.number(),
    note: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    const user = await requireUser(ctx);
    const caseDoc = await ctx.db.get(args.caseId);
    if (caseDoc === null) {
      throw new ConvexError({ code: "NOT_FOUND", message: "Case not found." });
    }

    if (
      !Number.isInteger(args.amountMinor) ||
      args.amountMinor < MIN_PLEDGE_MINOR ||
      args.amountMinor > MAX_PLEDGE_MINOR
    ) {
      throw new ConvexError({
        code: "INVALID",
        message: "Pledges must be between ₹100 and ₹1,00,000.",
      });
    }

    const { ok } = await rateLimiter.limit(ctx, "pledgeCreate", { key: user._id });
    if (!ok) {
      throw new ConvexError({ code: "RATE_LIMITED", message: "Too many pledges. Slow down." });
    }

    const pledgeId = await ctx.db.insert("pledges", {
      caseId: args.caseId,
      userId: user._id,
      amountMinor: args.amountMinor,
      currency: "INR",
      status: "pledged",
      note: args.note?.trim().slice(0, 280),
    });

    await ctx.db.patch(args.caseId, { lastActivityAt: Date.now() });

    if (caseDoc.reporterId !== user._id) {
      await enqueueUserNotification(ctx, {
        userId: caseDoc.reporterId,
        category: "my_case",
        kind: "pledge",
        title: "New pledge on your case",
        body: `${user.name ?? "A community member"} pledged ${formatInr(args.amountMinor)} for "${caseDoc.title}".`,
        caseId: args.caseId,
        actorId: user._id,
        link: `/cases/${args.caseId}`,
      });
    }

    return pledgeId;
  },
});

export const cancel = mutation({
  args: { pledgeId: v.id("pledges") },
  handler: async (ctx, args) => {
    const user = await requireUser(ctx);
    const pledge = await ctx.db.get(args.pledgeId);
    if (pledge === null) {
      throw new ConvexError({ code: "NOT_FOUND", message: "Pledge not found." });
    }
    if (pledge.userId !== user._id) {
      throw new ConvexError({ code: "FORBIDDEN", message: "This is not your pledge." });
    }
    if (pledge.status !== "pledged") {
      throw new ConvexError({ code: "INVALID", message: "This pledge cannot be cancelled." });
    }

    await ctx.db.patch(args.pledgeId, { status: "cancelled" });
  },
});

export const listForCase = query({
  args: { caseId: v.id("cases") },
  handler: async (ctx, { caseId }) => {
    const caseDoc = await ctx.db.get(caseId);
    if (caseDoc === null) return null;

    const user = await getCurrentUser(ctx);
    const canManage = await canManageCase(ctx, caseDoc, user);

    const pledges = await ctx.db
      .query("pledges")
      .withIndex("by_case", (q) => q.eq("caseId", caseId))
      .collect();

    const active = pledges.filter((pledge) => pledge.status !== "cancelled");
    const totalMinor = active.reduce((sum, pledge) => sum + pledge.amountMinor, 0);
    const mine = user === null ? null : (pledges.find((pledge) => pledge.userId === user._id) ?? null);

    const detailed = canManage
      ? await Promise.all(
          active.map(async (pledge) => {
            const backer = await ctx.db.get(pledge.userId);
            return {
              ...pledge,
              backer: {
                _id: backer?._id,
                name: backer?.name,
                handle: backer?.handle,
                image: backer?.image,
              },
            };
          }),
        )
      : undefined;

    return { totalMinor, count: active.length, mine, pledges: detailed };
  },
});

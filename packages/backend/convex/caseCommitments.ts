import { ConvexError, v } from "convex/values";

import { mutation, query } from "./_generated/server";
import { getCurrentUser, requireUser } from "./lib/authz";
import { rateLimiter } from "./lib/rateLimits";
import { commitmentKind } from "./lib/validators";
import { enqueueUserNotification } from "./notifications";

export const offer = mutation({
  args: {
    caseId: v.id("cases"),
    kind: commitmentKind,
    note: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    const user = await requireUser(ctx);
    const caseDoc = await ctx.db.get(args.caseId);
    if (caseDoc === null) {
      throw new ConvexError({ code: "NOT_FOUND", message: "Case not found." });
    }

    const { ok, retryAfter } = await rateLimiter.limit(ctx, "commitmentCreate", {
      key: user._id,
    });
    if (!ok) {
      throw new ConvexError({
        code: "RATE_LIMITED",
        message: `Too many offers. Try again in ${Math.ceil((retryAfter ?? 0) / 60000)} minutes.`,
      });
    }

    const existing = await ctx.db
      .query("caseCommitments")
      .withIndex("by_case_and_user", (q) =>
        q.eq("caseId", args.caseId).eq("userId", user._id),
      )
      .first();

    if (existing !== null) {
      throw new ConvexError({
        code: "ALREADY_COMMITTED",
        message: "You have already offered to help with this case.",
      });
    }

    const commitmentId = await ctx.db.insert("caseCommitments", {
      caseId: args.caseId,
      userId: user._id,
      kind: args.kind,
      note: args.note?.trim().slice(0, 500),
      status: "offered",
    });

    await ctx.db.patch(args.caseId, { lastActivityAt: Date.now() });
    await ctx.db.insert("caseUpdates", {
      caseId: args.caseId,
      authorId: user._id,
      kind: "commitment",
      body: `${user.name ?? "A community member"} offered to help with ${args.kind.replace(/_/g, " ")}.`,
    });

    if (caseDoc.reporterId !== user._id) {
      await enqueueUserNotification(ctx, {
        userId: caseDoc.reporterId,
        category: "my_case",
        kind: "commitment_offered",
        title: "Someone offered to help",
        body: `${user.name ?? "A community member"} can help with "${caseDoc.title}".`,
        caseId: args.caseId,
        actorId: user._id,
        link: `/cases/${args.caseId}`,
      });
    }

    return commitmentId;
  },
});

export const respond = mutation({
  args: {
    commitmentId: v.id("caseCommitments"),
    status: v.union(
      v.literal("accepted"),
      v.literal("declined"),
      v.literal("fulfilled"),
    ),
  },
  handler: async (ctx, args) => {
    const user = await requireUser(ctx);
    const commitment = await ctx.db.get(args.commitmentId);
    if (commitment === null) {
      throw new ConvexError({ code: "NOT_FOUND", message: "Offer not found." });
    }

    const caseDoc = await ctx.db.get(commitment.caseId);
    if (caseDoc === null) {
      throw new ConvexError({ code: "NOT_FOUND", message: "Case not found." });
    }

    const isReporter = caseDoc.reporterId === user._id;
    let isOrgResponder = false;
    if (caseDoc.assignedOrgId !== undefined) {
      const membership = await ctx.db
        .query("orgMembers")
        .withIndex("by_org_and_user", (q) =>
          q.eq("orgId", caseDoc.assignedOrgId!).eq("userId", user._id),
        )
        .unique();
      isOrgResponder =
        membership !== null && membership.status === "active" && membership.role !== "member";
    }

    if (!isReporter && !isOrgResponder && user.role !== "admin" && user.role !== "moderator") {
      throw new ConvexError({
        code: "FORBIDDEN",
        message: "Only the reporter or assigned responders can answer an offer.",
      });
    }

    await ctx.db.patch(args.commitmentId, { status: args.status });

    await enqueueUserNotification(ctx, {
      userId: commitment.userId,
      category: "my_case",
      kind: "commitment_answered",
      title:
        args.status === "accepted"
          ? "Your offer was accepted"
          : args.status === "declined"
            ? "Your offer was declined"
            : "Offer marked as fulfilled",
      body: `Update on "${caseDoc.title}".`,
      caseId: caseDoc._id,
      actorId: user._id,
      link: `/cases/${caseDoc._id}`,
    });
  },
});

export const withdraw = mutation({
  args: { commitmentId: v.id("caseCommitments") },
  handler: async (ctx, args) => {
    const user = await requireUser(ctx);
    const commitment = await ctx.db.get(args.commitmentId);
    if (commitment === null) return;
    if (commitment.userId !== user._id) {
      throw new ConvexError({ code: "FORBIDDEN", message: "This is not your offer." });
    }
    if (commitment.status === "fulfilled") {
      throw new ConvexError({ code: "INVALID", message: "Fulfilled offers stay on record." });
    }
    await ctx.db.delete(args.commitmentId);
  },
});

export const listForCase = query({
  args: { caseId: v.id("cases") },
  handler: async (ctx, { caseId }) => {
    const user = await getCurrentUser(ctx);
    const commitments = await ctx.db
      .query("caseCommitments")
      .withIndex("by_case", (q) => q.eq("caseId", caseId))
      .collect();

    const caseDoc = await ctx.db.get(caseId);
    const viewerCanSeeIdentities =
      user !== null &&
      (caseDoc?.reporterId === user._id ||
        commitments.some((c) => c.userId === user._id) ||
        user.role === "moderator" ||
        user.role === "admin");

    return await Promise.all(
      commitments.map(async (commitment) => {
        const helper = await ctx.db.get(commitment.userId);
        return {
          _id: commitment._id,
          kind: commitment.kind,
          status: commitment.status,
          note: commitment.note,
          isMine: user !== null && commitment.userId === user._id,
          helper: viewerCanSeeIdentities
            ? { _id: helper?._id, name: helper?.name, handle: helper?.handle }
            : null,
        };
      }),
    );
  },
});

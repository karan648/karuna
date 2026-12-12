import { ConvexError, v } from "convex/values";

import type { Id } from "./_generated/dataModel";
import { mutation, query } from "./_generated/server";
import { requireCaseManager } from "./lib/authz";
import { rateLimiter } from "./lib/rateLimits";
import { caseUpdateEntryKind } from "./lib/validators";
import { enqueueUserNotification } from "./notifications";

export const add = mutation({
  args: {
    caseId: v.id("cases"),
    kind: caseUpdateEntryKind,
    body: v.optional(v.string()),
    photoIds: v.optional(v.array(v.id("_storage"))),
  },
  handler: async (ctx, args) => {
    const caseDoc = await ctx.db.get(args.caseId);
    if (caseDoc === null) {
      throw new ConvexError({ code: "NOT_FOUND", message: "Case not found." });
    }
    const user = await requireCaseManager(ctx, caseDoc);

    const { ok } = await rateLimiter.limit(ctx, "caseUpdate", { key: user._id });
    if (!ok) {
      throw new ConvexError({ code: "RATE_LIMITED", message: "Too many updates. Slow down." });
    }

    const hasBody = (args.body ?? "").trim().length > 0;
    const hasPhotos = (args.photoIds ?? []).length > 0;
    if (!hasBody && !hasPhotos) {
      throw new ConvexError({ code: "INVALID", message: "Add a note or a photo." });
    }

    const updateId = await ctx.db.insert("caseUpdates", {
      caseId: args.caseId,
      authorId: user._id,
      kind: args.kind,
      body: hasBody ? args.body!.trim().slice(0, 2000) : undefined,
      photoIds: hasPhotos ? args.photoIds : undefined,
    });

    const now = Date.now();
    await ctx.db.patch(args.caseId, { lastActivityAt: now });

    const recipients = new Set<Id<"users">>([caseDoc.reporterId]);
    if (caseDoc.assignedUserId !== undefined) recipients.add(caseDoc.assignedUserId);

    const contacts = await ctx.db
      .query("caseContacts")
      .withIndex("by_case", (q) => q.eq("caseId", args.caseId))
      .collect();

    for (const contact of contacts) {
      if (contact.notifyOnUpdate && contact.userId !== undefined) {
        recipients.add(contact.userId);
      }
    }
    recipients.delete(user._id);

    for (const userId of recipients) {
      await enqueueUserNotification(ctx, {
        userId,
        category: "my_case",
        kind: "update",
        title:
          args.kind === "photo"
            ? "New photo on your case"
            : "New update on your case",
        body: `${user.name ?? "A community member"} posted an update on "${caseDoc.title}".`,
        caseId: args.caseId,
        actorId: user._id,
        link: `/cases/${args.caseId}`,
      });
    }

    return updateId;
  },
});

export const listForCase = query({
  args: { caseId: v.id("cases"), limit: v.optional(v.number()) },
  handler: async (ctx, { caseId, limit }) => {
    const updates = await ctx.db
      .query("caseUpdates")
      .withIndex("by_case", (q) => q.eq("caseId", caseId))
      .order("desc")
      .take(Math.min(limit ?? 50, 100));

    return await Promise.all(
      updates.map(async (update) => {
        const author = await ctx.db.get(update.authorId);
        return {
          ...update,
          author: { _id: author?._id, name: author?.name, handle: author?.handle },
        };
      }),
    );
  },
});

import { ConvexError, v } from "convex/values";

import type { Doc, Id } from "./_generated/dataModel";
import { mutation, query } from "./_generated/server";
import {
  getCurrentUser,
  requireOrgRole,
  requireUser,
} from "./lib/authz";
import { rateLimiter } from "./lib/rateLimits";
import {
  locale,
  postCategory,
  postKind,
  reactionKind,
  species,
  targetType,
} from "./lib/validators";
import { enqueueUserNotification } from "./notifications";

async function assertTargetExists(
  ctx: Parameters<typeof getCurrentUser>[0],
  type: Doc<"comments">["targetType"],
  targetId: string,
) {
  switch (type) {
    case "case": {
      const target = await ctx.db.get(targetId as Id<"cases">);
      if (target === null) break;
      return target;
    }
    case "post": {
      const target = await ctx.db.get(targetId as Id<"posts">);
      if (target === null) break;
      return target;
    }
    case "tip": {
      const target = await ctx.db.get(targetId as Id<"tips">);
      if (target === null) break;
      return target;
    }
    case "animal": {
      const target = await ctx.db.get(targetId as Id<"animals">);
      if (target === null) break;
      return target;
    }
    case "org": {
      const target = await ctx.db.get(targetId as Id<"organizations">);
      if (target === null) break;
      return target;
    }
    case "user": {
      const target = await ctx.db.get(targetId as Id<"users">);
      if (target === null) break;
      return target;
    }
    case "comment": {
      const target = await ctx.db.get(targetId as Id<"comments">);
      if (target === null) break;
      return target;
    }
  }

  throw new ConvexError({ code: "NOT_FOUND", message: "Content not found." });
}

export const generateUploadUrl = mutation({
  args: {},
  handler: async (ctx) => {
    await requireUser(ctx);
    return await ctx.storage.generateUploadUrl();
  },
});

/** Resolves a stored photo id to a served URL. Storage ids are unguessable. */
export const photoUrl = query({
  args: { storageId: v.id("_storage") },
  handler: async (ctx, { storageId }) => {
    return await ctx.storage.getUrl(storageId);
  },
});

export const publishedTips = query({
  args: { species: v.optional(species), locale: v.optional(locale) },
  handler: async (ctx, args) => {
    const tips = await ctx.db.query("tips").collect();
    return tips.filter(
      (tip) =>
        tip.publishedAt !== undefined &&
        (args.species === undefined || tip.species === args.species) &&
        (args.locale === undefined || tip.locale === args.locale),
    );
  },
});

export const tipBySlug = query({
  args: { slug: v.string() },
  handler: async (ctx, { slug }) => {
    return await ctx.db
      .query("tips")
      .withIndex("by_slug", (q) => q.eq("slug", slug))
      .unique();
  },
});

export const createPost = mutation({
  args: {
    kind: postKind,
    category: v.optional(postCategory),
    body: v.string(),
    photoIds: v.optional(v.array(v.id("_storage"))),
    caseId: v.optional(v.id("cases")),
    animalId: v.optional(v.id("animals")),
    cityId: v.optional(v.id("cities")),
    areaId: v.optional(v.id("areas")),
    orgId: v.optional(v.id("organizations")),
  },
  handler: async (ctx, args) => {
    const user = await requireUser(ctx);

    const body = args.body.trim().slice(0, 5000);
    if (body.length < 2) {
      throw new ConvexError({ code: "INVALID", message: "Write something first." });
    }

    if (args.orgId !== undefined) {
      await requireOrgRole(ctx, args.orgId, ["owner", "admin", "responder"]);
    }

    let areaId = args.areaId;
    if (args.caseId !== undefined) {
      const caseDoc = await ctx.db.get(args.caseId);
      if (caseDoc === null) {
        throw new ConvexError({ code: "NOT_FOUND", message: "Case not found." });
      }
      areaId = areaId ?? caseDoc.areaId;
    }
    if (args.animalId !== undefined && (await ctx.db.get(args.animalId)) === null) {
      throw new ConvexError({ code: "NOT_FOUND", message: "Animal not found." });
    }
    if (areaId !== undefined && (await ctx.db.get(areaId)) === null) {
      throw new ConvexError({ code: "NOT_FOUND", message: "Area not found." });
    }
    if (args.cityId !== undefined && (await ctx.db.get(args.cityId)) === null) {
      throw new ConvexError({ code: "NOT_FOUND", message: "City not found." });
    }

    const { ok } = await rateLimiter.limit(ctx, "postCreate", { key: user._id });
    if (!ok) {
      throw new ConvexError({
        code: "RATE_LIMITED",
        message: "You have posted a lot recently. Please wait before posting again.",
      });
    }

    return await ctx.db.insert("posts", {
      authorId: user._id,
      orgId: args.orgId,
      kind: args.kind,
      category: args.category,
      body,
      photoIds: args.photoIds,
      caseId: args.caseId,
      animalId: args.animalId,
      cityId: args.cityId,
      areaId,
      likeCount: 0,
      commentCount: 0,
      visibility: "public",
    });
  },
});

export const feed = query({
  args: {
    areaId: v.optional(v.id("areas")),
    cityId: v.optional(v.id("cities")),
    kind: v.optional(postKind),
    filter: v.optional(
      v.union(
        v.literal("all"),
        v.literal("critical"),
        v.literal("resolutions"),
        v.literal("community"),
      ),
    ),
    limit: v.optional(v.number()),
  },
  handler: async (ctx, args) => {
    const limit = Math.min(args.limit ?? 30, 100);
    const fetchLimit = Math.min(
      args.filter === "critical" ? limit * 3 : limit,
      100,
    );

    const posts =
      args.areaId !== undefined
        ? await ctx.db
            .query("posts")
            .withIndex("by_area", (q) => q.eq("areaId", args.areaId!))
            .order("desc")
            .take(fetchLimit)
        : args.cityId !== undefined
          ? await ctx.db
              .query("posts")
              .withIndex("by_city", (q) => q.eq("cityId", args.cityId!))
              .order("desc")
              .take(fetchLimit)
          : await ctx.db.query("posts").order("desc").take(fetchLimit);

    const user = await getCurrentUser(ctx);

    const joined = await Promise.all(
      posts.map(async (post) => {
        const [author, org, caseDoc] = await Promise.all([
          ctx.db.get(post.authorId),
          post.orgId ? ctx.db.get(post.orgId) : Promise.resolve(null),
          post.caseId ? ctx.db.get(post.caseId) : Promise.resolve(null),
        ]);
        const reaction =
          user === null
            ? null
            : await ctx.db
                .query("reactions")
                .withIndex("by_user_and_target", (q) =>
                  q
                    .eq("userId", user._id)
                    .eq("targetType", "post")
                    .eq("targetId", post._id),
                )
                .unique();

        return {
          ...post,
          author: {
            _id: author?._id,
            name: author?.name,
            handle: author?.handle,
            image: author?.image,
          },
          org: org
            ? {
                _id: org._id,
                name: org.name,
                slug: org.slug,
                kind: org.kind,
                verified: org.verifiedAt !== undefined,
              }
            : null,
          case: caseDoc
            ? {
                _id: caseDoc._id,
                caseCode: caseDoc.caseCode,
                title: caseDoc.title,
                status: caseDoc.status,
                urgency: caseDoc.urgency,
                areaId: caseDoc.areaId,
              }
            : null,
          likedByMe: reaction !== null,
        };
      }),
    );

    const filtered = joined.filter((post) => {
      if (args.kind !== undefined && post.kind !== args.kind) return false;
      if (args.filter === "critical") return post.case?.urgency === "critical";
      if (args.filter === "resolutions") return post.kind === "resolution";
      if (args.filter === "community") return post.kind === "community";
      return true;
    });

    return filtered.slice(0, limit);
  },
});

export const addComment = mutation({
  args: {
    targetType,
    targetId: v.string(),
    body: v.string(),
    parentId: v.optional(v.id("comments")),
  },
  handler: async (ctx, args) => {
    const user = await requireUser(ctx);

    const body = args.body.trim().slice(0, 2000);
    if (body.length < 1) {
      throw new ConvexError({ code: "INVALID", message: "Write a comment first." });
    }

    const { ok } = await rateLimiter.limit(ctx, "commentCreate", { key: user._id });
    if (!ok) {
      throw new ConvexError({ code: "RATE_LIMITED", message: "Too many comments. Slow down." });
    }

    let caseDoc: Doc<"cases"> | null = null;
    let postDoc: Doc<"posts"> | null = null;

    if (args.targetType === "case") {
      caseDoc = await ctx.db.get(args.targetId as Id<"cases">);
      if (caseDoc === null) {
        throw new ConvexError({ code: "NOT_FOUND", message: "Case not found." });
      }
    } else if (args.targetType === "post") {
      postDoc = await ctx.db.get(args.targetId as Id<"posts">);
      if (postDoc === null) {
        throw new ConvexError({ code: "NOT_FOUND", message: "Post not found." });
      }
    } else {
      await assertTargetExists(ctx, args.targetType, args.targetId);
    }

    if (args.parentId !== undefined) {
      const parent = await ctx.db.get(args.parentId);
      if (parent === null) {
        throw new ConvexError({ code: "NOT_FOUND", message: "Parent comment not found." });
      }
      if (parent.targetType !== args.targetType || parent.targetId !== args.targetId) {
        throw new ConvexError({ code: "INVALID", message: "Reply target mismatch." });
      }
    }

    const commentId = await ctx.db.insert("comments", {
      targetType: args.targetType,
      targetId: args.targetId,
      authorId: user._id,
      body,
      likeCount: 0,
      parentId: args.parentId,
    });

    if (postDoc !== null) {
      await ctx.db.patch(postDoc._id, {
        commentCount: Math.max(0, (postDoc.commentCount ?? 0) + 1),
      });
      if (postDoc.authorId !== user._id) {
        await enqueueUserNotification(ctx, {
          userId: postDoc.authorId,
          category: "my_case",
          kind: "comment",
          title: "New comment on your post",
          body: `${user.name ?? "A neighbour"}: ${body.slice(0, 120)}`,
          actorId: user._id,
          link: "/feed",
        });
      }
    }

    if (caseDoc !== null) {
      await ctx.db.patch(caseDoc._id, { lastActivityAt: Date.now() });
      const recipients = new Set<Id<"users">>([caseDoc.reporterId]);
      if (caseDoc.assignedUserId !== undefined) recipients.add(caseDoc.assignedUserId);
      recipients.delete(user._id);

      for (const userId of recipients) {
        await enqueueUserNotification(ctx, {
          userId,
          category: "my_case",
          kind: "comment",
          title: "New comment on your case",
          body: `${user.name ?? "A neighbour"}: ${body.slice(0, 120)}`,
          caseId: caseDoc._id,
          actorId: user._id,
          link: `/cases/${caseDoc._id}`,
        });
      }
    }

    if (args.parentId !== undefined) {
      const parent = await ctx.db.get(args.parentId);
      if (parent !== null && parent.authorId !== user._id) {
        await enqueueUserNotification(ctx, {
          userId: parent.authorId,
          category: "my_case",
          kind: "comment",
          title: "New reply",
          body: `${user.name ?? "A neighbour"}: ${body.slice(0, 120)}`,
          caseId: caseDoc?._id,
          actorId: user._id,
          link: caseDoc ? `/cases/${caseDoc._id}` : "/feed",
        });
      }
    }

    return commentId;
  },
});

export const listComments = query({
  args: {
    targetType,
    targetId: v.string(),
    limit: v.optional(v.number()),
  },
  handler: async (ctx, args) => {
    const user = await getCurrentUser(ctx);
    const comments = await ctx.db
      .query("comments")
      .withIndex("by_target", (q) =>
        q.eq("targetType", args.targetType).eq("targetId", args.targetId),
      )
      .order("desc")
      .take(Math.min(args.limit ?? 30, 100));

    return await Promise.all(
      comments.map(async (comment) => {
        const [author, reaction] = await Promise.all([
          ctx.db.get(comment.authorId),
          user === null
            ? Promise.resolve(null)
            : ctx.db
                .query("reactions")
                .withIndex("by_user_and_target", (q) =>
                  q
                    .eq("userId", user._id)
                    .eq("targetType", "comment")
                    .eq("targetId", comment._id),
                )
                .unique(),
        ]);
        return {
          ...comment,
          author: {
            _id: author?._id,
            name: author?.name,
            handle: author?.handle,
            image: author?.image,
          },
          likedByMe: reaction !== null,
        };
      }),
    );
  },
});

export const deleteComment = mutation({
  args: { commentId: v.id("comments") },
  handler: async (ctx, { commentId }) => {
    const user = await requireUser(ctx);
    const comment = await ctx.db.get(commentId);
    if (comment === null) return;

    const isStaff = user.role === "moderator" || user.role === "admin";
    if (comment.authorId !== user._id && !isStaff) {
      throw new ConvexError({ code: "FORBIDDEN", message: "You cannot delete this comment." });
    }

    if (comment.targetType === "post") {
      const post = await ctx.db.get(comment.targetId as Id<"posts">);
      if (post !== null) {
        await ctx.db.patch(post._id, {
          commentCount: Math.max(0, (post.commentCount ?? 0) - 1),
        });
      }
    }

    const reactions = await ctx.db
      .query("reactions")
      .withIndex("by_target", (q) =>
        q.eq("targetType", "comment").eq("targetId", commentId),
      )
      .collect();
    await Promise.all(reactions.map((reaction) => ctx.db.delete(reaction._id)));

    await ctx.db.delete(commentId);
  },
});

export const toggleReaction = mutation({
  args: {
    targetType,
    targetId: v.string(),
    kind: v.optional(reactionKind),
  },
  handler: async (ctx, args) => {
    const user = await requireUser(ctx);

    const { ok } = await rateLimiter.limit(ctx, "reactionToggle", { key: user._id });
    if (!ok) {
      throw new ConvexError({ code: "RATE_LIMITED", message: "Too many reactions. Slow down." });
    }

    let postDoc: Doc<"posts"> | null = null;
    let commentDoc: Doc<"comments"> | null = null;

    if (args.targetType === "post") {
      postDoc = await ctx.db.get(args.targetId as Id<"posts">);
      if (postDoc === null) {
        throw new ConvexError({ code: "NOT_FOUND", message: "Post not found." });
      }
    } else if (args.targetType === "comment") {
      commentDoc = await ctx.db.get(args.targetId as Id<"comments">);
      if (commentDoc === null) {
        throw new ConvexError({ code: "NOT_FOUND", message: "Comment not found." });
      }
    } else {
      await assertTargetExists(ctx, args.targetType, args.targetId);
    }

    const existing = await ctx.db
      .query("reactions")
      .withIndex("by_user_and_target", (q) =>
        q
          .eq("userId", user._id)
          .eq("targetType", args.targetType)
          .eq("targetId", args.targetId),
      )
      .unique();

    let reacted: boolean;
    if (existing !== null) {
      await ctx.db.delete(existing._id);
      reacted = false;
    } else {
      await ctx.db.insert("reactions", {
        userId: user._id,
        targetType: args.targetType,
        targetId: args.targetId,
        kind: args.kind ?? "care",
      });
      reacted = true;
    }

    let count = 0;
    if (postDoc !== null) {
      count = Math.max(0, (postDoc.likeCount ?? 0) + (reacted ? 1 : -1));
      await ctx.db.patch(postDoc._id, { likeCount: count });
    } else if (commentDoc !== null) {
      count = Math.max(0, (commentDoc.likeCount ?? 0) + (reacted ? 1 : -1));
      await ctx.db.patch(commentDoc._id, { likeCount: count });
    } else {
      const reactions = await ctx.db
        .query("reactions")
        .withIndex("by_target", (q) =>
          q.eq("targetType", args.targetType).eq("targetId", args.targetId),
        )
        .collect();
      count = reactions.length;
    }

    return { reacted, count };
  },
});

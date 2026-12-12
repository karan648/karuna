import { v } from "convex/values";

import { query } from "./_generated/server";
import { canSeeExactLocation, getCurrentUser } from "./lib/authz";
import { toPublicCase } from "./lib/caseIndex";

/**
 * Dev-scale search across the three surfaces the designs expose. These tables
 * are small enough to scan; swap in denormalized search fields when they grow.
 */
export const global = query({
  args: {
    term: v.string(),
    areaId: v.optional(v.id("areas")),
    limit: v.optional(v.number()),
  },
  handler: async (ctx, args) => {
    const term = args.term.trim().toLowerCase();
    if (term.length < 2) {
      return { posts: [], cases: [], organizations: [] };
    }

    const limit = Math.min(args.limit ?? 10, 20);
    const user = await getCurrentUser(ctx);

    const postRows = (await ctx.db.query("posts").order("desc").take(100))
      .filter((post) => args.areaId === undefined || post.areaId === args.areaId)
      .filter((post) => post.body.toLowerCase().includes(term))
      .slice(0, limit);

    const posts = await Promise.all(
      postRows.map(async (post) => {
        const author = await ctx.db.get(post.authorId);
        return {
          ...post,
          author: {
            _id: author?._id,
            name: author?.name,
            handle: author?.handle,
            image: author?.image,
          },
        };
      }),
    );

    const caseRows = (await ctx.db.query("cases").collect())
      .filter((caseDoc) => args.areaId === undefined || caseDoc.areaId === args.areaId)
      .filter((caseDoc) =>
        [
          caseDoc.title,
          caseDoc.description,
          caseDoc.address,
          caseDoc.landmark ?? "",
          caseDoc.caseCode,
        ].some((value) => value.toLowerCase().includes(term)),
      )
      .slice(0, limit);

    const cases = await Promise.all(
      caseRows.map(async (caseDoc) =>
        toPublicCase(caseDoc, await canSeeExactLocation(ctx, caseDoc, user)),
      ),
    );

    const organizations = (await ctx.db.query("organizations").collect())
      .filter((org) => [org.name, org.about].some((value) => value.toLowerCase().includes(term)))
      .slice(0, limit)
      .map((org) => ({
        _id: org._id,
        name: org.name,
        slug: org.slug,
        kind: org.kind,
        verified: org.verifiedAt !== undefined,
      }));

    return { posts, cases, organizations };
  },
});

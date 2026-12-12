import { internalMutation } from "./_generated/server";
import { reindexCase } from "./lib/caseIndex";
import { isActiveCase } from "@karuna/shared";

const FOURTEEN_DAYS_MS = 14 * 24 * 60 * 60 * 1000;

export const closeStaleCases = internalMutation({
  args: {},
  handler: async (ctx) => {
    const cutoff = Date.now() - FOURTEEN_DAYS_MS;

    const openCases = await ctx.db
      .query("cases")
      .withIndex("by_status_and_urgency")
      .collect();

    const stale = openCases.filter(
      (c) => isActiveCase(c.status) && (c.lastActivityAt ?? c._creationTime) < cutoff,
    );

    for (const staleCase of stale) {
      const now = Date.now();
      await ctx.db.patch(staleCase._id, {
        status: "closed_unresolved",
        closedAt: now,
        lastActivityAt: now,
      });
      const updated = await ctx.db.get(staleCase._id);
      if (updated !== null) await reindexCase(ctx, updated);
    }

    return stale.length;
  },
});

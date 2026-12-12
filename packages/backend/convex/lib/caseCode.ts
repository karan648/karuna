import type { Id } from "../_generated/dataModel";
import type { MutationCtx } from "../_generated/server";

export async function nextCaseCode(
  ctx: MutationCtx,
  areaId?: Id<"areas">,
): Promise<string> {
  const area = areaId === undefined ? null : await ctx.db.get(areaId);
  const words = area?.slug.split("-").filter((word) => word.length > 0) ?? [];
  const prefix =
    words.length > 1
      ? words.map((word) => word[0] ?? "").join("").slice(0, 2).toUpperCase()
      : (area?.slug.slice(0, 2).toUpperCase() ?? "KA");

  const name = areaId === undefined ? "case:global" : `case:${areaId}`;
  const counter = await ctx.db
    .query("counters")
    .withIndex("by_name", (q) => q.eq("name", name))
    .unique();

  const value = (counter?.value ?? 1000) + 1;

  if (counter === null) {
    await ctx.db.insert("counters", { name, value });
  } else {
    await ctx.db.patch(counter._id, { value });
  }

  return `${prefix || "KA"}-${value}`;
}

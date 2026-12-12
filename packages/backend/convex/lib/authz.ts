import { getAuthUserId } from "@convex-dev/auth/server";
import type { QueryCtx } from "../_generated/server";
import { ConvexError } from "convex/values";

import type { Doc, Id } from "../_generated/dataModel";
import type { OrgRole } from "@karuna/shared";

export async function getCurrentUser(ctx: QueryCtx): Promise<Doc<"users"> | null> {
  const userId = await getAuthUserId(ctx);
  if (userId === null) return null;
  return await ctx.db.get(userId);
}

export async function requireUser(ctx: QueryCtx): Promise<Doc<"users">> {
  const user = await getCurrentUser(ctx);
  if (user === null) {
    throw new ConvexError({ code: "UNAUTHENTICATED", message: "Sign in to continue." });
  }
  return user;
}

export async function requireOrgRole(
  ctx: QueryCtx,
  orgId: Id<"organizations">,
  roles: readonly OrgRole[],
): Promise<Doc<"orgMembers">> {
  const user = await requireUser(ctx);
  const membership = await ctx.db
    .query("orgMembers")
    .withIndex("by_org_and_user", (q) => q.eq("orgId", orgId).eq("userId", user._id))
    .unique();

  if (membership === null || membership.status !== "active") {
    throw new ConvexError({ code: "FORBIDDEN", message: "You are not a member of this organization." });
  }
  if (!roles.includes(membership.role)) {
    throw new ConvexError({
      code: "FORBIDDEN",
      message: "Your organization role does not allow this action.",
    });
  }
  return membership;
}

export async function requireStaff(ctx: QueryCtx): Promise<Doc<"users">> {
  const user = await requireUser(ctx);
  if (user.role !== "moderator" && user.role !== "admin") {
    throw new ConvexError({ code: "FORBIDDEN", message: "Staff only." });
  }
  return user;
}

/**
 * Exact coordinates are need-to-know: the reporter, anyone who committed to
 * help, the assigned responder, org members of the assigned org, and staff.
 * Everyone else sees the fuzzed position.
 */
export async function canSeeExactLocation(
  ctx: QueryCtx,
  caseDoc: Doc<"cases">,
  user: Doc<"users"> | null,
): Promise<boolean> {
  if (user === null) return false;
  if (caseDoc.reporterId === user._id) return true;
  if (caseDoc.assignedUserId === user._id) return true;
  if (user.role === "moderator" || user.role === "admin") return true;

  if (caseDoc.assignedOrgId !== undefined) {
    const membership = await ctx.db
      .query("orgMembers")
      .withIndex("by_org_and_user", (q) =>
        q.eq("orgId", caseDoc.assignedOrgId!).eq("userId", user._id),
      )
      .unique();
    if (membership !== null && membership.status === "active") return true;
  }

  const commitment = await ctx.db
    .query("caseCommitments")
    .withIndex("by_case_and_user", (q) => q.eq("caseId", caseDoc._id).eq("userId", user._id))
    .first();

  return commitment !== null;
}

/** Reporter, assigned responder, staff, or a non-member responder of the assigned org. */
export async function canManageCase(
  ctx: QueryCtx,
  caseDoc: Doc<"cases">,
  user: Doc<"users"> | null,
): Promise<boolean> {
  if (user === null) return false;
  if (caseDoc.reporterId === user._id) return true;
  if (caseDoc.assignedUserId === user._id) return true;
  if (user.role === "moderator" || user.role === "admin") return true;

  if (caseDoc.assignedOrgId !== undefined) {
    const membership = await ctx.db
      .query("orgMembers")
      .withIndex("by_org_and_user", (q) =>
        q.eq("orgId", caseDoc.assignedOrgId!).eq("userId", user._id),
      )
      .unique();
    return (
      membership !== null &&
      membership.status === "active" &&
      membership.role !== "member"
    );
  }

  return false;
}

export async function requireCaseManager(
  ctx: QueryCtx,
  caseDoc: Doc<"cases">,
): Promise<Doc<"users">> {
  const user = await requireUser(ctx);
  if (!(await canManageCase(ctx, caseDoc, user))) {
    throw new ConvexError({
      code: "FORBIDDEN",
      message: "You cannot update this case.",
    });
  }
  return user;
}

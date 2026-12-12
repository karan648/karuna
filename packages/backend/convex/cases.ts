import { v } from "convex/values";
import { ConvexError } from "convex/values";

import type { Id } from "./_generated/dataModel";
import { mutation, query } from "./_generated/server";
import {
  canManageCase,
  canSeeExactLocation,
  getCurrentUser,
  requireCaseManager,
  requireUser,
} from "./lib/authz";
import { nextCaseCode } from "./lib/caseCode";
import { toPublicCaseContact } from "./lib/caseContacts";
import { rateLimiter } from "./lib/rateLimits";
import { indexCase, reindexCase, toPublicCase } from "./lib/caseIndex";
import { caseStatus, condition, geoPoint, species, urgency } from "./lib/validators";
import { enqueueUserNotification } from "./notifications";
import { CASE_STATUS_META, fuzzGeo } from "@karuna/shared";

export const create = mutation({
  args: {
    title: v.string(),
    description: v.string(),
    species,
    condition,
    urgency,
    photoIds: v.array(v.id("_storage")),
    geo: geoPoint,
    address: v.string(),
    cityId: v.optional(v.id("cities")),
    areaId: v.optional(v.id("areas")),
    landmark: v.optional(v.string()),
    anonymous: v.boolean(),
    geoSource: v.optional(v.union(v.literal("gps"), v.literal("manual"))),
    reporterPhone: v.optional(v.string()),
    backupPhone: v.optional(v.string()),
    contacts: v.optional(
      v.array(
        v.object({
          kind: v.union(v.literal("registered"), v.literal("unregistered")),
          userId: v.optional(v.id("users")),
          name: v.string(),
          phone: v.string(),
          backupPhone: v.optional(v.string()),
          label: v.optional(v.string()),
        }),
      ),
    ),
  },
  handler: async (ctx, args) => {
    const user = await requireUser(ctx);

    const { ok, retryAfter } = await rateLimiter.limit(ctx, "caseReport", { key: user._id });
    if (!ok) {
      throw new ConvexError({
        code: "RATE_LIMITED",
        message: `Too many reports. Try again in ${Math.ceil((retryAfter ?? 0) / 60000)} minutes.`,
      });
    }

    if (args.photoIds.length === 0) {
      throw new ConvexError({ code: "INVALID", message: "At least one photo is required." });
    }
    if (args.photoIds.length > 6) {
      throw new ConvexError({ code: "INVALID", message: "Up to 6 photos are allowed." });
    }
    if (args.geo.lat < -90 || args.geo.lat > 90 || args.geo.lng < -180 || args.geo.lng > 180) {
      throw new ConvexError({ code: "INVALID", message: "Invalid coordinates." });
    }

    const extraContacts = args.contacts ?? [];
    if (extraContacts.length > 10) {
      throw new ConvexError({ code: "INVALID", message: "Up to 10 contacts are allowed." });
    }
    for (const contact of extraContacts) {
      if (contact.phone.trim().length < 6) {
        throw new ConvexError({ code: "INVALID", message: "Add a reachable phone number." });
      }
      if (contact.kind === "registered") {
        if (contact.userId === undefined) {
          throw new ConvexError({ code: "INVALID", message: "Pick a registered member." });
        }
        if ((await ctx.db.get(contact.userId)) === null) {
          throw new ConvexError({ code: "NOT_FOUND", message: "Member not found." });
        }
      } else if (contact.name.trim().length < 2) {
        throw new ConvexError({ code: "INVALID", message: "Add a name for each contact." });
      }
    }
    if (args.reporterPhone !== undefined && args.reporterPhone.trim().length < 6) {
      throw new ConvexError({ code: "INVALID", message: "Add a reachable phone number." });
    }

    const caseCode = await nextCaseCode(ctx, args.areaId);
    const now = Date.now();

    const caseId = await ctx.db.insert("cases", {
      title: args.title.trim().slice(0, 120),
      description: args.description.trim().slice(0, 2000),
      species: args.species,
      condition: args.condition,
      urgency: args.urgency,
      photoIds: args.photoIds,
      geo: args.geo,
      geoFuzzed: fuzzGeo(args.geo),
      geoSource: args.geoSource ?? "gps",
      address: args.address.trim().slice(0, 240),
      cityId: args.cityId,
      areaId: args.areaId,
      landmark: args.landmark?.trim().slice(0, 160),
      reporterId: user._id,
      anonymous: args.anonymous,
      caseCode,
      status: "reported",
      lastActivityAt: now,
    });

    if (args.reporterPhone !== undefined) {
      const phone = args.reporterPhone.trim().slice(0, 24);
      await ctx.db.insert("caseContacts", {
        caseId,
        kind: "reporter",
        userId: user._id,
        name: user.name?.trim().slice(0, 80) || "Reporter",
        phone,
        backupPhone: args.backupPhone?.trim().slice(0, 24),
        notifyOnUpdate: true,
        addedBy: user._id,
      });
      if (user.phone === undefined) await ctx.db.patch(user._id, { phone });
    }

    for (const contact of extraContacts) {
      const member =
        contact.kind === "registered" && contact.userId !== undefined
          ? await ctx.db.get(contact.userId)
          : null;
      const name =
        contact.name.trim().slice(0, 80) ||
        member?.name?.trim().slice(0, 80) ||
        "Karuna member";

      await ctx.db.insert("caseContacts", {
        caseId,
        kind: contact.kind,
        userId: contact.kind === "registered" ? contact.userId : undefined,
        name,
        phone: contact.phone.trim().slice(0, 24),
        backupPhone: contact.backupPhone?.trim().slice(0, 24),
        label: contact.label?.trim().slice(0, 80),
        notifyOnUpdate: true,
        addedBy: user._id,
      });
    }

    await ctx.db.insert("caseUpdates", {
      caseId,
      authorId: user._id,
      kind: "created",
      body: `Case ${caseCode} reported at ${args.address.trim().slice(0, 160)}.`,
    });

    const created = await ctx.db.get(caseId);
    if (created !== null) await indexCase(ctx, created);

    return caseId;
  },
});

export const getById = query({
  args: { caseId: v.id("cases") },
  handler: async (ctx, { caseId }) => {
    const caseDoc = await ctx.db.get(caseId);
    if (caseDoc === null) return null;

    const user = await getCurrentUser(ctx);
    const exact = await canSeeExactLocation(ctx, caseDoc, user);
    const canManage = await canManageCase(ctx, caseDoc, user);

    const [
      reporter,
      contacts,
      commentRows,
      pledgeRows,
      bookmark,
      animal,
      commitments,
      updates,
      assignedOrg,
    ] = await Promise.all([
      ctx.db.get(caseDoc.reporterId),
      ctx.db
        .query("caseContacts")
        .withIndex("by_case", (q) => q.eq("caseId", caseId))
        .collect(),
      ctx.db
        .query("comments")
        .withIndex("by_target", (q) =>
          q.eq("targetType", "case").eq("targetId", caseId),
        )
        .order("desc")
        .take(30),
      ctx.db
        .query("pledges")
        .withIndex("by_case", (q) => q.eq("caseId", caseId))
        .collect(),
      user === null
        ? Promise.resolve(null)
        : ctx.db
            .query("caseBookmarks")
            .withIndex("by_case_and_user", (q) =>
              q.eq("caseId", caseId).eq("userId", user._id),
            )
            .unique(),
      caseDoc.animalId ? ctx.db.get(caseDoc.animalId) : Promise.resolve(null),
      ctx.db
        .query("caseCommitments")
        .withIndex("by_case", (q) => q.eq("caseId", caseId))
        .collect(),
      ctx.db
        .query("caseUpdates")
        .withIndex("by_case", (q) => q.eq("caseId", caseId))
        .order("desc")
        .take(50),
      caseDoc.assignedOrgId
        ? ctx.db.get(caseDoc.assignedOrgId)
        : Promise.resolve(null),
    ]);

    const comments = await Promise.all(
      commentRows.map(async (comment) => {
        const author = await ctx.db.get(comment.authorId);
        const reaction =
          user === null
            ? null
            : await ctx.db
                .query("reactions")
                .withIndex("by_user_and_target", (q) =>
                  q
                    .eq("userId", user._id)
                    .eq("targetType", "comment")
                    .eq("targetId", comment._id),
                )
                .unique();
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

    const activePledges = pledgeRows.filter((pledge) => pledge.status !== "cancelled");
    const myPledge =
      user === null
        ? null
        : (pledgeRows.find((pledge) => pledge.userId === user._id) ?? null);

    return {
      ...toPublicCase(caseDoc, exact),
      reporter: caseDoc.anonymous && !exact ? null : reporter,
      canManage,
      contacts: contacts.map((contact) =>
        toPublicCaseContact(contact, {
          canSeePhones: exact,
          canManage,
          viewerId: user?._id,
        }),
      ),
      comments,
      pledgeTotalMinor: activePledges.reduce(
        (sum, pledge) => sum + pledge.amountMinor,
        0,
      ),
      pledgeCount: activePledges.length,
      myPledge,
      bookmarked: bookmark !== null,
      animal,
      commitments,
      updates,
      assignedOrg,
    };
  },
});

/**
 * Bounding-box query for the web map. Results are capped so a city-wide
 * viewport cannot pull the whole table.
 */
export const inViewport = query({
  args: {
    ne: geoPoint,
    sw: geoPoint,
    status: v.optional(caseStatus),
    urgency: v.optional(urgency),
    species: v.optional(species),
    areaId: v.optional(v.id("areas")),
    limit: v.optional(v.number()),
  },
  handler: async (ctx, args) => {
    const limit = Math.min(args.limit ?? 200, 300);
    const user = await getCurrentUser(ctx);

    const rows = await ctx.db
      .query("cases")
      .withIndex("by_status_and_urgency", (q) =>
        args.status ? q.eq("status", args.status) : q,
      )
      .collect();

    const inBox = rows.filter(
      (c) =>
        c.geo.lat <= args.ne.lat &&
        c.geo.lat >= args.sw.lat &&
        c.geo.lng <= args.ne.lng &&
        c.geo.lng >= args.sw.lng &&
        (args.urgency === undefined || c.urgency === args.urgency) &&
        (args.species === undefined || c.species === args.species) &&
        (args.areaId === undefined || c.areaId === args.areaId),
    );

    const truncated = inBox.length > limit;

    const visible = await Promise.all(
      inBox.slice(0, limit).map(async (c) => {
        const exact = await canSeeExactLocation(ctx, c, user);
        return toPublicCase(c, exact);
      }),
    );

    return { cases: visible, truncated };
  },
});

/** "Near me" list, ordered by creation time. Distance is computed client-side. */
export const nearby = query({
  args: {
    center: geoPoint,
    radiusKm: v.number(),
    status: v.optional(caseStatus),
    urgency: v.optional(urgency),
    species: v.optional(species),
    areaId: v.optional(v.id("areas")),
    limit: v.optional(v.number()),
  },
  handler: async (ctx, args) => {
    const limit = Math.min(args.limit ?? 50, 100);
    const user = await getCurrentUser(ctx);

    const latDelta = args.radiusKm / 110.574;
    const lngDelta =
      args.radiusKm / (110.574 * Math.cos((args.center.lat * Math.PI) / 180) || 1);

    const rows = await ctx.db.query("cases").withIndex("by_status_and_urgency").collect();

    const filtered = rows.filter(
      (c) =>
        Math.abs(c.geo.lat - args.center.lat) <= latDelta &&
        Math.abs(c.geo.lng - args.center.lng) <= lngDelta &&
        (args.status === undefined || c.status === args.status) &&
        (args.urgency === undefined || c.urgency === args.urgency) &&
        (args.species === undefined || c.species === args.species) &&
        (args.areaId === undefined || c.areaId === args.areaId),
    );

    return await Promise.all(
      filtered.slice(0, limit).map(async (c) => {
        const exact = await canSeeExactLocation(ctx, c, user);
        return toPublicCase(c, exact);
      }),
    );
  },
});

export const mine = query({
  args: {},
  handler: async (ctx) => {
    const user = await getCurrentUser(ctx);
    if (user === null) return [];
    return await ctx.db
      .query("cases")
      .withIndex("by_reporter", (q) => q.eq("reporterId", user._id))
      .order("desc")
      .collect();
  },
});

export const assignToOrg = mutation({
  args: { caseId: v.id("cases"), orgId: v.id("organizations") },
  handler: async (ctx, args) => {
    const user = await requireUser(ctx);
    const caseDoc = await ctx.db.get(args.caseId);
    if (caseDoc === null) {
      throw new ConvexError({ code: "NOT_FOUND", message: "Case not found." });
    }

    const membership = await ctx.db
      .query("orgMembers")
      .withIndex("by_org_and_user", (q) =>
        q.eq("orgId", args.orgId).eq("userId", user._id),
      )
      .unique();

    const isStaff = user.role === "moderator" || user.role === "admin";
    const canAssign =
      isStaff ||
      (membership !== null &&
        membership.status === "active" &&
        (membership.role === "owner" ||
          membership.role === "admin" ||
          membership.role === "responder"));

    if (!canAssign) {
      throw new ConvexError({ code: "FORBIDDEN", message: "You cannot assign this case." });
    }

    await ctx.db.patch(args.caseId, {
      assignedOrgId: args.orgId,
      assignedUserId: user._id,
      status: "dispatching",
      lastActivityAt: Date.now(),
    });

    await ctx.db.insert("caseUpdates", {
      caseId: args.caseId,
      authorId: user._id,
      kind: "assignment",
      statusFrom: caseDoc.status,
      statusTo: "dispatching",
      body: "Assigned to an organization.",
    });

    if (caseDoc.reporterId !== user._id) {
      await enqueueUserNotification(ctx, {
        userId: caseDoc.reporterId,
        category: "my_case",
        kind: "assignment",
        title: "Responder assigned",
        body: `"${caseDoc.title}" is now with an organisation.`,
        caseId: args.caseId,
        actorId: user._id,
        link: `/cases/${args.caseId}`,
      });
    }

    const members = await ctx.db
      .query("orgMembers")
      .withIndex("by_org", (q) => q.eq("orgId", args.orgId))
      .collect();

    for (const member of members) {
      if (member.status !== "active" || member.userId === user._id) continue;
      await enqueueUserNotification(ctx, {
        userId: member.userId,
        category: "rescue",
        kind: "assignment",
        title: "New case in your queue",
        body: caseDoc.title,
        caseId: args.caseId,
        actorId: user._id,
        link: `/cases/${args.caseId}`,
      });
    }

    const updated = await ctx.db.get(args.caseId);
    if (updated !== null) await reindexCase(ctx, updated);
  },
});

export const setStatus = mutation({
  args: {
    caseId: v.id("cases"),
    status: caseStatus,
    customStatus: v.optional(v.string()),
    note: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    const caseDoc = await ctx.db.get(args.caseId);
    if (caseDoc === null) {
      throw new ConvexError({ code: "NOT_FOUND", message: "Case not found." });
    }
    const user = await requireCaseManager(ctx, caseDoc);

    if (args.status === "other" && (args.customStatus ?? "").trim().length === 0) {
      throw new ConvexError({
        code: "INVALID",
        message: "Add a custom status.",
      });
    }

    const terminal = [
      "resolved",
      "unable_to_locate",
      "duplicate_report",
      "foster_care",
      "deceased",
      "closed_unresolved",
      "other",
    ].includes(args.status);
    const now = Date.now();

    await ctx.db.patch(args.caseId, {
      status: args.status,
      customStatus:
        args.status === "other" ? args.customStatus!.trim().slice(0, 120) : undefined,
      closedAt: terminal ? now : undefined,
      lastActivityAt: now,
    });

    await ctx.db.insert("caseUpdates", {
      caseId: args.caseId,
      authorId: user._id,
      kind: "status_change",
      statusFrom: caseDoc.status,
      statusTo: args.status,
      body: args.note?.trim().slice(0, 1000),
    });

    const recipients = new Set<Id<"users">>([caseDoc.reporterId]);
    if (caseDoc.assignedUserId !== undefined) recipients.add(caseDoc.assignedUserId);

    const commitments = await ctx.db
      .query("caseCommitments")
      .withIndex("by_case", (q) => q.eq("caseId", args.caseId))
      .collect();

    for (const commitment of commitments) {
      if (commitment.status === "accepted" || commitment.status === "fulfilled") {
        recipients.add(commitment.userId);
      }
    }
    recipients.delete(user._id);

    const statusLabel =
      args.status === "other"
        ? args.customStatus?.trim() || CASE_STATUS_META.other.label
        : CASE_STATUS_META[args.status].label;

    for (const userId of recipients) {
      await enqueueUserNotification(ctx, {
        userId,
        category: "my_case",
        kind: "status_change",
        title: `Case ${caseDoc.caseCode} is now ${statusLabel}`,
        body: caseDoc.title,
        caseId: args.caseId,
        actorId: user._id,
        link: `/cases/${args.caseId}`,
      });
    }

    const updated = await ctx.db.get(args.caseId);
    if (updated !== null) await reindexCase(ctx, updated);
  },
});

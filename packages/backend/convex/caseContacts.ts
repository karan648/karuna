import { ConvexError, v } from "convex/values";

import { mutation, query } from "./_generated/server";
import {
  canManageCase,
  canSeeExactLocation,
  getCurrentUser,
  requireCaseManager,
} from "./lib/authz";
import { toPublicCaseContact } from "./lib/caseContacts";
import { rateLimiter } from "./lib/rateLimits";

const contactKind = v.union(v.literal("registered"), v.literal("unregistered"));

export const listForCase = query({
  args: { caseId: v.id("cases") },
  handler: async (ctx, { caseId }) => {
    const caseDoc = await ctx.db.get(caseId);
    if (caseDoc === null) {
      throw new ConvexError({ code: "NOT_FOUND", message: "Case not found." });
    }

    const user = await getCurrentUser(ctx);
    const canSeePhones = await canSeeExactLocation(ctx, caseDoc, user);
    const canManage = await canManageCase(ctx, caseDoc, user);

    const contacts = await ctx.db
      .query("caseContacts")
      .withIndex("by_case", (q) => q.eq("caseId", caseId))
      .collect();

    return {
      canSeePhones,
      canManage,
      contacts: contacts.map((contact) =>
        toPublicCaseContact(contact, {
          canSeePhones,
          canManage,
          viewerId: user?._id,
        }),
      ),
    };
  },
});

export const add = mutation({
  args: {
    caseId: v.id("cases"),
    kind: contactKind,
    userId: v.optional(v.id("users")),
    name: v.string(),
    phone: v.string(),
    backupPhone: v.optional(v.string()),
    label: v.optional(v.string()),
    notifyOnUpdate: v.optional(v.boolean()),
  },
  handler: async (ctx, args) => {
    const caseDoc = await ctx.db.get(args.caseId);
    if (caseDoc === null) {
      throw new ConvexError({ code: "NOT_FOUND", message: "Case not found." });
    }
    const actor = await requireCaseManager(ctx, caseDoc);

    const { ok } = await rateLimiter.limit(ctx, "contactCreate", { key: actor._id });
    if (!ok) {
      throw new ConvexError({ code: "RATE_LIMITED", message: "Too many contacts. Slow down." });
    }

    const existing = await ctx.db
      .query("caseContacts")
      .withIndex("by_case", (q) => q.eq("caseId", args.caseId))
      .collect();
    if (existing.length >= 10) {
      throw new ConvexError({ code: "INVALID", message: "A case can have up to 10 contacts." });
    }

    const phone = args.phone.trim().slice(0, 24);
    if (phone.length < 6) {
      throw new ConvexError({ code: "INVALID", message: "Add a reachable phone number." });
    }

    let name = args.name.trim().slice(0, 80);
    let userId = args.userId;

    if (args.kind === "registered") {
      if (userId === undefined) {
        throw new ConvexError({ code: "INVALID", message: "Pick a registered member." });
      }
      const member = await ctx.db.get(userId);
      if (member === null) {
        throw new ConvexError({ code: "NOT_FOUND", message: "Member not found." });
      }
      if (name.length < 2) name = member.name?.trim().slice(0, 80) ?? "Karuna member";
    } else {
      userId = undefined;
      if (name.length < 2) {
        throw new ConvexError({ code: "INVALID", message: "Add a name for this contact." });
      }
    }

    const contactId = await ctx.db.insert("caseContacts", {
      caseId: args.caseId,
      kind: args.kind,
      userId,
      name,
      phone,
      backupPhone: args.backupPhone?.trim().slice(0, 24),
      label: args.label?.trim().slice(0, 80),
      notifyOnUpdate: args.notifyOnUpdate ?? true,
      addedBy: actor._id,
    });

    const now = Date.now();
    await ctx.db.patch(args.caseId, { lastActivityAt: now });
    await ctx.db.insert("caseUpdates", {
      caseId: args.caseId,
      authorId: actor._id,
      kind: "contact_added",
      body: `${name} was added as a ${args.kind === "registered" ? "registered" : "neighbour"} contact.`,
    });

    return contactId;
  },
});

export const update = mutation({
  args: {
    contactId: v.id("caseContacts"),
    name: v.optional(v.string()),
    phone: v.optional(v.string()),
    backupPhone: v.optional(v.string()),
    label: v.optional(v.string()),
    notifyOnUpdate: v.optional(v.boolean()),
  },
  handler: async (ctx, args) => {
    const contact = await ctx.db.get(args.contactId);
    if (contact === null) {
      throw new ConvexError({ code: "NOT_FOUND", message: "Contact not found." });
    }
    const caseDoc = await ctx.db.get(contact.caseId);
    if (caseDoc === null) {
      throw new ConvexError({ code: "NOT_FOUND", message: "Case not found." });
    }
    await requireCaseManager(ctx, caseDoc);

    const patch: {
      name?: string;
      phone?: string;
      backupPhone?: string;
      label?: string;
      notifyOnUpdate?: boolean;
    } = {};

    if (args.name !== undefined) {
      const name = args.name.trim().slice(0, 80);
      if (name.length < 2) {
        throw new ConvexError({ code: "INVALID", message: "Add a name." });
      }
      patch.name = name;
    }
    if (args.phone !== undefined) {
      const phone = args.phone.trim().slice(0, 24);
      if (phone.length < 6) {
        throw new ConvexError({ code: "INVALID", message: "Add a reachable phone number." });
      }
      patch.phone = phone;
    }
    if (args.backupPhone !== undefined) {
      patch.backupPhone = args.backupPhone.trim().slice(0, 24);
    }
    if (args.label !== undefined) patch.label = args.label.trim().slice(0, 80);
    if (args.notifyOnUpdate !== undefined) patch.notifyOnUpdate = args.notifyOnUpdate;

    if (Object.keys(patch).length > 0) await ctx.db.patch(args.contactId, patch);
  },
});

export const remove = mutation({
  args: { contactId: v.id("caseContacts") },
  handler: async (ctx, args) => {
    const contact = await ctx.db.get(args.contactId);
    if (contact === null) {
      throw new ConvexError({ code: "NOT_FOUND", message: "Contact not found." });
    }
    if (contact.kind === "reporter") {
      throw new ConvexError({
        code: "INVALID",
        message: "The reporter contact cannot be removed.",
      });
    }

    const caseDoc = await ctx.db.get(contact.caseId);
    if (caseDoc === null) {
      throw new ConvexError({ code: "NOT_FOUND", message: "Case not found." });
    }
    await requireCaseManager(ctx, caseDoc);

    await ctx.db.delete(args.contactId);
  },
});

import type { Doc, Id } from "../_generated/dataModel";

export function toPublicCaseContact(
  contact: Doc<"caseContacts">,
  options: {
    canSeePhones: boolean;
    canManage: boolean;
    viewerId?: Id<"users">;
  },
) {
  return {
    _id: contact._id,
    kind: contact.kind,
    name: contact.name,
    label: contact.label,
    notifyOnUpdate: contact.notifyOnUpdate,
    isMine:
      options.viewerId !== undefined && contact.userId === options.viewerId,
    userId: options.canManage ? contact.userId : undefined,
    phone: options.canSeePhones ? contact.phone : undefined,
    backupPhone: options.canSeePhones ? contact.backupPhone : undefined,
  };
}

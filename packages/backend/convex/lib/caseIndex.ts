import { GeospatialIndex } from "@convex-dev/geospatial";

import { components } from "../_generated/api";
import type { Doc } from "../_generated/dataModel";

export type CaseFilters = {
  status?: string;
  urgency?: string;
  species?: string;
  cityId?: string;
  areaId?: string;
};

export const caseIndex = new GeospatialIndex<
  string,
  {
    status: string;
    urgency: string;
    species: string;
    cityId: string;
    areaId: string;
  }
>(components.geospatial, {});

export function caseFilterKeys(caseDoc: Doc<"cases">) {
  return {
    status: caseDoc.status,
    urgency: caseDoc.urgency,
    species: caseDoc.species,
    cityId: caseDoc.cityId ?? "none",
    areaId: caseDoc.areaId ?? "none",
  };
}

export async function indexCase(
  ctx: Parameters<typeof caseIndex.insert>[0],
  caseDoc: Doc<"cases">,
) {
  await caseIndex.insert(
    ctx,
    caseDoc._id,
    { latitude: caseDoc.geo.lat, longitude: caseDoc.geo.lng },
    caseFilterKeys(caseDoc),
    caseDoc._creationTime,
  );
}

export async function reindexCase(
  ctx: Parameters<typeof caseIndex.insert>[0],
  caseDoc: Doc<"cases">,
) {
  await caseIndex.remove(ctx, caseDoc._id);
  await indexCase(ctx, caseDoc);
}

export async function unindexCase(
  ctx: Parameters<typeof caseIndex.remove>[0],
  caseId: string,
) {
  await caseIndex.remove(ctx, caseId);
}

export function toPublicCase(caseDoc: Doc<"cases">, exactLocation: boolean) {
  return {
    _id: caseDoc._id,
    _creationTime: caseDoc._creationTime,
    title: caseDoc.title,
    description: caseDoc.description,
    species: caseDoc.species,
    condition: caseDoc.condition,
    urgency: caseDoc.urgency,
    status: caseDoc.status,
    caseCode: caseDoc.caseCode,
    photoIds: caseDoc.photoIds,
    geo: exactLocation ? caseDoc.geo : caseDoc.geoFuzzed,
    exactLocation,
    geoSource: caseDoc.geoSource,
    address: caseDoc.address,
    landmark: caseDoc.landmark,
    cityId: caseDoc.cityId,
    areaId: caseDoc.areaId,
    anonymous: caseDoc.anonymous,
    reporterId: caseDoc.anonymous && !exactLocation ? undefined : caseDoc.reporterId,
    assignedOrgId: caseDoc.assignedOrgId,
    assignedUserId: caseDoc.assignedUserId,
    customStatus: caseDoc.customStatus,
    lastActivityAt: caseDoc.lastActivityAt,
    closedAt: caseDoc.closedAt,
    animalId: caseDoc.animalId,
  };
}

export type PublicCase = ReturnType<typeof toPublicCase>;

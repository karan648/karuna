"use client";

import { useQuery } from "convex/react";
import Link from "next/link";

import { api } from "@/convex/_generated/api";

const KIND_LABEL: Record<string, string> = {
  ngo: "NGO",
  shelter: "Shelter",
  clinic: "Clinic",
  hospital: "Hospital",
  collective: "Collective",
};

export default function OrgsPage() {
  const orgs = useQuery(api.organizations.list, {});

  return (
    <main className="mx-auto w-full max-w-4xl px-6 py-12">
      <header className="mb-8">
        <p className="text-xs font-semibold uppercase tracking-widest text-[#D98324]">
          Organisations
        </p>
        <h1 className="mt-2 text-3xl font-bold text-[#1B4332]">
          Shelters, clinics and NGOs on Karuna
        </h1>
        <p className="mt-3 max-w-2xl text-[#5C5A54]">
          Verified organisations can take ownership of cases, post updates, and keep a
          public record of the animals they have helped.
        </p>
      </header>

      {orgs === undefined && <p className="text-sm text-[#5C5A54]">Loading…</p>}

      {orgs?.length === 0 && (
        <div className="rounded-2xl border border-dashed border-[#E3DFD6] bg-white p-8 text-center">
          <p className="font-semibold text-[#1B4332]">No organisations yet</p>
          <p className="mt-1 text-sm text-[#5C5A54]">
            If you run a shelter or clinic, register it so you can respond to cases.
          </p>
        </div>
      )}

      <ul className="grid gap-4 sm:grid-cols-2">
        {(orgs ?? []).map((org) => (
          <li key={org._id}>
            <Link
              href={`/orgs/${org.slug}`}
              className="block h-full rounded-2xl border border-[#E3DFD6] bg-white p-5 transition-colors hover:border-[#1B4332]"
            >
              <div className="flex items-center gap-2">
                <span className="rounded-full bg-[#F4F1EA] px-2.5 py-0.5 text-xs font-semibold uppercase tracking-wide text-[#5C5A54]">
                  {KIND_LABEL[org.kind] ?? org.kind}
                </span>
                {org.verified && (
                  <span className="rounded-full bg-[#D9E5DE] px-2.5 py-0.5 text-xs font-semibold text-[#1B4332]">
                    Verified
                  </span>
                )}
              </div>
              <h2 className="mt-3 text-lg font-semibold text-[#1A1A18]">{org.name}</h2>
              <p className="mt-1 line-clamp-2 text-sm text-[#5C5A54]">{org.about}</p>
            </Link>
          </li>
        ))}
      </ul>
    </main>
  );
}

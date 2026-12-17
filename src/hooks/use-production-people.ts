"use client";

import { useQuery } from "@tanstack/react-query";
import { useCallback, useMemo } from "react";
import { apiFetch } from "@/lib/api";
import type { PersonRelationship } from "@/lib/minors";
import { queryKeys } from "@/lib/query-keys";

export type ProductionPerson = { userId: string; name: string; email: string };

export type ProductionRoster = {
  assignments: Array<{ userId: string; position: string }>;
  relationships: PersonRelationship[];
  invites: Array<{ email: string; positions: string[]; acceptedAt: string | null }>;
  members: string[];
  people: ProductionPerson[];
  canManage: boolean;
};

export function personLabel(person: ProductionPerson | undefined, fallback = "Unknown person") {
  if (!person) return fallback;
  if (person.name && person.email) return `${person.name} (${person.email})`;
  return person.name || person.email || fallback;
}

/**
 * The production's roster plus a directory of everyone it names. `nameOf` turns a user id into a
 * readable label; `resolve` turns an email into a user id, asking the server when the person is not
 * in the roster yet.
 */
export function useProductionPeople(licenseId: string) {
  const roster = useQuery({
    queryKey: queryKeys.productions.people(licenseId),
    queryFn: () => apiFetch<ProductionRoster>(`/api/bff/productions/${licenseId}/people`),
  });
  const people = roster.data?.people;
  const byId = useMemo(() => new Map((people ?? []).map((person) => [person.userId, person])), [people]);
  const nameOf = useCallback((userId: string) => personLabel(byId.get(userId), userId), [byId]);
  const resolve = useCallback(
    async (email: string) => {
      const wanted = email.trim().toLowerCase();
      const known = (people ?? []).find((person) => person.email.toLowerCase() === wanted);
      if (known) return known.userId;
      const body = await apiFetch<{ person: ProductionPerson }>(
        `/api/bff/productions/${licenseId}/people/lookup?email=${encodeURIComponent(wanted)}`,
      );
      return body.person.userId;
    },
    [licenseId, people],
  );
  return { roster, people: people ?? [], nameOf, resolve };
}

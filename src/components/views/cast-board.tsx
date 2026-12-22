"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Checkbox } from "@/components/common/checkbox";
import { FormError, FormField } from "@/components/common/form-field";
import { NativeSelect } from "@/components/common/native-select";
import { PageContainer, PageHeader, PageSection } from "@/components/common/page";
import { EmptyState, ErrorState, LoadingState } from "@/components/common/states";
import { UnsavedDraftNotice } from "@/components/common/unsaved-draft";
import { PersonEmailInput } from "@/components/productions/person-email-input";
import { useProductionPeople } from "@/hooks/use-production-people";
import { apiFetch } from "@/lib/api";
import { queryKeys } from "@/lib/query-keys";

type Board = {
  canManage: boolean;
  characters: Array<{ id: string; name: string }>;
  casts: Array<{ id: string; name: string; placements: Array<{ userId: string; characterName: string; understudy: boolean }> }>;
};

export function CastBoard({ licenseId }: { licenseId: string }) {
  const client = useQueryClient();
  const queryKey = queryKeys.productions.casts(licenseId);
  const board = useQuery({
    queryKey,
    queryFn: () => apiFetch<Board>(`/api/bff/productions/${licenseId}/casts`),
  });
  const { people, nameOf, resolve } = useProductionPeople(licenseId);
  const [name, setName] = useState("");
  const [castId, setCastId] = useState("");
  const [personEmail, setPersonEmail] = useState("");
  const [characterId, setCharacterId] = useState("");
  const [understudy, setUnderstudy] = useState(false);
  const [placeNote, setPlaceNote] = useState<string | null>(null);
  // The person and understudy choice stay after a placement, so only a change from the last placement is a draft.
  const [placed, setPlaced] = useState({ personEmail: "", understudy: false });

  const create = useMutation({
    mutationFn: () => apiFetch(`/api/bff/productions/${licenseId}/casts`, { body: { name } }),
    onSuccess: async () => {
      setName("");
      await client.invalidateQueries({ queryKey });
      toast.success("Cast created");
    },
  });
  const place = useMutation({
    mutationFn: async () =>
      apiFetch(`/api/bff/casts/${castId}/placements`, {
        body: { userId: await resolve(personEmail), characterId, understudy },
      }),
    onSuccess: async () => {
      setPlaceNote(null);
      setPlaced({ personEmail, understudy });
      await client.invalidateQueries({ queryKey });
      toast.success("Placement saved");
    },
  });

  if (board.isPending) return <LoadingState label="Loading casts…" />;
  if (!board.data) return <ErrorState error={board.error} retry={() => void board.refetch()} />;
  const data = board.data;
  const draftDirty = data.canManage && Boolean(name.trim() || personEmail !== placed.personEmail || understudy !== placed.understudy);

  return (
    <PageContainer>
      <PageHeader title="Casts" description="Each cast list places people in roles. A show can run more than one cast." />
      <UnsavedDraftNotice dirty={draftDirty} />
      {data.casts.length === 0 ? <EmptyState title="No casts yet" description="Create a cast list to start placing people." /> : null}
      {data.casts.map((cast) => (
        <PageSection key={cast.id} title={cast.name}>
          {cast.placements.length ? (
            <ul className="flex flex-col divide-y divide-border rounded-lg border border-border text-sm">
              {cast.placements.map((placement) => (
                <li key={`${placement.userId}-${placement.characterName}-${placement.understudy}`} className="px-4 py-2">
                  {nameOf(placement.userId)} · {placement.characterName} · {placement.understudy ? "understudy" : "principal"}
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-sm text-muted-foreground">No one is placed yet.</p>
          )}
        </PageSection>
      ))}
      {data.canManage ? (
        <div className="grid gap-6 lg:grid-cols-2">
          <PageSection title="New cast">
            <form
              className="flex flex-col gap-4"
              onSubmit={(event) => {
                event.preventDefault();
                create.mutate();
              }}
            >
              <FormField label="Cast name">
                {(field) => <Input {...field} required value={name} onChange={(event) => setName(event.target.value)} />}
              </FormField>
              <FormError error={create.error} />
              <Button type="submit" className="w-fit" disabled={create.isPending}>
                Create cast
              </Button>
            </form>
          </PageSection>
          <PageSection title="Place someone">
            <form
              className="flex flex-col gap-4"
              onSubmit={(event) => {
                event.preventDefault();
                const cast = data.casts.find((row) => row.id === castId);
                const character = data.characters.find((row) => row.id === characterId);
                const person = people.find((row) => row.email.toLowerCase() === personEmail.trim().toLowerCase());
                const already = cast?.placements.some(
                  (placement) =>
                    placement.userId === person?.userId &&
                    placement.characterName === character?.name &&
                    placement.understudy === understudy,
                );
                if (already) {
                  setPlaceNote("That person is already placed in that role.");
                  return;
                }
                setPlaceNote(null);
                place.mutate();
              }}
            >
              <FormField label="Cast list">
                {(field) => (
                  <NativeSelect {...field} required value={castId} onChange={(event) => setCastId(event.target.value)}>
                    <option value="">Choose a cast</option>
                    {data.casts.map((cast) => (
                      <option key={cast.id} value={cast.id}>
                        {cast.name}
                      </option>
                    ))}
                  </NativeSelect>
                )}
              </FormField>
              <FormField label="Person" description="Their email address.">
                {(field) => (
                  <PersonEmailInput {...field} people={people} required value={personEmail} onChange={(event) => setPersonEmail(event.target.value)} />
                )}
              </FormField>
              <FormField label="Character">
                {(field) => (
                  <NativeSelect {...field} required value={characterId} onChange={(event) => setCharacterId(event.target.value)}>
                    <option value="">Choose a character</option>
                    {data.characters.map((character) => (
                      <option key={character.id} value={character.id}>
                        {character.name}
                      </option>
                    ))}
                  </NativeSelect>
                )}
              </FormField>
              <Checkbox label="Understudy" checked={understudy} onChange={(event) => setUnderstudy(event.target.checked)} />
              <FormError error={placeNote ?? place.error} />
              <Button type="submit" className="w-fit" disabled={place.isPending}>
                Place
              </Button>
            </form>
          </PageSection>
        </div>
      ) : null}
    </PageContainer>
  );
}

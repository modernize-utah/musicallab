"use client";

import { FormEvent, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { readJson } from "@/lib/api";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

type Board = {
  canManage: boolean;
  characters: Array<{ id: string; name: string }>;
  casts: Array<{ id: string; name: string; placements: Array<{ userId: string; characterName: string; understudy: boolean }> }>;
};

export function CastBoard({ licenseId }: { licenseId: string }) {
  const client = useQueryClient();
  const board = useQuery({
    queryKey: ["casts", licenseId],
    queryFn: async () => readJson<Board>(await fetch(`/api/bff/productions/${licenseId}/casts`)),
  });
  const [name, setName] = useState("");
  const [castId, setCastId] = useState("");
  const [personId, setPersonId] = useState("");
  const [characterId, setCharacterId] = useState("");
  const [understudy, setUnderstudy] = useState(false);
  const create = useMutation({
    mutationFn: async () =>
      readJson(await fetch(`/api/bff/productions/${licenseId}/casts`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ name }),
      })),
    onSuccess: async () => {
      setName("");
      await client.invalidateQueries({ queryKey: ["casts", licenseId] });
    },
  });
  const place = useMutation({
    mutationFn: async () =>
      readJson(await fetch(`/api/bff/casts/${castId}/placements`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ userId: personId, characterId, understudy }),
      })),
    onSuccess: async () => {
      await client.invalidateQueries({ queryKey: ["casts", licenseId] });
    },
  });

  function submit(event: FormEvent, run: () => void) {
    event.preventDefault();
    run();
  }

  if (!board.data) return <p>{board.isError ? board.error.message : "Loading casts…"}</p>;
  return (
    <main id="main" className="mx-auto flex w-full max-w-3xl flex-col gap-6 px-4 py-6">
      <h1 className="text-3xl font-semibold">Casts</h1>
      {board.data.casts.map((cast) => (
        <section key={cast.id}>
          <h2 className="text-xl font-semibold">{cast.name}</h2>
          <ul>
            {cast.placements.map((placement) => (
              <li key={`${cast.id}-${placement.userId}-${placement.characterName}-${placement.understudy}`}>
                {placement.userId} · {placement.characterName} · {placement.understudy ? "understudy" : "principal"}
              </li>
            ))}
          </ul>
        </section>
      ))}
      {board.data.canManage ? (
        <>
          <form className="flex flex-col gap-3" onSubmit={(event) => submit(event, () => create.mutate())}>
            <Label htmlFor="cast-name">Cast name</Label>
            <Input id="cast-name" value={name} onChange={(event) => setName(event.target.value)} />
            <Button type="submit">Create cast</Button>
            {create.isError ? <p role="alert">{create.error.message}</p> : null}
          </form>
          <form className="flex flex-col gap-3" onSubmit={(event) => submit(event, () => place.mutate())}>
            <Label htmlFor="cast-choice">Cast list</Label>
            <select id="cast-choice" value={castId} onChange={(event) => setCastId(event.target.value)}>
              <option value="">Choose a cast</option>
              {board.data.casts.map((cast) => (
                <option key={cast.id} value={cast.id}>{cast.name}</option>
              ))}
            </select>
            <Label htmlFor="cast-person">Person</Label>
            <Input id="cast-person" value={personId} onChange={(event) => setPersonId(event.target.value)} />
            <Label htmlFor="cast-character">Character</Label>
            <select id="cast-character" value={characterId} onChange={(event) => setCharacterId(event.target.value)}>
              <option value="">Choose a character</option>
              {board.data.characters.map((character) => (
                <option key={character.id} value={character.id}>{character.name}</option>
              ))}
            </select>
            <label className="flex items-center gap-2 text-sm">
              <input type="checkbox" checked={understudy} onChange={(event) => setUnderstudy(event.target.checked)} />
              Understudy
            </label>
            <Button type="submit">Place</Button>
            {place.isError ? <p role="alert">{place.error.message}</p> : null}
          </form>
        </>
      ) : null}
    </main>
  );
}

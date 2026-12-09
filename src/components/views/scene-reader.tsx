import Link from "next/link";
import type { DeliveredScene } from "@/server/productions/script-delivery-service";

export function SceneReader({ licenseId, scene }: { licenseId: string; scene: DeliveredScene }) {
  return (
    <main id="main" className="mx-auto flex w-full max-w-3xl flex-col gap-4 px-4 py-6">
      <p>{scene.actTitle}</p>
      <h1 className="text-3xl font-semibold">{scene.title}</h1>
      {scene.locations.length ? <p>Locations: {scene.locations.join(", ")}</p> : null}
      {scene.characters.length ? <p>Characters: {scene.characters.join(", ")}</p> : null}
      {scene.lines.map((line, index) => (
        <p key={`${scene.id}-${index}`}>{line}</p>
      ))}
      <section className="flex flex-col gap-2">
        <h2 className="text-xl font-semibold">Production notes</h2>
        {scene.notes.map((note, index) => (
          <p key={`${scene.id}-note-${index}`}>{note}</p>
        ))}
      </section>
      <nav className="flex flex-col gap-2">
        {scene.previousId ? <Link href={`/app/productions/${licenseId}/scenes/${scene.previousId}`}>Previous</Link> : null}
        {scene.nextId ? <Link href={`/app/productions/${licenseId}/scenes/${scene.nextId}`}>Next</Link> : null}
        <a href={`/api/bff/productions/${licenseId}/scenes/${scene.id}/download`}>Download this scene</a>
        <a href={`/api/bff/productions/${licenseId}/script/download`}>Download the script</a>
        <Link href={`/app/productions/${licenseId}/order-scripts`}>Order scripts</Link>
      </nav>
    </main>
  );
}

import { notFound } from "next/navigation";
import { io } from "next/cache";
import { getProgramService } from "@/server/composition";
import { PROGRAM_PAPER } from "@/server/productions/program-service";

export const instant = false;

const FAMILIES = {
  serif: "Georgia, 'Times New Roman', serif",
  sans: "system-ui, sans-serif",
  mono: "ui-monospace, monospace",
} as const;

export default async function PublicProgramPage({ params }: { params: Promise<{ token: string }> }) {
  await io();
  const { token } = await params;
  const program = await getProgramService().getPublic(token);
  if (!program) notFound();
  const file = (kind: string) => `/programs/${token}/file?kind=${kind}`;
  return (
    <main
      id="main"
      data-font={program.font}
      style={{ fontFamily: FAMILIES[program.font], color: program.accent || undefined, backgroundColor: PROGRAM_PAPER }}
      className="mx-auto flex min-h-svh w-full max-w-3xl flex-col gap-8 px-4 py-8 text-neutral-950"
    >
      {program.coverPathname ? (
        program.coverPathname.endsWith(".pdf") ? (
          <a href={file("cover")}>Download cover PDF</a>
        ) : (
          <img alt="Cover" src={file("cover")} className="aspect-[3/4] w-full bg-neutral-100 object-contain" />
        )
      ) : null}
      <h1 className="text-4xl font-semibold">{program.title}</h1>
      {program.mode === "upload" && program.uploadPathname ? <a href={file("upload")}>Download program file</a> : null}
      {program.mode === "live" ? (
        <>
          {program.creators.length ? (
            <section className="flex flex-col gap-2">
              <h2 className="text-2xl font-semibold">Creators</h2>
              <ul>
                {program.creators.map((creator) => (
                  <li key={`${creator.kind}-${creator.name}`}>{creator.name}</li>
                ))}
              </ul>
            </section>
          ) : null}
          {program.scenes.length ? (
            <section className="flex flex-col gap-2">
              <h2 className="text-2xl font-semibold">Scenes</h2>
              <ul>
                {program.scenes.map((scene) => (
                  <li key={scene.title}>
                    {scene.title}
                    {scene.songs.length ? ` — ${scene.songs.join(", ")}` : ""}
                  </li>
                ))}
              </ul>
            </section>
          ) : null}
          {program.casts.length ? (
            <section className="flex flex-col gap-2">
              <h2 className="text-2xl font-semibold">Cast</h2>
              {program.casts.map((cast) => (
                <div key={cast.name}>
                  <h3 className="text-xl font-semibold">{cast.name}</h3>
                  <ul>
                    {cast.people.map((person) => (
                      <li key={`${cast.name}-${person.characterName}-${person.displayName}`}>
                        {person.displayName} · {person.characterName}
                        {person.understudy ? " · understudy" : ""}
                      </li>
                    ))}
                  </ul>
                </div>
              ))}
            </section>
          ) : null}
          {program.sponsors.length ? (
            <section className="flex flex-col gap-2">
              <h2 className="text-2xl font-semibold">Sponsors</h2>
              <ul>
                {program.sponsors.map((sponsor) => (
                  <li key={`${sponsor.name}-${sponsor.level}`}>
                    {sponsor.name}
                    {sponsor.level ? ` · ${sponsor.level}` : ""}
                  </li>
                ))}
              </ul>
            </section>
          ) : null}
        </>
      ) : null}
    </main>
  );
}

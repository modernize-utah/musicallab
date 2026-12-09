export type ScriptNames = {
  characters: Record<string, string>;
  ensembles: Record<string, string>;
};

const TOKEN = /\[\[([^[\]]*)\]\]/g;

export function interpolateScript(body: string, names: ScriptNames) {
  return body.replace(TOKEN, (match, inner: string) => {
    const parsed = /^(character|ensemble):(.+)$/.exec(inner);
    if (!parsed) {
      return match;
    }
    const table = parsed[1] === "character" ? names.characters : names.ensembles;
    return table[parsed[2] ?? ""] ?? "[missing name]";
  });
}

export function assertSpeakerTokens(body: string, characters: Set<string>, ensembles: Set<string>) {
  for (const match of body.matchAll(TOKEN)) {
    const parsed = /^(character|ensemble):([A-Za-z0-9_-]+)$/.exec(match[1] ?? "");
    if (!parsed) {
      throw new Error("That speaker token is not recognized");
    }
    const id = parsed[2] ?? "";
    if (parsed[1] === "character" && !characters.has(id)) {
      throw new Error("That character is not in this project");
    }
    if (parsed[1] === "ensemble" && !ensembles.has(id)) {
      throw new Error("That ensemble is not in this project");
    }
  }
}

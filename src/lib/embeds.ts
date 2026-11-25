const PROVIDERS: Array<[string, string]> = [
  ["youtube.com", "youtube"],
  ["youtu.be", "youtube"],
  ["vimeo.com", "vimeo"],
  ["loom.com", "loom"],
  ["wistia.com", "wistia"],
  ["wi.st", "wistia"],
  ["canva.com", "canva"],
  ["spotify.com", "spotify"],
  ["soundcloud.com", "soundcloud"],
];

export type LinkClassification = { embeddable: boolean; provider: string };

export function classifyLink(value: string): LinkClassification {
  let url: URL;
  try {
    url = new URL(value.trim());
  } catch {
    return { embeddable: false, provider: "" };
  }
  if (url.protocol !== "https:") {
    return { embeddable: false, provider: "" };
  }
  const host = url.hostname.replace(/^www\./, "").toLowerCase();
  for (const [domain, provider] of PROVIDERS) {
    if (host === domain || host.endsWith(`.${domain}`)) {
      return { embeddable: true, provider };
    }
  }
  if (/\.(mp3|mp4|webm|ogg)$/i.test(url.pathname)) {
    return { embeddable: true, provider: "file" };
  }
  return { embeddable: false, provider: "" };
}

export function embedSrc(value: string, provider: string): string | null {
  const classified = classifyLink(value);
  if (!classified.embeddable || classified.provider !== provider) {
    return null;
  }
  const url = new URL(value.trim());
  if (provider === "youtube") {
    const id = url.hostname === "youtu.be" ? url.pathname.slice(1) : url.searchParams.get("v");
    return id ? `https://www.youtube.com/embed/${encodeURIComponent(id)}` : null;
  }
  if (provider === "vimeo") {
    const id = url.pathname.split("/").filter(Boolean).at(-1);
    return id ? `https://player.vimeo.com/video/${encodeURIComponent(id)}` : null;
  }
  return url.toString();
}

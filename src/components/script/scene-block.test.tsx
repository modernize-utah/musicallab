/**
 * @jest-environment jsdom
 */
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { SceneBlock } from "@/components/script/scene-block";
import { mockFetch } from "@/test/render";
import type { WorkingScript } from "@/hooks/use-script";

const script: WorkingScript = {
  canWrite: true,
  characters: [{ id: "char_ada", name: "Ada" }],
  ensembles: [],
  locations: [],
  acts: [],
};

function renderScene() {
  let posts = 0;
  let puts = 0;
  const fetchMock = mockFetch({
    "/api/bff/lab-projects/proj/songs": (init) => {
      if (init?.method === "POST") {
        posts += 1;
        return { status: 201, body: { song: { id: "song_1" } } };
      }
      return { status: 404, body: { error: "Missing" } };
    },
    "/api/bff/lab-projects/proj/songs/song_1/singers": () => {
      puts += 1;
      return { status: 500, body: { error: "Singer missing" } };
    },
  });
  const client = new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } });
  render(
    <QueryClientProvider client={client}>
      <SceneBlock
        projectId="proj"
        scene={{ id: "scene_1", title: "Opening", presence: { characterIds: [], ensembleIds: [], locationIds: [] }, lines: [] }}
        script={script}
        songs={[]}
        onChange={() => undefined}
      />
    </QueryClientProvider>,
  );
  return {
    posts: () => posts,
    puts: () => puts,
    fetchMock,
  };
}

describe("SceneBlock song creation", () => {
  it("retries singers without creating a second song", async () => {
    const user = userEvent.setup();
    const calls = renderScene();

    await user.type(screen.getByLabelText("Song title"), "Harbor Song");
    await user.click(screen.getByRole("button", { name: (name) => name === "Add song" }));

    expect(await screen.findByText(/Harbor Song was created, but the singers did not save/)).toBeInTheDocument();
    expect(calls.posts()).toBe(1);

    await user.click(screen.getByRole("button", { name: (name) => name === "Add song" }));
    expect(await screen.findByText(/without creating another song/)).toBeInTheDocument();
    expect(calls.posts()).toBe(1);
    expect(calls.puts()).toBe(2);
  });
});

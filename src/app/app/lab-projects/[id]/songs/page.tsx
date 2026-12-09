import { SongList } from "@/components/views/song-list";

export const instant = false;
export const metadata = { title: "Songs" };

export default async function SongsPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <SongList projectId={id} />;
}

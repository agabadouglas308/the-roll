export type PostAuthor = { name: string; verification?: string | null };

export type PostMedia = {
  id?: string;
  url: string;
  kind: 'image' | 'video';
  sort?: number;
};

export type Post = {
  id: string;
  body: string;
  created_at: string;
  room_id: string | null;
  save_count: number;
  comment_count: number;
  saved_by_me?: boolean;
  author: PostAuthor | null;
  rooms?: { name: string } | null;
  media?: PostMedia[];
};

/** Shared select so every feed surface returns the same post shape. */
export const POST_SELECT = `
  id, body, created_at, room_id, save_count, comment_count,
  author:profiles!author_id(name, verification), rooms(name), post_saves(user_id),
  post_media(id, url, kind, sort)
`;

type RawPost = {
  id: string;
  body: string;
  created_at: string;
  room_id: string | null;
  save_count?: number | null;
  comment_count?: number | null;
  author?: PostAuthor | PostAuthor[] | null;
  rooms?: { name: string } | { name: string }[] | null;
  post_saves?: { user_id: string }[] | null;
  post_media?: PostMedia[] | null;
};

/** Normalise a Supabase row (joined relations may be arrays) into a Post. */
export function mapPost(row: unknown, userId: string): Post {
  const r = row as RawPost;
  const author = Array.isArray(r.author) ? (r.author[0] ?? null) : (r.author ?? null);
  const rooms = Array.isArray(r.rooms) ? (r.rooms[0] ?? null) : (r.rooms ?? null);
  const media = (r.post_media ?? [])
    .map(m => ({
      id: m.id,
      url: m.url,
      kind: m.kind === 'video' ? ('video' as const) : ('image' as const),
      sort: m.sort ?? 0,
    }))
    .sort((a, b) => a.sort - b.sort);

  return {
    id: r.id,
    body: r.body,
    created_at: r.created_at,
    room_id: r.room_id,
    save_count: r.save_count ?? 0,
    comment_count: r.comment_count ?? 0,
    author,
    rooms,
    media,
    saved_by_me: (r.post_saves ?? []).some(s => s.user_id === userId),
  };
}

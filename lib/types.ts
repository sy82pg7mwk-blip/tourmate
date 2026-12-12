export type Tour = "men" | "women";

export type Profile = {
  id: string;
  name: string;
  country: string;
  tour: Tour;
  whatsapp: string | null;
  telegram: string | null;
  instagram: string | null;
  avatar_url: string | null;
  is_admin: boolean;
};

/** Public info about a player shown next to posts and chat messages */
export type Author = Pick<Profile, "id" | "name" | "country" | "tour" | "whatsapp" | "telegram" | "instagram" | "avatar_url">;

export const AUTHOR_COLS = "id,name,country,tour,whatsapp,telegram,instagram,avatar_url";

/** A place where tournaments are held (e.g. "Monastir", Tunisia) */
export type Section = {
  id: string;
  name: string;
  country: string | null;
  flag: string | null;
  sort_order: number;
};

export type PostCategory = "roommate" | "transfer" | "practice" | "stringing" | "bring_sell";

export type Post = {
  id: string;
  section_id: string;
  user_id: string;
  category: PostCategory;
  body: string;
  event_date: string | null;
  price: string | null;
  is_closed: boolean;
  created_at: string;
};

export type Message = {
  id: string;
  section_id: string | null; // place chat…
  thread_id: string | null; // …or private chat
  user_id: string;
  body: string;
  reply_to: string | null;
  image_url: string | null;
  edited_at: string | null;
  created_at: string;
};

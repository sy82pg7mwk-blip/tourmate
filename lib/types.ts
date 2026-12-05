export type Tour = "men" | "women";

export type Profile = {
  id: string;
  name: string;
  country: string;
  tour: Tour;
  whatsapp: string | null;
  telegram: string | null;
  instagram: string | null;
};

export type Tournament = {
  id: string;
  name: string;
  city: string;
  country: string;
  category: string;
  start_date: string;
  end_date: string;
  created_by: string;
};

export type Attendance = {
  id: string;
  tournament_id: string;
  user_id: string;
  arrival_date: string;
  departure_date: string;
};

export type PostCategory = "roommate" | "transfer" | "practice" | "stringing" | "bring_sell";

export type Post = {
  id: string;
  tournament_id: string;
  user_id: string;
  category: PostCategory;
  body: string;
  event_date: string | null;
  price: string | null;
  is_closed: boolean;
  created_at: string;
};

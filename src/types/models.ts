export type DrinkCategoryId =
  | 'beer'
  | 'soju_sake'
  | 'cocktails'
  | 'wine'
  | 'seltzer_cider'
  | 'spirits'
  | 'non_alcoholic';

export type DrinkIconKey =
  | 'pint'
  | 'bottle'
  | 'can'
  | 'soju'
  | 'wine'
  | 'champagne'
  | 'martini'
  | 'rocks'
  | 'highball'
  | 'shot'
  | 'mug'
  | 'cup';

export interface DrinkItem {
  id: string;
  name: string;
  category: DrinkCategoryId;
  icon: DrinkIconKey;
  liquidColor: string;
  keywords: string[];
}

export interface Profile {
  id: string;
  username: string;
  display_name: string;
  avatar_color: string;
  avatar_url?: string | null;
  username_updated_at?: string | null;
  expo_push_token?: string | null;
  created_at?: string;
}

export interface Reaction {
  id: string;
  checkin_id: string;
  user_id: string;
  emoji: string;
  created_at: string;
}

export interface Checkin {
  id: string;
  user_id: string;
  drink_id: string;
  drink_name: string;
  drink_category: DrinkCategoryId;
  note: string | null;
  back_photo_url: string | null;
  front_photo_url: string | null;
  latitude: number | null;
  longitude: number | null;
  location_name: string | null;
  created_at: string;
  profile?: Profile;
  reactions?: Reaction[];
}

export interface Friendship {
  id: string;
  requester_id: string;
  addressee_id: string;
  status: 'pending' | 'accepted';
  created_at: string;
  requester?: Profile;
  addressee?: Profile;
}

export type DrinkCategoryId =
  | 'beer'
  | 'soju_sake'
  | 'cocktails'
  | 'wine'
  | 'seltzer_cider'
  | 'spirits'
  | 'non_alcoholic'
  | 'other';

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
  invite_verified?: boolean;
  created_at?: string;
}

export interface Reaction {
  id: string;
  checkin_id: string;
  user_id: string;
  emoji: string;
  created_at: string;
  profile?: Profile;
}

export interface CheckinTag {
  checkin_id: string;
  tagged_user_id: string;
  created_at?: string;
  profile?: Profile;
}

export interface CommentLike {
  id: string;
  comment_id: string;
  user_id: string;
  created_at: string;
}

export interface Comment {
  id: string;
  checkin_id: string;
  user_id: string;
  body: string;
  created_at: string;
  profile?: Profile;
  likes?: CommentLike[];
}

export interface InviteCode {
  code: string;
  created_by: string | null;
  max_uses: number;
  use_count: number;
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
  tags?: CheckinTag[];
  comments?: Comment[];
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

export type ActivityType =
  | 'reaction'
  | 'comment'
  | 'comment_like'
  | 'tag'
  | 'friend_request';

export interface ActivityItem {
  id: string;
  type: ActivityType;
  created_at: string;
  actor: Profile | null;
  actor_id: string;
  checkin_id?: string | null;
  drink_name?: string | null;
  photo_url?: string | null;
  snippet?: string | null;
  emoji?: string | null;
}

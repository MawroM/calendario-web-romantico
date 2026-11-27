export type LoveProgress = {
  space_id: string
  user_id: string
  day_index: number
  completed_at: string | null
  answer: string | null
  photo_path: string | null
  photo_url?: string
  owner_seen_at?: string | null
}

export type LoveTravelPostcard = {
  id: string
  space_id: string
  user_id: string
  photo_path: string
  photo_url?: string
  caption: string | null
  created_at: string
  owner_seen_at?: string | null
}

export type LoveSpace = {
  id: string
  name: string
  created_by: string
}

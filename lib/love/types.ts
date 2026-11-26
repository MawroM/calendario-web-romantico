export type LoveProgress = {
  space_id: string
  user_id: string
  day_index: number
  completed_at: string | null
  answer: string | null
  photo_path: string | null
  photo_url?: string
}

export type LoveSpace = {
  id: string
  name: string
  created_by: string
}

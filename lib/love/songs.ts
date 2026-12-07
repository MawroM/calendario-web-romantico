export type SpotifySongOption = {
  id: string
  label: string
}

const spotifySongsByDay: Record<number, SpotifySongOption[]> = {
  13: [
    { id: '0815caqt2Lytro5EIzMufT', label: 'Canción 1' },
    { id: '1NeLwFETswx8Fzxl2AFl91', label: 'Canción 2' },
    { id: '4IoYz8XqqdowINzfRrFnhi', label: 'Canción 3' },
  ],
  28: [
    { id: '5fVZC9GiM4e8vu99W0Xf6J', label: 'Canción 1' },
    { id: '2hShdJova68Ea7tMC1PGRf', label: 'Canción 2' },
    { id: '0IedgQjjJ8Ad4B3UDQ5Lyn', label: 'Canción 3' },
  ],
}

const choicePrefix = 'spotify-track:'

export function getSpotifySongs(day: number) {
  return spotifySongsByDay[day] ?? []
}

export function encodeSpotifyChoice(trackId: string) {
  return `${choicePrefix}${trackId}`
}

export function getSpotifyChoice(answer: string | null | undefined, day: number) {
  if (!answer?.startsWith(choicePrefix)) return null
  const trackId = answer.slice(choicePrefix.length)
  return getSpotifySongs(day).find((song) => song.id === trackId) ?? null
}

export function getSpotifyEmbedUrl(trackId: string) {
  return `https://open.spotify.com/embed/track/${trackId}?utm_source=generator&theme=0`
}

export function getSpotifyTrackUrl(trackId: string) {
  return `https://open.spotify.com/track/${trackId}`
}

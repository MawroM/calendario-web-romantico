import { getSpainDateParts } from './spain-time'

export type SeasonalEffect = 'christmas' | 'newyear' | null

export function getSeasonalEffect(timestamp: number | null): SeasonalEffect {
  if (timestamp === null) return null
  const { monthIndex: month, day } = getSpainDateParts(timestamp)
  if ((month === 11 && day === 31) || (month === 0 && day === 1)) return 'newyear'
  if ((month === 11 && day >= 24 && day <= 30) || (month === 0 && day >= 2 && day <= 11)) return 'christmas'
  return null
}

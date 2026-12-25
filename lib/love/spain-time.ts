export const SPAIN_TIME_ZONE = 'Europe/Madrid'

const madridFormatter = new Intl.DateTimeFormat('en-GB', {
  timeZone: SPAIN_TIME_ZONE,
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
  hour: '2-digit',
  minute: '2-digit',
  second: '2-digit',
  hourCycle: 'h23',
})

function madridPartsAt(timestamp: number) {
  const values: Record<string, number> = {}
  for (const part of madridFormatter.formatToParts(new Date(timestamp))) {
    if (part.type !== 'literal') values[part.type] = Number(part.value)
  }
  return { year: values.year, month: values.month, day: values.day, hour: values.hour, minute: values.minute, second: values.second }
}

export function getSpainDateParts(timestamp: number) {
  const { year, month, day } = madridPartsAt(timestamp)
  return { year, monthIndex: month - 1, day }
}

export function getSpainMidnightTimestamp(year: number, monthIndex: number, day: number) {
  const utcGuess = Date.UTC(year, monthIndex, day)
  const local = madridPartsAt(utcGuess)
  const localAsUtc = Date.UTC(local.year, local.month - 1, local.day, local.hour, local.minute, local.second)
  const offset = localAsUtc - utcGuess
  return utcGuess - offset
}

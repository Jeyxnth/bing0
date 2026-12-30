/** From October on, the card being planned is next year's. */
export function defaultYear(now: Date = new Date()): number {
  const y = now.getFullYear()
  return now.getMonth() >= 9 ? y + 1 : y
}

/** The two years a visitor can create a card for: this year and next. */
export function selectableYears(now: Date = new Date()): [number, number] {
  const y = now.getFullYear()
  return [y, y + 1]
}

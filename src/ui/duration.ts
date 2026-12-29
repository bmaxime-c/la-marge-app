// Durée en minutes, écrite comme « 5 h 30 ». Les espaces insécables évitent une coupure en fin de ligne.
export function duration(total: number) {
  const hours = Math.floor(total / 60)
  const rest = total % 60
  if (!hours) return rest + '\u00a0min'
  return hours + '\u00a0h' + (rest ? '\u00a0' + String(rest).padStart(2, '0') : '')
}

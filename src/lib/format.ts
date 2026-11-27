export function ago(min: number): string {
  if (min < 1) return 'agora'
  if (min < 60) return `há ${min} min`
  const h = Math.floor(min / 60)
  return `há ${h} h`
}

export function litros(n: number): string {
  return new Intl.NumberFormat('pt-PT').format(n) + ' L'
}
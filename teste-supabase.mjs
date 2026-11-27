import { readFileSync } from 'node:fs'

const env = Object.fromEntries(
  readFileSync('.env.local', 'utf8')
    .split(/\r?\n/)
    .filter((l) => l.includes('='))
    .map((l) => {
      const i = l.indexOf('=')
      return [l.slice(0, i).trim(), l.slice(i + 1).trim()]
    }),
)

try {
  const r = await fetch(env.VITE_SUPABASE_URL + '/auth/v1/health', { headers: { apikey: env.VITE_SUPABASE_ANON_KEY } })
  console.log('Estado HTTP:', r.status)
  console.log((await r.text()).slice(0, 200))
  console.log(r.ok ? 'LIGACAO OK' : 'LIGACAO FALHOU')
} catch (e) {
  console.log('LIGACAO FALHOU:', e.message)
}
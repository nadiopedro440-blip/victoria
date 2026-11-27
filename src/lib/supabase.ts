import { createClient } from '@supabase/supabase-js'

const url = import.meta.env.VITE_SUPABASE_URL as string | undefined
const chave = import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined

if (!url || !chave) {
  console.error('Falta VITE_SUPABASE_URL / VITE_SUPABASE_ANON_KEY em .env.local (reinicia o npm run dev).')
}

export const supabase = createClient(url ?? 'http://localhost', chave ?? 'sem-chave')
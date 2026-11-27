function hashSimples(t: string): string {
  let out = ''
  for (let s = 0; s < 8; s++) {
    let h = 2166136261 ^ (s * 16777619)
    for (let i = 0; i < t.length; i++) {
      h ^= t.charCodeAt(i)
      h = Math.imul(h, 16777619)
    }
    out += (h >>> 0).toString(16).padStart(8, '0')
  }
  return out
}

export async function sha256(texto: string): Promise<string> {
  if (globalThis.crypto?.subtle) {
    const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(texto))
    return Array.from(new Uint8Array(buf)).map((b) => b.toString(16).padStart(2, '0')).join('')
  }
  return hashSimples(texto)
}
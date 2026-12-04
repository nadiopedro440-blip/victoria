export function gerarSenha(): string {
  const c = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789'
  const b = new Uint32Array(14)
  crypto.getRandomValues(b)
  return Array.from(b, (x) => c.charAt(x % c.length)).join('')
}
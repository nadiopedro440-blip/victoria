import { useEffect, useRef, useState } from 'react'
import { Html5Qrcode } from 'html5-qrcode'

export default function QrLeitor({ onLido, onFechar }: { onLido: (texto: string) => void; onFechar: () => void }) {
  const [erro, setErro] = useState('')
  const cb = useRef(onLido)
  cb.current = onLido

  useEffect(() => {
    let lido = false
    let arranque: Promise<unknown> | null = null
    const leitor = new Html5Qrcode('v360-qr')
    const t = window.setTimeout(() => {
      arranque = leitor
        .start(
          { facingMode: 'environment' },
          { fps: 10, qrbox: { width: 240, height: 240 } },
          (texto) => {
            if (lido) return
            lido = true
            cb.current(texto)
          },
          () => {},
        )
      arranque.catch(() => setErro('Não foi possível usar a câmara (permissão negada, sem câmara, ou página sem HTTPS). Escreva a matrícula.'))
    }, 150)
    return () => {
      window.clearTimeout(t)
      if (arranque) void arranque.then(() => leitor.stop()).then(() => leitor.clear()).catch(() => {})
    }
  }, [])

  return (
    <div className="mt-4 rounded-lg border border-line bg-elevated/50 p-3">
      <div id="v360-qr" className="mx-auto w-full max-w-sm overflow-hidden rounded-lg" />
      {erro && <div className="mt-3 rounded-lg border border-danger/30 bg-danger/10 px-3.5 py-2.5 text-sm text-danger">{erro}</div>}
      <button type="button" className="btn mt-3 w-full" onClick={onFechar}>Fechar câmara</button>
    </div>
  )
}
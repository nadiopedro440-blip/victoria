import { useEffect, useState } from 'react'
import QRCode from 'qrcode'

export default function QrOperacao({ valor, tamanho = 120 }: { valor: string; tamanho?: number }) {
  const [src, setSrc] = useState('')
  useEffect(() => {
    let vivo = true
    QRCode.toDataURL(valor, { margin: 1, width: tamanho * 2 })
      .then((s) => { if (vivo) setSrc(s) })
      .catch(() => { if (vivo) setSrc('') })
    return () => { vivo = false }
  }, [valor, tamanho])
  return src ? <img src={src} alt={`QR ${valor}`} width={tamanho} height={tamanho} className="rounded bg-white p-1" /> : null
}
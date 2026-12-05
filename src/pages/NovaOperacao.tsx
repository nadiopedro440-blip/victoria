import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import PageHeader from '@/components/ui/PageHeader'
import Section from '@/components/ui/Section'
import MapaSelecao, { type Ponto } from '@/components/MapaSelecao'
import TesteHardware from '@/components/TesteHardware'
import { viaturas, dispositivos } from '@/data/cadastros'
import { useDados } from '@/lib/dados'
import { supabase } from '@/lib/supabase'
import { criarOperacaoCompleta, registarLocal } from '@/lib/acoes'

interface Local { id: string; nome: string; tipo: string; lat: number; lng: number; telefone?: string | null; contacto_nome?: string | null }
interface Opcao { chave: string; fonte: 'guardada' | 'sugerida'; nome: string; km: number; min?: number; pontos: Ponto[]; rota?: string }

const campo = 'mt-1 block w-full rounded-lg border border-line bg-elevated px-3 py-2.5 text-[13px]'
const TIPOS: Record<string, string> = { terminal: 'Terminal de abastecimento', cliente_final: 'Cliente final' }
const num = (s: string) => Number(s.replace(',', '.'))
const rad = (g: number) => (g * Math.PI) / 180
const km = (a: Ponto, b: Ponto) => {
  const h = Math.sin(rad(b[0] - a[0]) / 2) ** 2 + Math.cos(rad(a[0])) * Math.cos(rad(b[0])) * Math.sin(rad(b[1] - a[1]) / 2) ** 2
  return 12742 * Math.asin(Math.sqrt(h))
}
const tamanho = (p: Ponto[]) => p.slice(1).reduce((s, x, i) => s + km(p[i]!, x), 0)

function Escolha({ label, locais, valor, onEscolher, onNovo }: { label: string; locais: Local[]; valor: string; onEscolher: (id: string) => void; onNovo: (nome: string) => void }) {
  const [q, setQ] = useState('')
  const [aberto, setAberto] = useState(false)
  const sel = locais.find((l) => l.id === valor)
  const lista = locais.filter((l) => `${l.nome} ${l.id}`.toLowerCase().includes(q.trim().toLowerCase())).slice(0, 8)
  return (
    <div className="relative">
      <span className="text-xs text-muted">{label} *</span>
      <input
        className={campo} placeholder="Escreva para pesquisar…" value={aberto ? q : (sel?.nome ?? '')}
        onFocus={() => { setAberto(true); setQ('') }} onChange={(e) => setQ(e.target.value)} onBlur={() => window.setTimeout(() => setAberto(false), 150)}
      />
      {aberto && (
        <ul className="absolute z-20 mt-1 w-full rounded-lg border border-line bg-surface shadow-lg max-h-64 overflow-auto">
          {lista.map((l) => (
            <li key={l.id}>
              <button type="button" className="w-full text-left px-3 py-2 text-[13px] hover:bg-ink/[0.05]" onMouseDown={() => { onEscolher(l.id); setAberto(false) }}>
                <span className="font-medium">{l.nome}</span> <span className="text-muted text-xs">· {TIPOS[l.tipo] ?? l.tipo}</span>
              </button>
            </li>
          ))}
          <li>
            <button type="button" className="w-full text-left px-3 py-2 text-[13px] text-brand font-semibold hover:bg-ink/[0.05]" onMouseDown={() => { onNovo(q.trim()); setAberto(false) }}>
              + Criar novo local{q.trim() ? `: ${q.trim()}` : ''}
            </button>
          </li>
        </ul>
      )}
    </div>
  )
}

export default function NovaOperacao() {
  useDados()
  const [locais, setLocais] = useState<Local[]>([])
  const [origem, setOrigem] = useState('')
  const [destino, setDestino] = useState('')
  const [novo, setNovo] = useState<{ para: 'origem' | 'destino' } | null>(null)
  const [nNome, setNNome] = useState('')
  const [nTipo, setNTipo] = useState('cliente_final')
  const [nLat, setNLat] = useState('')
  const [nLng, setNLng] = useState('')
  const [nContacto, setNContacto] = useState('')
  const [nTel, setNTel] = useState('')
  const [nNif, setNNif] = useState('')
  const [matricula, setMatricula] = useState('')
  const [combustivel, setCombustivel] = useState('Gasóleo')
  const [litros, setLitros] = useState('')
  const [peso, setPeso] = useState('')
  const [opcoes, setOpcoes] = useState<Opcao[]>([])
  const [escolha, setEscolha] = useState('')
  const [aProcurar, setAProcurar] = useState(false)
  const [aviso, setAviso] = useState('')
  const [msg, setMsg] = useState<{ ok: boolean; t: string } | null>(null)
  const [feito, setFeito] = useState<{ id: string; hw: boolean } | null>(null)
  const [aEnviar, setAEnviar] = useState(false)
  const [k, setK] = useState(0)

  useEffect(() => {
    let vivo = true
    void supabase.from('locais').select('id, nome, tipo, lat, lng, telefone, contacto_nome').eq('aprovacao', 'aprovado').order('nome')
      .then(({ data }) => { if (vivo) setLocais((data ?? []) as Local[]) })
    return () => { vivo = false }
  }, [k])

  const lo = locais.find((l) => l.id === origem)
  const ld = locais.find((l) => l.id === destino)
  const aptas = viaturas.filter((v) => v.aprovacao === 'ativa' && v.motoristaId)
  const viat = aptas.find((v) => v.matricula === matricula)
  const hwOff = viat ? (dispositivos.find((d) => d.id === viat.dispositivo)?.ultimaComunicacaoMin ?? 9999) >= 15 : false

  useEffect(() => {
    setOpcoes([])
    setEscolha('')
    setAviso('')
    if (!lo || !ld) return
    let vivo = true
    setAProcurar(true)
    void (async () => {
      const out: Opcao[] = []
      const { data } = await supabase.from('rota_modelos').select('id, nome, trajeto').eq('origem_id', lo.id).eq('destino_id', ld.id).not('trajeto', 'is', null)
      for (const r of (data ?? []) as { id: string; nome: string; trajeto: Ponto[] }[]) {
        out.push({ chave: r.id, fonte: 'guardada', nome: r.nome, km: tamanho(r.trajeto), pontos: r.trajeto.slice(1, -1), rota: r.id })
      }
      try {
        const u = `https://router.project-osrm.org/route/v1/driving/${lo.lng},${lo.lat};${ld.lng},${ld.lat}?alternatives=true&overview=full&geometries=geojson`
        const j = (await (await fetch(u)).json()) as { routes?: { distance: number; duration: number; geometry: { coordinates: [number, number][] } }[] }
        ;(j.routes ?? []).forEach((r, i) => {
          const c = r.geometry.coordinates
          const passo = Math.max(1, Math.ceil(c.length / 250))
          const pts = c.filter((_, x) => x % passo === 0 || x === c.length - 1).map((p): Ponto => [Number(p[1].toFixed(6)), Number(p[0].toFixed(6))])
          if (pts.length >= 2) out.push({ chave: `osrm${i}`, fonte: 'sugerida', nome: `Rota sugerida ${i + 1}`, km: r.distance / 1000, min: Math.round(r.duration / 60), pontos: pts })
        })
      } catch {
        if (vivo) setAviso('Não foi possível obter rotas sugeridas (sem ligação ao serviço de rotas). Se houver rotas guardadas, aparecem abaixo.')
      }
      out.sort((a, b) => a.km - b.km)
      if (vivo) { setOpcoes(out); setEscolha(out[0]?.chave ?? ''); setAProcurar(false) }
    })()
    return () => { vivo = false }
  }, [lo?.id, ld?.id])

  const op = opcoes.find((o) => o.chave === escolha)

  const usarMinha = () => {
    if (!navigator.geolocation) return
    navigator.geolocation.getCurrentPosition((p) => { setNLat(p.coords.latitude.toFixed(6)); setNLng(p.coords.longitude.toFixed(6)) }, () => setMsg({ ok: false, t: 'Não foi possível obter a localização. Clique no mapa.' }), { enableHighAccuracy: true, timeout: 15000 })
  }

  const criarLocal = async () => {
    if (!novo) return
    if (nTipo === 'cliente_final' && (!nContacto.trim() || !nTel.trim())) { setMsg({ ok: false, t: 'Indique a pessoa de contacto e o telefone do recetor.' }); return }
    if (!nNome.trim() || nLat === '' || nLng === '') { setMsg({ ok: false, t: 'Indique o nome e marque o ponto exacto no mapa.' }); return }
    setAEnviar(true)
    setMsg(null)
    const r = await registarLocal({ nome: nNome, tipo: nTipo, lat: num(nLat), lng: num(nLng), morada: '', contacto: nContacto, telefone: nTel, nif: nNif })
    setAEnviar(false)
    if (!r.ok) { setMsg({ ok: false, t: r.erro ?? 'Não foi possível criar o local.' }); return }
    const id = String(r.dados)
    if (novo.para === 'origem') setOrigem(id)
    else setDestino(id)
    setNovo(null); setNNome(''); setNLat(''); setNLng(''); setNContacto(''); setNTel(''); setNNif('')
    setK((x) => x + 1)
  }

  const criar = async () => {
    if (!matricula || !lo || !ld || !op || !(num(litros) > 0) || !(num(peso) > 0)) { setMsg({ ok: false, t: 'Preencha a viatura, a carga, o peso de saída, a origem, o destino e escolha uma rota.' }); return }
    setAEnviar(true)
    setMsg(null)
    const r = await criarOperacaoCompleta({
      matricula, combustivel, litros: Math.round(num(litros)), peso: num(peso), origem: lo.id, destino: ld.id,
      rota: op.rota ?? '', trajeto: op.rota ? null : op.pontos, nomeRota: op.rota ? '' : `${lo.nome} → ${ld.nome}`,
    })
    setAEnviar(false)
    if (!r.ok) { setMsg({ ok: false, t: r.erro ?? 'Não foi possível criar a operação.' }); return }
    setFeito({ id: r.dados?.id ?? '', hw: Boolean(r.dados?.hardware_ativo) })
  }

  const marcaO = useMemo(() => (lo ? { nome: `Origem · ${lo.nome}`, lat: lo.lat, lng: lo.lng } : null), [lo])
  const marcaD = useMemo(() => (ld ? { nome: `Destino · ${ld.nome}`, lat: ld.lat, lng: ld.lng } : null), [ld])
  const pontoNovo: Ponto[] = nLat !== '' && nLng !== '' && !Number.isNaN(num(nLat)) && !Number.isNaN(num(nLng)) ? [[num(nLat), num(nLng)]] : []

  if (feito) {
    return (
      <>
        <PageHeader title="Nova operação" />
        <Section title={`Operação ${feito.id} criada`}>
          {!feito.hw && <div className="mb-4 rounded-lg border border-warn/40 bg-warn/10 px-3.5 py-2.5 text-sm">O hardware desta viatura não está a comunicar com a plataforma. Abriu-se um alerta e a operação ficou com risco elevado.</div>}
          <p className="text-[13.5px] text-muted">O peso de saída ficou declarado. O motorista já pode iniciar a viagem no telemóvel.</p>
          <div className="mt-4 flex gap-2"><Link to={`/operacoes/${feito.id}`} className="btn btn-primary">Abrir operação</Link><button className="btn" onClick={() => { setFeito(null); setOrigem(''); setDestino(''); setLitros(''); setPeso('') }}>Criar outra</button></div>
        </Section>
      </>
    )
  }

  return (
    <>
      <PageHeader title="Nova operação" subtitle="Escolha a viatura, a origem e o destino. A plataforma sugere as melhores rotas e você escolhe." />
      <Section className="mb-4" title="Viatura e carga">
        <div className="grid gap-4 sm:grid-cols-3">
          <label className="block">
            <span className="text-xs text-muted">Viatura (ativa, com motorista) *</span>
            <select className={campo} value={matricula} onChange={(e) => setMatricula(e.target.value)}>
              <option value="">Seleccionar…</option>
              {aptas.map((v) => <option key={v.matricula} value={v.matricula}>{v.matricula}</option>)}
            </select>
          </label>
          <label className="block">
            <span className="text-xs text-muted">Combustível *</span>
            <select className={campo} value={combustivel} onChange={(e) => setCombustivel(e.target.value)}>
              {['Gasolina', 'Gasóleo', 'Petróleo iluminante'].map((c) => <option key={c}>{c}</option>)}
            </select>
          </label>
          <label className="block"><span className="text-xs text-muted">Peso de saída (kg) *</span><input className={campo} inputMode="decimal" value={peso} onChange={(e) => setPeso(e.target.value)} /></label>
          <label className="block"><span className="text-xs text-muted">Quantidade (litros) *</span><input className={campo} inputMode="numeric" value={litros} onChange={(e) => setLitros(e.target.value)} /></label>
        </div>
        {hwOff && <div className="mt-4 rounded-lg border border-warn/40 bg-warn/10 px-3.5 py-2.5 text-sm">O hardware desta viatura não está a comunicar. Pode criar a operação, mas ela segue com risco elevado.</div>}
      </Section>

      {matricula && <TesteHardware matricula={matricula} />}

      <Section className="mb-4" title="Origem e destino" subtitle="Escreva para pesquisar os locais já criados, ou crie um novo no mapa">
        <div className="grid gap-4 sm:grid-cols-2">
          <Escolha label="Origem (terminal)" locais={locais} valor={origem} onEscolher={setOrigem} onNovo={(n) => { setNovo({ para: 'origem' }); setNNome(n); setNTipo('terminal') }} />
          <Escolha label="Destino (cliente final)" locais={locais.filter((l) => l.id !== origem)} valor={destino} onEscolher={setDestino} onNovo={(n) => { setNovo({ para: 'destino' }); setNNome(n); setNTipo('cliente_final') }} />
        </div>
        {ld && (ld.tipo === 'cliente_final') && (
          <p className={'mt-3 text-xs ' + (ld.telefone ? 'text-muted' : 'text-warn')}>
            {ld.telefone ? `Recetor: ${ld.contacto_nome ?? '—'} · ${ld.telefone}. Recebe o link do código de entrega quando o camião chegar.` : 'Este cliente não tem telefone registado: o código de entrega não será enviado automaticamente.'}
          </p>
        )}
        {novo && (
          <div className="mt-4 rounded-lg border border-line bg-elevated/50 p-4">
            <div className="text-[13.5px] font-semibold mb-3">Novo local ({novo.para === 'origem' ? 'origem' : 'destino'})</div>
            <div className="grid gap-4 sm:grid-cols-2">
              <label className="block"><span className="text-xs text-muted">Nome *</span><input className={campo} value={nNome} onChange={(e) => setNNome(e.target.value)} /></label>
              <label className="block">
                <span className="text-xs text-muted">Tipo *</span>
                <select className={campo} value={nTipo} onChange={(e) => setNTipo(e.target.value)}>{Object.entries(TIPOS).map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select>
              </label>
            </div>
            {nTipo === 'cliente_final' && (
              <div className="mt-3 grid gap-4 sm:grid-cols-3">
                <label className="block"><span className="text-xs text-muted">Pessoa de contacto *</span><input className={campo} value={nContacto} onChange={(e) => setNContacto(e.target.value)} /></label>
                <label className="block"><span className="text-xs text-muted">Telefone do recetor * (recebe o código)</span><input className={campo} inputMode="tel" placeholder="9xx xxx xxx" value={nTel} onChange={(e) => setNTel(e.target.value)} /></label>
                <label className="block"><span className="text-xs text-muted">NIF</span><input className={campo} value={nNif} onChange={(e) => setNNif(e.target.value)} /></label>
              </div>
            )}
            <div className="mt-3"><MapaSelecao modo="ponto" valor={pontoNovo} onChange={(v) => { const p = v[0]; if (p) { setNLat(String(p[0])); setNLng(String(p[1])) } }} altura="h-[300px]" /></div>
            <div className="mt-3 flex flex-wrap gap-2">
              <button className="btn btn-primary" disabled={aEnviar} onClick={() => void criarLocal()}>Guardar local</button>
              <button className="btn" onClick={usarMinha}>Usar a minha localização</button>
              <button className="btn" onClick={() => setNovo(null)}>Cancelar</button>
            </div>
          </div>
        )}
      </Section>

      {lo && ld && (
        <Section className="mb-4" title="Rota autorizada" subtitle="Ordenadas da mais curta para a mais longa. Escolha uma.">
          {aProcurar && <div className="text-sm text-muted">A procurar rotas…</div>}
          {aviso && <div className="mb-3 rounded-lg border border-warn/40 bg-warn/10 px-3.5 py-2.5 text-sm">{aviso}</div>}
          {!aProcurar && opcoes.length === 0 && <div className="text-sm text-muted">Sem rotas disponíveis para este par de locais.</div>}
          <div className="space-y-2">
            {opcoes.map((o, i) => (
              <label key={o.chave} className={'flex items-center gap-3 rounded-lg border px-3.5 py-3 cursor-pointer ' + (escolha === o.chave ? 'border-brand bg-brand/5' : 'border-line')}>
                <input type="radio" name="rota" checked={escolha === o.chave} onChange={() => setEscolha(o.chave)} />
                <div className="flex-1 min-w-0">
                  <div className="text-[13.5px] font-semibold">{o.nome}{i === 0 ? ' · mais curta' : ''}</div>
                  <div className="text-xs text-muted">{o.fonte === 'guardada' ? 'Rota já utilizada' : 'Rota sugerida'} · {o.km.toFixed(1)} km{o.min ? ` · cerca de ${o.min} min` : ''}</div>
                </div>
              </label>
            ))}
          </div>
          {op && <div className="mt-4"><MapaSelecao modo="linha" valor={op.pontos} onChange={() => {}} origem={marcaO} destino={marcaD} altura="h-[340px]" /></div>}
        </Section>
      )}

      {msg && <div className={'mb-4 rounded-lg border px-3.5 py-2.5 text-sm ' + (msg.ok ? 'border-ok/30 bg-ok/10 text-ok' : 'border-danger/30 bg-danger/10 text-danger')}>{msg.t}</div>}
      <button className="btn btn-primary !py-3" disabled={aEnviar} onClick={() => void criar()}>Criar operação</button>
    </>
  )
}
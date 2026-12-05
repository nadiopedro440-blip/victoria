import { useState } from 'react'
import UtilizadoresContas from '@/pages/UtilizadoresContas'
import Registos from '@/pages/Registos'

export default function Utilizadores() {
  const [aba, setAba] = useState<'contas' | 'registos'>('contas')
  return (
    <>
      <div className="mb-4 flex gap-2">
        <button type="button" className={aba === 'contas' ? 'btn btn-primary' : 'btn'} onClick={() => setAba('contas')}>Contas de acesso</button>
        <button type="button" className={aba === 'registos' ? 'btn btn-primary' : 'btn'} onClick={() => setAba('registos')}>Novo registo</button>
      </div>
      {aba === 'contas' ? <UtilizadoresContas /> : <Registos />}
    </>
  )
}
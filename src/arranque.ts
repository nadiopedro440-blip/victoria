import { iniciarDados } from '@/lib/dados'

iniciarDados().finally(() => {
  void import('./main')
})
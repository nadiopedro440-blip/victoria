# VICTORIA360: contrato do dispositivo (ESP32 ou unidade real)

Todas as chamadas são POST HTTPS para `<URL do projecto>/rest/v1/rpc/<função>` com os cabeçalhos:

    apikey: <chave anon>
    Authorization: Bearer <chave anon>
    Content-Type: application/json

A chave anon é pública. A segurança está na chave do dispositivo, entregue no emparelhamento.

## 1. Emparelhar (uma só vez)

`emparelhar_dispositivo`

    {"p_codigo": "1234-5678-9012-3456", "p_firmware": "1.0.0"}

Resposta certa: `{"dispositivo": "DV-1002", "chave": "…", "matricula": "LD-00-00-AA"}`.
Resposta de erro: `{"erro": "…"}`.

Guardar `dispositivo` e `chave` em memória não volátil (NVS). Apagar o código. O código é de uso único e vale 30 dias.
Depois de emparelhar, a viatura fica "hardware ligado" e aguarda aprovação do administrador.

## 2. Eventos da operação

`maquete_evento`: `p_dispositivo`, `p_chave`, `p_tipo` (`estado`, `carga`, `posto`, `peso`, `abertura`), `p_tag`, `p_peso_g`, `p_simulado`, `p_aberto`.

Resposta: `{"seguir": true|false, "estado": "...", "operacao": "...", "ponto": n}`. O camião só avança se `seguir` for verdadeiro.

## 3. Eventos extra

`maquete_evento_extra`: `p_dispositivo`, `p_chave`, `p_tipo` (`travagem` em g, `tombamento` em graus, `paragem` em minutos, `gas` em % LEL, `vibracao`), `p_valor`, `p_simulado`.

## Regras

- Enviar `p_simulado = true` só em demonstrações. Dados reais levam `false`.
- Sem rede, guardar os eventos e enviá-los pela ordem em que aconteceram.
- Se receber `erro` a dizer que o dispositivo ou a chave são inválidos, o dispositivo foi substituído ou revogado: pedir um novo código ao administrador.
## 4. Posição GPS (a cada 2 a 5 segundos em viagem)

`dispositivo_posicao`: `p_dispositivo`, `p_chave`, `p_lat`, `p_lng`, `p_vel` (km/h), `p_simulado`.

Resposta: `{"ok": true, "fora_rota": false}`. A plataforma guarda o percurso, mede a distância à rota autorizada e marca a chegada ao destino (a menos de 300 m). Sem operação ativa, responde `{"erro": "sem operacao ativa"}`: guardar a posição e tentar mais tarde.
## 5. Sinal de vida (a cada 10 a 15 segundos, ligado e emparelhado)

`dispositivo_ping`: `p_dispositivo`, `p_chave`. Resposta: `{"ok": true}`.

A plataforma usa-o para o botão "Testar comunicação" ao criar a operação e para detetar perda de comunicação. Sem sinal durante a viagem, abre-se um alerta de risco.
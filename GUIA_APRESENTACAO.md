# Tour do LogLab Web

## A ideia em uma frase

O LogLab mostra como uma ação do usuário vira uma requisição, como essa requisição produz logs estruturados e como o `requestId` permite reconstruir tudo o que aconteceu.

## O caminho de uma ação

```text
Usuário clica
    ↓
Frontend chama a API
    ↓
Backend cria um requestId
    ↓
Controller executa a operação
    ↓
Pino grava eventos estruturados em JSONL
    ↓
Painel lê, filtra e correlaciona os eventos
```

O conceito mais importante é o `requestId`: todos os logs produzidos durante a mesma requisição recebem o mesmo identificador. Ele é o fio que une os acontecimentos.

## O que existe na tela inicial

### Autenticação

- **Entrar corretamente** produz `LOGIN_SUCCEEDED` (`INFO`).
- **Login inválido** produz `LOGIN_FAILED` (`WARN`).
- A senha nunca aparece nos logs.

### Pedidos

- O formulário cria um pedido em memória.
- O backend valida os dados e calcula o total.
- O evento relevante é `ORDER_CREATED` (`INFO`).
- Os eventos internos de cálculo são `DEBUG` e ficam ocultos na visão geral.

### Laboratório

- **Requisição lenta**: `SLOW_REQUEST_DETECTED` (`WARN`).
- **Erro interno**: `INTERNAL_ERROR` (`ERROR`).
- **Falha externa**: `EXTERNAL_SERVICE_FAILURE` (`ERROR`).
- **Evento fatal**: `FATAL_EVENT_SIMULATED` (`FATAL`), sem derrubar o servidor.

### Demonstração guiada

O botão gera um caso completo sob o mesmo `requestId`. Depois, **Investigar este requestId** abre o painel já filtrado.

## O que existe no painel de logs

Na visão geral, o painel mostra somente eventos relevantes. Registros técnicos continuam nos arquivos e reaparecem quando um filtro explícito ou um `requestId` é usado.

Durante a investigação aparecem:

- quantidade de eventos correlacionados;
- maior severidade;
- duração da requisição;
- resultado HTTP;
- rota investigada;
- tabela de eventos;
- detalhes e JSON de cada registro;
- linha do tempo completa.

## Roteiro de apresentação — 5 a 7 minutos

### 1. Apresente o problema

Diga:

> “Quando um usuário diz que o sistema falhou, precisamos descobrir o que aconteceu sem adivinhar. Os logs são as evidências dessa investigação.”

### 2. Mostre os níveis

- `DEBUG`: detalhe interno.
- `INFO`: operação normal.
- `WARN`: situação anormal, mas controlada.
- `ERROR`: falha capturada.
- `FATAL`: condição crítica.

Diga:

> “O nível não informa apenas que algo aconteceu; ele indica a urgência operacional daquele evento.”

### 3. Gere o caso

Clique em **Iniciar demonstração guiada**.

Mostre o UUID no quadro “Fluxo da requisição” e diga:

> “Este é o requestId. Todos os eventos da mesma requisição carregam esse identificador.”

### 4. Abra a investigação

Clique em **Investigar este requestId**.

No resumo, mostre:

- os eventos pertencem ao mesmo caso;
- houve diferentes níveis de severidade;
- o `FATAL` foi simulado;
- a resposta HTTP foi `200`, pois o servidor continuou funcionando propositalmente.

### 5. Compare três eventos

Na tabela, mostre:

1. `ORDER_CREATED`: algo esperado aconteceu.
2. `LOGIN_FAILED` ou `SLOW_REQUEST_DETECTED`: algo anormal foi tratado.
3. `INTERNAL_ERROR`: uma falha exige investigação.

Abra um registro e mostre evento, mensagem, rota, contexto e JSON.

### 6. Abra a linha do tempo

Clique em **Abrir linha do tempo**.

Diga:

> “Separadamente, estes são apenas registros. Ordenados pelo mesmo requestId, eles contam a história completa da requisição.”

### 7. Conclua

> “Logs estruturados permitem detectar, localizar e explicar problemas com evidências. Em sistemas reais, essa mesma ideia é usada por ferramentas como Grafana, Loki, Elastic e plataformas de observabilidade.”

## Campos importantes de um log

| Campo | Significado |
|---|---|
| `timestamp` | Quando aconteceu |
| `level` | Severidade |
| `event` | Nome estável do acontecimento |
| `message` | Explicação humana |
| `requestId` | Correlação da requisição |
| `route` e `method` | Onde aconteceu |
| `statusCode` | Resultado HTTP |
| `responseTime` | Tempo de resposta |
| `context` | Dados adicionais seguros |

## Preparação antes da aula

1. Execute `npm run dev`.
2. Abra `http://localhost:3000`.
3. Use **Limpar pedidos** se houver pedidos de ensaios anteriores.
4. Atualize a página com `Ctrl + F5`.
5. Faça uma demonstração completa antes da apresentação.

Não tente explicar todos os logs. Concentre-se em ação, evento relevante, `requestId` e linha do tempo.

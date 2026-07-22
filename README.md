# LogLab Web

> Para ensaiar a apresentação, consulte o [Tour do LogLab Web](GUIA_APRESENTACAO.md).

Aplicação web completa e local para o seminário universitário **“Uso e gerenciamento de Logs em aplicações web”**. O projeto simula autenticação e pedidos, registra cada etapa em logs JSON estruturados e oferece um painel de observabilidade para consulta, filtros, estatísticas e correlação por `requestId`.

## Objetivo

O LogLab Web transforma conceitos de logging em uma demonstração prática. Pela interface é possível gerar uma tentativa de login inválida, um login válido, criar e listar pedidos, provocar lentidão, falhas internas e externas e até um evento fatal seguro. Em seguida, o painel permite investigar os registros reais gravados pelo backend.

Não há autenticação real, banco de dados externo ou serviço pago. Usuários e pedidos ficam em memória; os logs persistem em arquivos locais.

## Tecnologias

- Backend: Node.js, Express, JavaScript, Pino, pino-http, CORS e dotenv.
- Frontend: HTML semântico, CSS responsivo e JavaScript puro.
- Visualização: Chart.js e Lucide Icons.
- Testes: Jest e Supertest.
- Persistência dos logs: arquivos JSONL com rotação automática.

## Estrutura

```text
loglab-web/
├── backend/
│   ├── src/
│   │   ├── config/          # Ambiente e logger Pino
│   │   ├── controllers/     # Entrada e saída HTTP
│   │   ├── data/            # Usuários e pedidos em memória
│   │   ├── middlewares/     # requestId, HTTP logger, 404 e erros
│   │   ├── routes/          # Rotas da API
│   │   ├── services/        # Regras de autenticação, pedidos, logs e simulações
│   │   ├── utils/           # Sanitização, leitura, filtros e respostas
│   │   ├── app.js
│   │   └── server.js
│   ├── logs/                # application.log, error.log e archived/
│   └── tests/
├── frontend/
│   ├── css/
│   ├── js/
│   ├── index.html           # Aplicação de pedidos e laboratório
│   └── logs.html            # Painel de observabilidade
├── package.json
└── README.md
```

## Requisitos e instalação

- Node.js 20 ou superior.
- npm 10 ou compatível.

Na raiz do projeto:

```bash
npm install
npm run dev
```

O `postinstall` do projeto instala automaticamente as dependências do backend. Como alternativa direta, execute `npm install` dentro de `backend/`. A aplicação fica disponível em [http://localhost:3000](http://localhost:3000) e o painel em [http://localhost:3000/logs.html](http://localhost:3000/logs.html).

Para execução sem modo de observação:

```bash
npm start
```

## Configuração

Copie `backend/.env.example` para `backend/.env` quando desejar alterar os padrões:

```env
PORT=3000
NODE_ENV=development
LOG_LEVEL=debug
LOG_DIRECTORY=./logs
LOG_MAX_SIZE=10M
LOG_MAX_FILES=5
DEMO_MODE=true
SEED_DEMO_LOGS=true
SLOW_REQUEST_THRESHOLD=1000
```

O projeto não utiliza segredos. `SEED_DEMO_LOGS=false` desativa os 16 eventos iniciais. A semeadura só ocorre quando não há logs e o marcador `.demo-seeded` ainda não existe, evitando duplicação em reinicializações.

## Usuário demonstrativo

- E-mail: `admin@loglab.com`
- Senha: `123456`

A senha é usada apenas na comparação em memória e nunca é incluída nos logs ou respostas.

## Rotas da API

| Método | Rota | Finalidade |
|---|---|---|
| GET | `/api/health` | Estado, uptime, horário, ambiente e versão |
| POST | `/api/auth/login` | Login demonstrativo válido ou inválido |
| GET | `/api/orders` | Lista os pedidos em memória |
| POST | `/api/orders` | Cria um pedido simulado |
| POST | `/api/simulations/slow` | Aguarda de 2 a 4 segundos e gera WARN |
| POST | `/api/simulations/error` | Lança uma exceção controlada |
| POST | `/api/simulations/external-failure` | Simula serviço externo indisponível |
| POST | `/api/simulations/fatal` | Registra FATAL sem encerrar o servidor |
| POST | `/api/simulations/demo-sequence` | Produz uma sequência com todos os níveis |
| GET | `/api/logs` | Consulta logs com filtros e paginação |
| GET | `/api/logs/stats` | Estatísticas calculadas dos arquivos reais |
| GET | `/api/logs/:requestId` | Linha do tempo correlacionada |
| POST | `/api/logs/reset` | Limpa logs quando `DEMO_MODE=true` |

As respostas seguem um envelope consistente: `{ "success": true, "data": ... }` ou `{ "success": false, "error": ... }`.

## Níveis de log

- `DEBUG`: início de operações, validações e cálculos internos.
- `INFO`: login válido, pedido criado ou consultado e operação normal concluída.
- `WARN`: login inválido, rota inexistente ou requisição lenta.
- `ERROR`: exceção capturada e falha de serviço externo.
- `FATAL`: indisponibilidade crítica simulada. O processo permanece ativo propositalmente.

Os eventos possuem nomes estáveis, como `LOGIN_FAILED`, `ORDER_CREATED`, `HTTP_REQUEST_COMPLETED`, `INTERNAL_ERROR` e `FATAL_EVENT_SIMULATED`.

## Estrutura de um log

Cada linha de `application.log` é um JSON independente:

```json
{
  "level": "info",
  "timestamp": "2026-07-21T21:30:00.000Z",
  "service": "loglab-web",
  "event": "ORDER_CREATED",
  "message": "Pedido criado com sucesso",
  "requestId": "d00a7eed-7f55-4b80-8626-b0fc61ff1d3b",
  "method": "POST",
  "route": "/api/orders",
  "statusCode": 201,
  "userId": "user-001",
  "ip": "127.0.0.1",
  "userAgent": "Mozilla/5.0",
  "context": { "orderId": "order-ae91cc0f", "total": 69.9 }
}
```

## Request ID e rastreabilidade

O middleware `request-context.js` aceita um `x-request-id` válido enviado pelo cliente ou gera um UUID com `crypto.randomUUID()`. O valor é:

1. anexado à requisição;
2. devolvido no header `x-request-id`;
3. incluído em todos os eventos da operação;
4. pesquisável no painel;
5. usado para reconstruir uma linha do tempo cronológica.

Essa correlação permite descobrir quais passos precederam uma falha sem depender de mensagens soltas.

## Consulta, filtros e paginação

`GET /api/logs` aceita `level`, `event`, `method`, `route`, `statusCode`, `requestId`, `userId`, `ip`, `search`, `from`, `to`, `page`, `limit` e `sort`. O limite máximo por página é 100.

Exemplo:

```text
/api/logs?level=error&route=/api/orders&page=1&limit=20&sort=desc
```

`search` procura em mensagem, evento, requestId, rota e usuário. Datas devem ser entendidas pelo JavaScript (`ISO 8601` é recomendado). A resposta inclui `page`, `limit`, `totalItems` e `totalPages`.

Na visão geral, o frontend envia `importantOnly=true` para destacar eventos de negócio e falhas. Registros `DEBUG`, ciclos HTTP, consultas automáticas e marcadores internos continuam preservados nos arquivos JSONL, mas ficam ocultos para não poluir o dashboard. Ao aplicar qualquer filtro explícito ou investigar um `requestId`, os registros técnicos voltam a ficar disponíveis.

## Arquivos e rotação

- `backend/logs/application.log`: todos os níveis em JSONL.
- `backend/logs/error.log`: apenas `ERROR` e `FATAL`.
- `backend/logs/archived/`: arquivos rotacionados.

Antes de cada escrita, o stream verifica o tamanho atual. Ao ultrapassar `LOG_MAX_SIZE`, move o arquivo para `archived/` com timestamp e PID no nome e inicia um arquivo vazio. Para cada tipo são mantidos no máximo `LOG_MAX_FILES`; o excedente mais antigo é removido. O histórico ativo não é sobrescrito na inicialização.

O console usa `pino-pretty` somente fora dos testes; os arquivos permanecem JSON puro.

## Proteção de dados

A função `sanitizeData` percorre objetos e listas e substitui por `[REDACTED]` os campos `password`, `senha`, `token`, `accessToken`, `refreshToken`, `authorization`, `cookie`, `cardNumber` e `cvv`. O Pino também possui redaction como segunda camada. Authorization, cookies completos e credenciais nunca são registrados.

Em login inválido, o log contém apenas identificador mascarado, IP, horário, requestId e resultado da tentativa. Em produção, o middleware global oculta detalhes internos e stack trace.

## Testes

```bash
npm test
npm run test:watch
```

A suíte valida geração e propagação de requestId, sanitização, login válido e inválido, criação de pedido, erro controlado, filtros, paginação, 404, saúde e consulta real dos arquivos. Os testes usam um diretório temporário próprio de logs.

## Roteiro de apresentação

### Demonstração guiada (recomendada, 5 a 7 minutos)

1. Abra a tela principal e apresente a aplicação como a origem dos eventos.
2. Diferencie rapidamente os cinco níveis na faixa `DEBUG`, `INFO`, `WARN`, `ERROR` e `FATAL`.
3. Abaixo do título principal, clique em **Iniciar demonstração guiada**. O backend cria 11 eventos da narrativa, além do início e do fim do ciclo HTTP, todos sob o mesmo `requestId`.
4. Mostre o identificador gerado e explique: “este é o fio que costura tudo o que aconteceu durante uma requisição”.
5. Clique em **Investigar este requestId**. O painel abre com o caso já filtrado, sem copiar ou colar nada.
6. Diferencie a visão macro (indicadores e gráficos de todo o sistema) da investigação pontual (tabela filtrada).
7. Na tabela, compare um `INFO`, um `WARN` e um `ERROR`; abra um registro e leia a caixa **O que este registro ensina**.
8. Clique em **Abrir linha do tempo**. Mostre a ordem numerada, o tempo relativo e a mudança de severidade.
9. Conclua: logs estruturados permitem detectar, localizar e explicar uma falha com evidências; sem correlação, seriam apenas mensagens soltas.

### Demonstração livre

Os controles do laboratório continuam disponíveis para explorar um cenário de cada vez: login inválido, pedido, lentidão, erro interno, falha externa e evento fatal seguro. Use os filtros por nível e evento quando quiser aprofundar uma dessas situações depois da demonstração guiada.

## Limitações e melhorias futuras

- Pedidos são apagados ao reiniciar o processo; somente logs persistem.
- A leitura carrega os arquivos locais em memória, adequada ao volume didático, mas não a milhões de eventos.
- A rotação é local e voltada a uma única instância do servidor.
- O painel consulta por polling, não por WebSocket.
- Evoluções possíveis: testes end-to-end, autenticação do painel, compactação de arquivos, workers para leitura incremental, Loki/Grafana, Elastic Stack ou OpenTelemetry. Nenhuma dessas ferramentas é necessária para a demonstração atual.

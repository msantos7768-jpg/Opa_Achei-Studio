# OpaAchei Studio — como rodar no seu computador

Este guia é para quem baixou o projeto em `.zip` e quer abrir na própria máquina.
Ele é honesto sobre uma coisa importante: **o app foi feito para rodar na plataforma
Manus**, onde banco, armazenamento e o serviço de imagem são gerenciados. Fora dela,
tudo abre e funciona, menos a geração de novas artes (explico no fim).

---

## 1. O que você precisa instalar

| Item | Versão | Para quê |
| --- | --- | --- |
| Node.js | 20 ou 22 (LTS) | rodar o servidor e o front |
| pnpm | 9 ou 10 | instalar dependências (`npm i -g pnpm`) |
| MySQL | 8.x (ou MariaDB 10.6+) | banco de dados |

Sem Docker? Instale o MySQL normalmente e crie o banco:

```sql
CREATE DATABASE opaachei CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
```

Com Docker, na pasta do projeto:

```bash
docker compose up -d
```

Isso sobe um MySQL 8 em `127.0.0.1:3306` com usuário `root`, senha `opaachei` e
banco `opaachei` já criado.

---

## 2. Configurar o ambiente

Na pasta do projeto:

```bash
cp .env.example .env
```

Abra o `.env` e ajuste a `DATABASE_URL`. Com o Docker do passo 1, ela fica assim:

```
DATABASE_URL="mysql://root:opaachei@127.0.0.1:3306/opaachei"
STORAGE_DRIVER=local
STORAGE_DIR=./var/storage
PUBLIC_BASE_URL="http://localhost:3000"
PORT=3000
```

No Windows, use `copy .env.example .env` no lugar do `cp`.

---

## 3. Criar as tabelas e carregar a demonstração

```bash
pnpm install
pnpm db:migrate
```

Depois importe os dados de exemplo (um produto, um projeto com a arte já gerada
e a identidade da marca). No Mac/Linux:

```bash
mysql -u root -p opaachei < seed/demo-data.sql
```

No Windows (Prompt de Comando):

```bat
mysql -u root -p opaachei < seed\demo-data.sql
```

Por último, copie os arquivos de imagem que acompanham a demonstração para a
pasta de armazenamento local:

```bash
# Mac/Linux
mkdir -p var/storage && cp -R seed/storage/* var/storage/
```

```powershell
# Windows (PowerShell)
New-Item -ItemType Directory -Force var\storage | Out-Null
Copy-Item -Recurse -Force seed\storage\* var\storage\
```

---

## 4. Rodar

```bash
pnpm dev
```

Abra **http://localhost:3000**. Você deve ver o painel com o projeto de
demonstração, a arte do fone e a identidade da marca já preenchida.

Para gerar a versão de produção:

```bash
pnpm build
pnpm start
```

---

## 5. O que funciona e o que não funciona fora da plataforma

Funciona normalmente:

- navegação, painel, produtos, projetos, marca;
- cadastro de produto com upload de foto (validação de formato e tamanho inclusa);
- visualização das artes já geradas, histórico de versões, aprovação;
- exportação PNG e JPEG na dimensão exata e ZIP do carrossel;
- identidade da marca alimentando o briefing.

Não funciona sem configuração extra:

- **gerar novas artes e usar a edição por comando.** O código chama o serviço de
  imagem da Manus (`images.v1.ImageService/GenerateImage`, modelo
  `gemini-3-pro-image`), autenticado por `MANUS_API_URL` e `MANUS_API_KEY`, que só
  existem dentro da plataforma. Fora dela, é preciso um adaptador para o provedor
  que você for usar (Google Gemini, OpenAI, etc.) com a sua própria chave.

  Para isso existe o modo **Google Gemini**, explicado na seção 5.1.

Sem essas credenciais o app não quebra: o painel mostra o aviso
“Integração de imagens indisponível. Credencial do serviço de imagens ausente.”
e o botão de gerar recusa a operação com a mensagem real, em vez de fingir uma
geração bem-sucedida.

### 5.1 Usar a sua chave do Google Gemini (recomendado)

1. Abra **https://aistudio.google.com/apikey**, escolha (ou crie) um projeto no
   Google Cloud e clique em **Create API key**.
2. Modelos de imagem (Nano Banana / Gemini 3 Pro Image) exigem um projeto com
   **faturamento habilitado** no Google Cloud. No nível gratuito esses modelos
   vêm com cota zero e a API responde 429. Para liberar, abra
   **https://console.cloud.google.com/billing**, vincule uma conta de
   faturamento ao mesmo projeto da chave e tente novamente. O consumo é por
   imagem gerada; acompanhe em https://ai.dev/rate-limit.
3. No arquivo `.env`, preencha:

   ```
   GEMINI_API_KEY=sua-chave-aqui
   GEMINI_IMAGE_MODEL=gemini-3-pro-image
   GEMINI_TEXT_MODEL=gemini-3.8-flash
   GEMINI_VISION_MODEL=gemini-3.8-flash
   ```

4. Reinicie o `pnpm dev`. Pronto: a análise da foto, o planejamento do carrossel,
   a geração e a edição por comando passam a usar a sua chave.

Quando `GEMINI_API_KEY` está preenchida, ela tem prioridade sobre o serviço da
plataforma. Se a sua conta não tiver algum modelo liberado, a tela **Marca** e a
mensagem de erro mostram exatamente o que o Google respondeu — basta ajustar a
variável do modelo (por exemplo `gemini-3.1-flash-image`) e tentar de novo.

Para conferir quais modelos a sua chave enxerga, rode no terminal:

```bash
curl -s "https://generativelanguage.googleapis.com/v1beta/models?pageSize=200" \
  -H "x-goog-api-key: $GEMINI_API_KEY" | grep '"name"'
```

Se quiser, eu implemento esse adaptador: é uma camada isolada em
`server/services/imageGenerationService.ts` e `server/services/llmService.ts`,
justamente para permitir trocar o provedor sem mexer no resto.

---

## 6. Onde mexer no código

```
client/                 interface (React + Vite + Tailwind)
  src/pages/            Dashboard, Create, Project, Products, Projects, Brand
  src/components/studio componentes do estúdio (formulário, molduras, seletores)
  src/index.css         design system (cores, papéis, selos, pinceladas)
server/
  routers.ts            procedures tRPC
  routes/export.ts      rotas REST de PNG, JPEG e ZIP
  services/             análise de produto, briefing, geração, edição, versões
  storage.ts            armazenamento (plataforma ou disco local)
  _core/                bootstrap, banco, OAuth, LLM, proxy de arquivos
drizzle/                schema e migrações
shared/formats.ts       formatos, estilos, arquétipos, formatação de preço
seed/                   dados e imagens de demonstração
```

Comandos úteis:

| Comando | O que faz |
| --- | --- |
| `pnpm dev` | sobe o ambiente de desenvolvimento |
| `pnpm check` | checagem de tipos (TypeScript) |
| `pnpm build` / `pnpm start` | build e execução em produção |
| `pnpm db:push` | gera e aplica migrações a partir do schema |
| `pnpm test` | testes automatizados |

---

## 7. Alternativa recomendada: GitHub

Em vez de zip, dá para conectar o projeto a um repositório seu no GitHub e clonar
com `git clone`. Assim você recebe as próximas alterações com `git pull`, sem
baixar pacote de novo. Se quiser esse caminho, me diga qual conta/repositório usar.

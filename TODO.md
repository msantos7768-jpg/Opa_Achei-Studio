# OpaAchei Studio — entregas

## 1. Identidade visual e navegação (Fase 1)
- [x] Paleta OpaAchei!! aplicada na interface: laranja #FF7043 e creme #FFF4E8 predominantes; roxo #242044 e verde #668C69 complementares.
- [x] Interface criativa e moderna, sem aparência de dashboard administrativo (estética de ateliê editorial, selos, pinceladas, tipografia display).
- [x] Navegação Início · Nova arte · Produtos · Projetos · Marca, com versão móvel.
- [x] Dashboard com saudação ao usuário, botão de nova criação, projetos recentes, produtos cadastrados, acesso ao histórico e às configurações da marca.

## 2. Produtos e armazenamento (Fase 2)
- [x] Cadastro com fotografia (JPG, JPEG, PNG, WEBP), nome e preço atual obrigatórios; pré-visualização antes de prosseguir.
- [x] Campos opcionais: preço anterior, descrição, características, benefícios, link de afiliado, observações e categoria.
- [x] Upload validado no servidor (formato, tamanho até 12 MB, integridade real do arquivo via leitura da imagem).
- [x] Arquivos enviados para o armazenamento do projeto (`/manus-storage/...`) com chave e metadados indexados no banco.
- [x] Galeria com foto, nome, preço, data, reutilizar em nova publicação, editar e excluir.
- [x] Análise de visão do produto (categoria, materiais, cores, detalhes intocáveis) armazenada no produto.

## 3. Integração real com IA (Fase 3)
- [x] Integração real com `images.v1.ImageService` (modelo `gemini-3-pro-image`), sem simulação: falha é falha e aparece na tela.
- [x] Fotografia do produto enviada como referência (`originalImages`) em toda geração.
- [x] Logo da marca enviado como referência adicional quando cadastrado.
- [x] Serviços independentes: `imageGenerationService`, `imageEditingService`, `promptBuilderService`, `productAnalysisService`, `imageStorageService`, `generationHistoryService` (histórico via `studioService`), permitindo trocar o provedor.
- [x] PromptBuilder com briefing de direção de arte: canvas e margem de segurança, ficha do produto, paleta e personalidade tipográfica da marca, direção do estilo, copy exata, instruções do cliente, regras negativas.
- [x] Arquétipo de composição sorteado por geração (8 arquétipos) para nunca repetir layout.
- [x] Tipografia desenhada pelo modelo de imagem — nenhum texto é sobreposto por HTML/CSS/Canvas.
- [x] Credenciais apenas no servidor (`MANUS_API_URL` / `MANUS_API_KEY`), nunca no bundle do navegador.
- [x] Controle de custo: limite de 80 gerações por 24 h e bloqueio de geração concorrente por projeto.
- [x] Validação real executada: 3 artes geradas e exportadas em 1080×1080 com tipografia do modelo.

## 4. Formatos (Fase 5)
- [x] Post quadrado 1080×1080, post vertical 1080×1350, story 1080×1920 e carrossel com 2 a 10 páginas.
- [x] Proporção solicitada no prompt e normalização para a dimensão exata com `sharp` (recorte central mínimo; fundo desfocado quando o modelo ignora a proporção).
- [x] Carrossel: narrativa planejada (capa, produto, benefícios, características, preço, CTA), páginas geradas em sequência usando a página anterior como referência de continuidade.
- [ ] Grade de publicações coordenadas (prevista para o futuro, fora desta entrega).

## 5. Estilos artísticos (Fase 3)
- [x] Minimalista, Chamativo/Oferta, Premium, Divertido/Jovem, Editorial e Premium 3D Comercial, cada um com direção de arte e personalidade tipográfica próprias.
- [x] Estilos funcionam como direção, não template: composição decidida pela IA a cada geração.

## 6. Revisão, edição e histórico (Fase 4)
- [x] Tela de revisão com a arte em destaque no formato final.
- [x] Edição por comando em linguagem natural, enviando a arte anterior como referência e sem redigitar dados do produto.
- [x] Nova alternativa por página com arquétipo e composição diferentes.
- [x] Histórico de versões com miniaturas, comparação, seleção da versão e aprovação.
- [x] Conferência comercial (nome, preço atual, preço anterior, descrição, chamada) com orientação de correção por comando — sem sobrepor texto com fonte fixa.
- [x] Estado de geração narrado e mensagens de erro reais (inclusive limite de uso do provedor).

## 7. Exportação (Fase 6)
- [x] PNG e JPEG na dimensão exata do formato, a partir da versão selecionada.
- [x] ZIP com todas as páginas do carrossel.
- [x] Exportações registradas no histórico do projeto.
- [x] Pré-visualização antes do download.

## 8. Dados e segurança
- [x] Tabelas `products`, `projects`, `generations`, `brand_settings`, `project_pages`, `exports` (+ `users`).
- [x] `ownerId` anulável em produtos e projetos, preparando multiusuário e políticas de acesso.
- [x] Validação de entrada com Zod em todas as procedures.
- [x] Registro de cada geração (provedor, modelo, prompt, referência, parâmetros, status, erro).
- [x] Imagens servidas por `/manus-storage/*` (redirecionamento assinado) — miniaturas, artes e fotos carregam na interface.

## 9. Pendências externas
- [x] Falha do provedor tratada com mensagem acionável ("Limite de geração de imagens da conta atingido"), motivo real persistido na geração e diagnóstico em Marca.
- [ ] A conta atingiu o limite de uso do provedor (`failed_precondition: your account has hit a usage exhausted`), para imagens **e** para os modelos de texto. Confirmado novamente ao final desta entrega.
- [ ] Assim que o limite for recarregado: exercitar de ponta a ponta o carrossel de 3 páginas (continuidade entre páginas + ZIP) e a edição por comando com imagem real.
- [x] Provedor alternativo com chave própria do Google (`GEMINI_API_KEY`): cliente direto para imagem, texto e visão, escolhido automaticamente quando a chave existe.
- [ ] A chave do Google foi configurada e validada (lista de modelos responde), mas o projeto está no nível gratuito: todos os modelos de imagem respondem 429 com `free_tier ... limit: 0`. Falta habilitar faturamento no Google Cloud para gerar artes.

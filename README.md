# Vila do Sol — Pipeline Multi-Agente de Animação 2D e Publicação Automatizada

![TypeScript](https://img.shields.io/badge/TypeScript-5.7-3178C6?logo=typescript&logoColor=white)
![React](https://img.shields.io/badge/React-19-61DAFB?logo=react&logoColor=black)
![Remotion](https://img.shields.io/badge/Remotion-4.0-0B84F3)
![Node.js](https://img.shields.io/badge/Node.js-22-339933?logo=node.js&logoColor=white)
![Python](https://img.shields.io/badge/Python-3-3776AB?logo=python&logoColor=white)
![Multi-Agent AI](https://img.shields.io/badge/Architecture-Multi--Agent%20AI-7C3AED)
![YouTube Data API v3](https://img.shields.io/badge/YouTube%20Data%20API-v3%20(OAuth%202.0)-FF0000?logo=youtube&logoColor=white)

> **Repositório Vitrine (Case Study / Portfólio):** este repositório público apresenta a arquitetura, as decisões de engenharia e contratos de dados sanitizados de um projeto real em produção. O código-fonte completo, prompts proprietários, ativos SVG dos personagens e credenciais permanecem em repositório privado ([veja o aviso em NOTICE.md](./NOTICE.md)) — acesso ao código completo disponível sob demanda em entrevistas técnicas.

---

## Visão Geral e Problema Resolvido

Produzir um episódio animado para o YouTube (público infantil de 2 a 4 anos) envolve múltiplas disciplinas que tradicionalmente não conversam entre si: roteirização com rigor pedagógico, direção de arte e animação 2D quadro a quadro, síntese de vozes multi-personagem com sincronia labial, mixagem/auditoria de áudio, controle de continuidade visual e empacotamento de metadados em conformidade com regras COPPA.

O **Vila do Sol** resolve esse fluxo ponta a ponta como um **sistema multi-agente orientado a contratos**, capaz de transformar uma ideia de tema em um vídeo final `1920×1080 @ 24fps` (com legendas acessíveis e thumbnail `1280×720`) pronto para publicação via **YouTube Data API v3** — preservando:

- **Determinismo visual:** animação 100% controlada por frame em React + Remotion + TypeScript;
- **Previsibilidade de custos de API:** prototipagem gratuita (`--draft`) antes de qualquer chamada paga de TTS;
- **Qualidade auditável:** revisores automatizados (editorial, técnico 2D, continuidade por amostragem de frames e auditoria acústica/linguística);
- **Segurança operacional:** fronteiras estritas de leitura/escrita entre módulos e *gates* humanos obrigatórios antes de gastos irreversíveis ou uploads públicos.

---

## Escala Atual do Projeto em Produção

| Métrica | Valor observado |
| :--- | :--- |
| **Módulos desacoplados** | `3` (`roteiro/`, `animacao/`, `publicacao/`) com leitura unidirecional |
| **Agentes especializados** | `11` subagentes distribuídos entre escrita, direção, SVG, render, QA e SEO |
| **Fluxos orquestrados (*skills*)** | `9` fluxos reutilizáveis (ponta a ponta e por etapa) |
| **Episódios roteirizados** | `16` pacotes de handoff estruturados |
| **Entregas renderizadas** | `21` diretórios de saída (episódios e compilados) |
| **Pacotes de publicação** | `18` fluxos de metadados preparados |
| **Provedores/Modos de áudio** | `5` (`--draft`, TTS local Windows, Edge Neural, Azure AI Speech e Gemini TTS) |

---

## Arquitetura do Pipeline

```mermaid
flowchart LR
    Orq["Coordenador / Orquestrador (9 Skills)"] --> R1

    subgraph D1["1. Roteiro (roteiro/)"]
        R1["Roteirista + Pesquisador"] --> R2["QA Editorial & Técnico 2D"]
        R2 --> R3["Contrato: cenas.json + narracao.txt"]
    end

    R3 -->|"Leitura apenas"| A1

    subgraph D2["2. Engine 2D & Áudio (animacao/)"]
        A1["Áudio --draft gratuito + Manifest de frames"] --> A2["Montagem Remotion + Cues Semânticos"]
        A2 --> G1{{"Gate 1: Revisão no Remotion Studio"}}
        G1 -->|"Aprovado"| A3["Vozes TTS + Cache por hash + SFX"]
        A3 --> A4["QA Áudio & Continuidade (--scale=0.5)"]
        A4 --> A5["Render MP4 1080p + Thumbnail PNG"]
    end

    A5 -->|"Leitura apenas"| P1

    subgraph D3["3. Publicação (publicacao/)"]
        P1["Metadados & Benchmark PT-BR"] --> P2["Validação COPPA/API + --dry-run"]
        P2 --> G2{{"Gate 2: Aprovação Humana"}}
        G2 -->|"Confirmado"| P3["Upload OAuth 2.0 (YouTube Data API v3)"]
    end
```

> Para o diagrama de sequência completo, detalhes do **Protocolo de Devolução Técnica** e análise aprofundada dos contratos, consulte [docs/arquitetura.md](./docs/arquitetura.md).

---

## Principais Decisões de Engenharia

### 1. Orquestração Multi-Agente com Fronteiras Rígidas e Tiering de Modelos
- **Isolamento por domínio:** `animacao/` consome `roteiro/` exclusivamente como leitura; `publicacao/` consome `roteiro/` e `animacao/` exclusivamente como leitura. Nenhum módulo muta o estado de outro.
- **Protocolo de Devolução Técnica:** se uma cena aprovada teoricamente falhar visualmente no Remotion Studio, o módulo de animação não altera o roteiro nem força deformações no rig 2D; ele pausa e emite um relatório estruturado para revisão na origem.
- **Otimização de custo/latência por modelo:** tarefas criativas, arquiteturais e de inspeção espacial usam o modelo principal, enquanto auditorias determinísticas, geração de metadados e execução de pipelines rodam em tier `flash`.

### 2. Engine de Animação 2D Determinística (Remotion + React + TypeScript)
- **Zero CSS transitions/keyframes:** toda interpolação é guiada por `useCurrentFrame()`, `useVideoConfig()`, `interpolate()` e `spring()`, garantindo renderização reprodutível frame a frame.
- **Sincronização semântica via `VisualCue`:** gestos, deslocamentos (`steps` com arco vertical), expressões e estados persistentes entre cenas (`persist: true`) são ancorados em trechos de fala (`matchText` ou `segmentId`), e nunca em números de frame fixos. Se a voz for regravada ou o provedor TTS mudar, toda a coreografia se recalcula automaticamente.
- **Lip-sync determinístico a custo zero:** durante a geração de áudio, um extrator calcula o envelope RMS por frame diretamente dos arquivos `.wav` locais (`mouthTrack`), fechando a boca exatamente ao fim de `durationSec * fps` sem chamadas extras de IA.

### 3. Pipeline de Áudio Multi-Provedor e Auditoria Automatizada
- **Prototipagem zero-custo:** o modo `--draft` gera áudios-guia silenciosos com a duração estimada e o `manifest.json` de frames para validar câmera, cues e legendas no Remotion Studio antes de gastar cota de TTS.
- **Abstração de 5 backends + cache incremental:** suporte a `--draft`, TTS local offline (PowerShell/SAPI), Edge Neural (Python), Azure AI Speech e Gemini TTS com cache por hash do texto falado (regerando apenas falas alteradas).
- **Auditoria acústica e de SFX:** script dedicado valida clipping, picos em dBFS, equilíbrio entre narrador e personagens, bloqueio de mistura de idiomas, pronúncia PT-BR e janelas limpas para inserção de efeitos sonoros.

### 4. QA Visual e Publicação Segura (YouTube Data API v3 + OAuth 2.0)
- **Inspeção visual por amostragem:** frames críticos são renderizados em `--scale=0.5` para verificar continuidade entre cenas, apoio no chão, conexões geométricas e enquadramento `16:9` acima da camada de legendas.
- **Publicação validada e auditável:** o módulo `publicacao/` conta com suíte de testes (`node --test`), validação programática de limites da YouTube API (título, 500 caracteres de tags, marcação COPPA `madeForKids`), simulação `--dry-run` e exigência explícita de confirmação humana antes do upload OAuth 2.0.

---

## Stack Tecnológica

| Camada | Tecnologias |
| :--- | :--- |
| **Engine de Vídeo & UI** | Remotion 4 (`@remotion/cli`, `@remotion/media`), React 19, TypeScript 5.7, SVG paramétrico |
| **Áudio & Síntese de Voz** | Azure AI Speech, Gemini TTS (`@google/genai`), Edge TTS (Python), Windows Speech (PowerShell), extração RMS de `.wav` |
| **Automação & CLI** | Node.js 22 (ESM `.mjs`), Python 3, PowerShell |
| **Integrações** | YouTube Data API v3 (`googleapis`), OAuth 2.0 com fluxo local e persistência de tokens isolada |
| **Orquestração IA** | Arquitetura multi-agente orientada a subagentes e skills com fronteiras de contexto |
| **Qualidade & Testes** | `tsc --noEmit`, `node --test`, validação de schema JSON, auditoria de áudio e renderização de frames `--scale=0.5` |

---

## Contratos de Referência (Sanitizados)

Os arquivos abaixo foram sanitizados (nomes genéricos e sem lógica ou prompts proprietários) para ilustrar a tipagem forte e os contratos entre módulos:

- [contracts/animation-engine.types.ts](./contracts/animation-engine.types.ts) — Interfaces TypeScript do motor 2D (`VisualCue`, `SegmentManifest`, `SceneManifest`, `EpisodeManifest`, `CameraKeyframe`).
- [contracts/handoff-scene.example.json](./contracts/handoff-scene.example.json) — Contrato JSON entregue pela etapa de roteiro para o motor de animação.
- [contracts/publication-metadata.example.json](./contracts/publication-metadata.example.json) — Contrato JSON de metadados validados para publicação no YouTube.
- [docs/arquitetura.md](./docs/arquitetura.md) — Deep-dive técnico com diagrama de sequência e detalhamento das soluções de engenharia.

---

## Demonstração Visual

- **Canal no YouTube (Projeto em Produção):** [Vila do Sol Infantil](https://www.youtube.com/@ViladoSolInfantil) *(adicione também o link de um episódio específico se desejar)*

### 1. Remotion Studio (`npm run dev` — Timeline, Rigs SVG e Preview em Tempo Real)
Ambiente de inspeção utilizado no **Gate 1** (modo `--draft` gratuito) para validar ritmo, keyframes de câmera, `VisualCues` e legendas antes da síntese final de voz:

![Remotion Studio — Timeline e Preview 2D](./assets/remotion-studio.png)

### 2. Cena Externa com Efeito Vetorial e Legenda do Narrador
Frame renderizado mostrando o trio em cenário externo, prop interativo, efeito vetorial em SVG e legenda Estilo C do Narrador:

![Cena Externa — Arco-íris e Legenda Estilo C](./assets/cena-externa-arco-iris.png)

### 3. Cena Interna com Props Interativos e Legenda por Personagem
Cenário interno com objetos manipuláveis no chão, *lip-sync* guiado por `mouthTrack` e balão de legenda com cor dinâmica conforme o falante:

![Cena Interna — Props e Legenda Dinâmica por Personagem](./assets/cena-interna-legendas.png)

### 4. Thumbnail Automatizada (`1280×720`) via Remotion `<Still />`
Composição dedicada para gerar capas padronizadas de alto contraste diretamente pelo código do episódio:

![Thumbnail 1280x720 gerada via Remotion Still](./assets/thumbnail-remotion-still.png)

---

## Autor e Contato

- **Nome:** `Rodrigo Anjinho Gomes`
- **LinkedIn:** `https://www.linkedin.com/in/rodrigo-anjinho-gomes/`
- **GitHub:** `https://github.com/RoGomes96`
- **E-mail:** `rogomes96@outlook.com`
- **YouTube (Projeto em Produção):** `https://www.youtube.com/@ViladoSolInfantil`

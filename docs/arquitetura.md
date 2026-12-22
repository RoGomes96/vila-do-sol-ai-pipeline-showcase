# Arquitetura Detalhada — Vila do Sol

Este documento aprofunda as decisões técnicas, os contratos entre domínios e os mecanismos de segurança, QA e controle de custo implementados no pipeline atual (**Engine v3 + Rig v2**) do **Vila do Sol**.

---

## 1. Fluxo Ponta a Ponta e Gates Humanos

```mermaid
sequenceDiagram
    actor User as Produtor / Usuário
    participant Orq as Coordenador (11 Skills)
    participant Rot as Módulo Roteiro
    participant Anim as Módulo Animação (Remotion 30fps)
    participant Pub as Módulo Publicação (YouTube)

    User->>Orq: Solicita episódio (16:9) ou Short (9:16)
    Orq->>Rot: Delega criação e revisões (Editorial + Técnica 2D)
    Rot-->>Orq: Entrega pacote (cenas.json, narracao.txt, youtube.md)

    Orq->>Anim: Gera áudios-guia (--draft) e manifest.json (30fps)
    Orq->>Anim: Monta composição Rig v2, choreograph() e câmera declarativa
    Anim-->>User: Gate 1 — Preview no Remotion Studio (custo R$ 0)
    User-->>Orq: Aprova ritmo/enquadramento (ou aciona Devolução Técnica)

    Orq->>Anim: Gera vozes finais (--hybrid-tts: Gemini + ElevenLabs) + SFX
    Orq->>Anim: Audita áudio/pronúncia/SFX e gera grade QA 2×2 (--scale=0.5)
    Anim-->>Orq: Renderiza MP4 (16:9 ou 9:16) + Thumbnail Cena Viva (episódios)

    Orq->>Pub: Prepara metadados, valida COPPA/API e roda --dry-run
    Pub-->>User: Gate 2 — Apresenta Título, Thumbnail, Duração e Privacidade
    User-->>Pub: Aprovação explícita para envio
    Pub-->>User: Upload via YouTube Data API v3 (OAuth 2.0) + upload-result.json
```

---

## 2. Fronteiras Rígidas e Contratos Entre Módulos

O workspace é dividido em três domínios independentes com **fluxo de dados unidirecional**:

1. **`roteiro/` → `cenas.json` + `narracao.txt` + `youtube.md`**
   - Responsável por pesquisa temática, estrutura narrativa, revisão editorial/pedagógica unificada e validação técnica prévia de viabilidade 2D (`Mapa de ativos`).
   - Um script determinístico gera `narracao.txt` a partir de `cenas.json` e valida campos obrigatórios, contagem de palavras, pausas dramáticas (`[pausa 2s]`) e proporção entre narração e falas (com flag `--short` para o fluxo vertical).
   - Exemplo sanitizado em [../contracts/handoff-scene.example.json](../contracts/handoff-scene.example.json).

2. **`animacao/` → `EpisodeManifest` → `.mp4` + `.png`**
   - Lê `roteiro/` **apenas como fonte** (nunca edita arquivos de roteiro).
   - Converte `cenas.json` + arquivos `.wav` em um manifesto tipado ([../contracts/animation-engine.types.ts](../contracts/animation-engine.types.ts)) com `startFrame`, `durationFrames` e `mouthTrack` exatos a **`30 fps`** (com retrocompatibilidade para episódios `24 fps` configurada por manifesto).
   - Suporta dois formatos a partir da mesma engine:
     - **Episódios (`1920×1080`, `16:9`):** vinheta curta de `3s`, `36–54` `VisualCue`, legendas Estilo C e thumbnail `1280×720` **Cena Viva (zero texto)**;
     - **Shorts (`1080×1920`, `9:16`, `25–55s`):** sem vinheta (`includeIntro: false`), sem thumbnail separada, `8–16` `VisualCue` e reenquadramento vertical via `portraitKeyframes`.
   - Caso uma cena validada no papel se mostre inviável na montagem visual, aplica o **Protocolo de Devolução Técnica**: interrompe a cena afetada e gera um diagnóstico objetivo para decisão humana antes de gastar cota de TTS.

3. **`publicacao/` → `metadata.json` → YouTube Data API v3**
   - Lê `roteiro/` e `animacao/` **apenas como fonte**.
   - Centraliza preparação de metadados (episódios e Shorts), pesquisa periódica de padrões de descrição, revisão automática em passada única, validação programática de restrições da API/COPPA e upload OAuth 2.0 com recibo auditável (`upload-result.json`).
   - Exemplo sanitizado em [../contracts/publication-metadata.example.json](../contracts/publication-metadata.example.json).

---

## 3. Soluções de Engenharia em Destaque

### A. Coreografia Semântica (`choreograph()`), Transferência de Props e Câmera Declarativa
Em pipelines tradicionais de vídeo programático, animações secundárias são presas a frames absolutos (`frame: 342`). Isso quebra sempre que uma fala é reescrita ou o provedor de TTS altera a cadência.

No **Vila do Sol (Engine v3)**:
- **DSL `choreograph()` → `VisualCue[]`:** o diretor escreve sequências legíveis (`moveTo`, `face`, `act`, `express`, `wait`) ancoradas em trechos de fala (`matchText` ou `segmentId`). Em render time, o motor resolve o `startFrame` real no `EpisodeManifest` e interpola `offsetX`, `offsetY`, `torsoLean`, `flipX`, `zIndex`, `eyeGazeX/Y`, `action` e `expression`. Deslocamentos suportam `steps` (passos discretos com arco vertical) e `moveStyle: 'hop'`, e cues com `persist: true` preservam continuidade entre cenas.
- **Máquina de estados `resolvePropTransferState()`:** coordena a entrega contínua de objetos (`origin → picking → held → placing → placed`) sincronizando a pose do braço (`reach → hold → place`) e o assentamento no destino, eliminando duplicidade visual ou teleporte.
- **`DeclarativeCameraKeyframe`:** keyframes de câmera podem ancorar em falas e seguir dinamicamente um personagem (`followCharacter` + offsets) com paralaxe entre camadas.

### B. Lip-Sync Determinístico (RMS) e Pipeline de Áudio Híbrido (`--hybrid-tts`)
- **Lip-sync local a custo zero:** o gerador de áudio lê os samples PCM de cada `.wav` (real ou `--draft`), calcula a energia RMS por janela de frame (`1 / 30s`), normaliza para `[0, 1]` e grava o array compacto `mouthTrack` no `SegmentManifest`, encerrando o movimento bucal exatamente ao fim de `durationSec * fps`.
- **Arquitetura `--hybrid-tts` com cache incremental:** `NARRADOR` é sintetizado com Gemini 2.5 Flash TTS e personagens com ElevenLabs `eleven_flash_v2_5` (`languageCode: "pt"`), além de suporte a `--draft`, TTS local Windows, Edge Neural, Azure AI Speech e Gemini puro. Um cache por hash evita regerar falas inalteradas.
- **Política anti-sotaque e normalização:** vozes `Multilingual` são bloqueadas para impedir sotaque cross-lingual; o mapa `pronuncia_ssml` ajusta a pronúncia falada mantendo a legenda fiel ao roteiro; onomatopeias duplicadas de efeitos em `public/sfx/` são removidas automaticamente; todos os clipes recebem corte de silêncio nas pontas e normalização linear (`-20 dBFS RMS`, pico máximo `-3.0 dBFS`), com ducking suave da trilha instrumental durante falas.

### C. QA Visual em Grade `2×2`, Governança de Contexto e Segurança
- **QA econômico em lote (`gerar-grade-qa.mjs --batch`):** executa **1 único bundle Remotion** (`@remotion/bundler` + `@remotion/renderer`) para exportar múltiplos frames em `--scale=0.5`, compondo grades `2×2` rotuladas com timestamps (`T0..T3`) para validar apoio no chão, contato mão-objeto, enquadramento `16:9`/`9:16` e legendas antes do render final.
- **Termômetro de Contexto e limpeza segura (`limpar-repositorio.mjs`):** script determinístico em Node.js (testado via `node --test`) que:
  - lista arquivos temporários/QA elegíveis para remoção em modo `--dry-run`, protegendo explicitamente roteiros, credenciais, thumbnails e vinhetas oficiais;
  - mede o orçamento de tokens de memórias, backlogs, prompts de agentes e skills, sinalizando excessos antes que degradem latência ou custo.
- **Segurança de credenciais e COPPA:** `.env`, `client_secret.json` e `tokens.json` ficam estritamente fora do controle de versão; metadados passam por sanitização (sem faixas etárias numéricas na descrição nem caracteres restritos), validação programática (`selfDeclaredMadeForKids: true`, limites da API), `--dry-run` e confirmação humana obrigatória antes do upload real.

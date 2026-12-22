# Vila do Sol — Pipeline Multi-Agente de Animação 2D e Publicação Automatizada

![TypeScript](https://img.shields.io/badge/TypeScript-5.7-3178C6?logo=typescript&logoColor=white)
![React](https://img.shields.io/badge/React-19-61DAFB?logo=react&logoColor=black)
![Remotion](https://img.shields.io/badge/Remotion-4.0-0B84F3)
![Node.js](https://img.shields.io/badge/Node.js-22-339933?logo=node.js&logoColor=white)
![Python](https://img.shields.io/badge/Python-3-3776AB?logo=python&logoColor=white)
![Multi-Agent AI](https://img.shields.io/badge/Architecture-Multi--Agent%20AI-7C3AED)
![YouTube Data API v3](https://img.shields.io/badge/YouTube%20Data%20API-v3%20(OAuth%202.0)-FF0000?logo=youtube&logoColor=white)

> **Repositório Vitrine (Case Study / Portfólio):** este repositório público apresenta a arquitetura atual, as decisões de engenharia e contratos de dados sanitizados de um projeto real em produção. O código-fonte completo, prompts proprietários, ativos SVG dos personagens e credenciais permanecem em repositório privado ([veja o aviso em NOTICE.md](./NOTICE.md)) — acesso ao código completo disponível sob demanda em entrevistas técnicas.

---

## Visão Geral e Problema Resolvido

Produzir episódios animados para o YouTube (público infantil, primeira infância) envolve disciplinas que normalmente operam desconectadas: roteiro pedagógico, animação 2D quadro a quadro, síntese de vozes multi-personagem com sincronia labial, mixagem/auditoria de áudio, controle de continuidade visual e metadados em conformidade com regras COPPA.

O **Vila do Sol** resolve esse fluxo ponta a ponta como um **sistema multi-agente orientado a contratos**, transformando um tema em:

- **Episódios horizontais:** `1920×1080 @ 30fps` com vinheta curta de `3s`, legendas acessíveis e thumbnail `1280×720` **Cena Viva (zero texto)**;
- **YouTube Shorts verticais:** `1080×1920 @ 30fps` (`9:16`, `25–55s`), sem vinheta e com reenquadramento dinâmico;
- **Publicação automatizada** via **YouTube Data API v3** com gates humanos antes de gastos irreversíveis ou uploads públicos.

---

## Escala Atual do Projeto em Produção

| Métrica | Valor observado |
| :--- | :--- |
| **Módulos desacoplados** | `3` (`roteiro/`, `animacao/`, `publicacao/`) com leitura unidirecional |
| **Agentes especializados** | `9` subagentes consolidados *(enxugado de 11 para 9 para reduzir latência e tokens)* |
| **Fluxos orquestrados (*skills*)** | `11` skills de produção do canal (incluindo `produzir-short` e `limpar-repositorio`) + `7` skills oficiais do Remotion |
| **Pacotes roteirizados** | `25` pacotes de handoff estruturados (`23` episódios `16:9` + `2` Shorts `9:16`) |
| **Entregas renderizadas** | `27` produções no catálogo (`23` episódios, `2` compilados e `2` Shorts inéditos) |
| **Publicações automatizadas** | `29` pacotes publicados via YouTube Data API v3 (`upload-result.json` auditáveis) |
| **Provedores/Modos de áudio** | `6` (`--draft`, TTS local Windows, Edge Neural, Azure AI Speech, Gemini 2.5 Flash TTS e `--hybrid-tts` combinando Gemini + ElevenLabs Flash v2.5) |

---

## Arquitetura do Pipeline

```mermaid
flowchart LR
    Orq["Coordenador (11 Skills • 9 Agentes)"] --> R1

    subgraph D1["1. Roteiro (roteiro/)"]
        R1["Roteirista + Pesquisador"] --> R2["QA Editorial & Técnico 2D"]
        R2 --> R3["Contrato: cenas.json + narracao.txt"]
    end

    R3 -->|"Leitura apenas"| A1

    subgraph D2["2. Engine v3 & Áudio Híbrido (animacao/)"]
        A1["Áudio --draft gratuito + Manifest 30fps"] --> A2["Remotion Rig v2 + choreograph()"]
        A2 --> G1{{"Gate 1: Remotion Studio"}}
        G1 -->|"Aprovado"| A3["--hybrid-tts (Gemini + ElevenLabs) + SFX"]
        A3 --> A4["QA Áudio & Grade 2×2 (--scale=0.5)"]
        A4 --> A5["MP4 16:9 / Shorts 9:16 + Thumb Cena Viva"]
    end

    A5 -->|"Leitura apenas"| P1

    subgraph D3["3. Publicação & Governança (publicacao/)"]
        P1["Metadados & Benchmark PT-BR"] --> P2["Validação COPPA/API + --dry-run"]
        P2 --> G2{{"Gate 2: Aprovação Humana"}}
        G2 -->|"Confirmado"| P3["Upload OAuth 2.0 (YouTube Data API v3)"]
    end
```

> Para o diagrama de sequência completo, detalhes da Engine v3, áudio híbrido, **Protocolo de Devolução Técnica** e **Termômetro de Contexto**, consulte [docs/arquitetura.md](./docs/arquitetura.md).

---

## Principais Decisões de Engenharia

### 1. Orquestração Multi-Agente Enxuta e Fronteiras Rígidas
- **Isolamento por domínio:** `animacao/` consome `roteiro/` apenas como leitura; `publicacao/` consome `roteiro/` e `animacao/` apenas como leitura.
- **Consolidação `11 → 9` agentes e tiering de modelos:** escrita, arquitetura e inspeção espacial rodam no modelo principal (`inherit`), enquanto auditorias determinísticas, geração de vozes e publicação em passada única rodam em tier `flash`.
- **Protocolo de Devolução Técnica:** se uma cena falhar visualmente no Remotion Studio, a animação pausa e emite diagnóstico estruturado sem editar o roteiro nem deformar rigs 2D.

### 2. Engine v3 + Rig v2 (`30fps`, `16:9` e Shorts `9:16`)
- **Animação 100% determinística por frame:** zero CSS transitions/`@keyframes`; tudo guiado por `useCurrentFrame()`, `useVideoConfig()`, `interpolate()` e `spring()`.
- **Coreografia semântica e física contínua:** a DSL `choreograph()` expande sequências legíveis em `VisualCue[]` ancorados em trechos de fala (nunca em frames fixos), `resolvePropTransferState()` gerencia entregas cenário → mão → destino sem teleporte ou duplicidade, e `DeclarativeCameraKeyframe` suporta `followCharacter` e paralaxe.
- **Rig v2 e lip-sync a custo zero:** olhos com `sclera`, giro 2.5D suave, cel-shading e alinhamento de solo `flex-end`; lip-sync guiado localmente pelo envelope RMS dos `.wav` (`mouthTrack`).

### 3. Pipeline de Áudio Híbrido (`--hybrid-tts`)
- **Prototipagem zero-custo:** `--draft` gera áudios-guia silenciosos e o `manifest.json` para validar ritmo, câmera e legendas no Studio antes de qualquer chamada paga.
- **Combinação de motores + cache por hash:** `NARRADOR` em Gemini 2.5 Flash TTS e personagens em ElevenLabs `eleven_flash_v2_5` (`languageCode: "pt"`), com suporte a mais 4 backends e política anti-sotaque (bloqueio de vozes `Multilingual`).
- **Qualidade acústica automatizada:** mapa `pronuncia_ssml` (ajusta a pronúncia mantendo a legenda fiel), remoção de onomatopeias duplicadas de SFX, normalização linear (`-20 dBFS RMS`, pico `-3.0 dBFS`) e ducking suave da trilha durante falas.

### 4. QA em Grade `2×2`, Publicação Segura e Governança de Contexto
- **Inspeção visual econômica:** `gerar-grade-qa.mjs --batch` faz **1 único bundle Remotion** e renderiza múltiplos frames (`--scale=0.5`) em grades `2×2` rotuladas com timestamps (`T0..T3`) para checar apoio no chão, props e legendas acima da margem segura.
- **Publicação auditável (episódios e Shorts):** validação programática de limites da API, COPPA (`selfDeclaredMadeForKids`), `--dry-run` e gate humano antes do upload OAuth 2.0.
- **Governança de repositório:** `limpar-repositorio.mjs` executa limpeza segura (`--dry-run` primeiro) e audita o tamanho dos contextos/prompts via **Termômetro de Contexto**, com cobertura de testes via `node --test`.

---

## Stack Tecnológica

| Camada | Tecnologias |
| :--- | :--- |
| **Engine de Vídeo & UI** | Remotion 4 (`@remotion/cli`, `@remotion/media`, `@remotion/bundler`, `@remotion/renderer`), React 19, TypeScript 5.7, SVG paramétrico |
| **Áudio & Síntese de Voz** | Gemini 2.5 Flash TTS (`@google/genai`), ElevenLabs (`eleven_flash_v2_5` / Eleven Music `music_v2_5`), Azure AI Speech, Edge TTS (Python), Windows Speech (PowerShell), extração RMS de `.wav` |
| **Automação & CLI** | Node.js 22 (ESM `.mjs`), Python 3, PowerShell |
| **Integrações** | YouTube Data API v3 (`googleapis`), OAuth 2.0 com tokens isolados fora do Git |
| **Orquestração IA** | Arquitetura multi-agente orientada a subagentes e skills com fronteiras de contexto |
| **Qualidade & Testes** | `tsc --noEmit`, `node --test` (publicação e governança), auditoria acústica/pronúncia e QA em grade `2×2` (`--scale=0.5`) |

---

## Contratos de Referência (Sanitizados)

Os arquivos abaixo foram sanitizados (nomes genéricos e sem lógica ou prompts proprietários) para ilustrar a tipagem forte e os contratos entre módulos:

- [contracts/animation-engine.types.ts](./contracts/animation-engine.types.ts) — Interfaces TypeScript da Engine v3 (`VisualCue`, `ChoreographySpec`, `PropTransferState`, `DeclarativeCameraKeyframe`, `EpisodeManifest`).
- [contracts/handoff-scene.example.json](./contracts/handoff-scene.example.json) — Contrato JSON entregue pela etapa de roteiro para o motor de animação.
- [contracts/publication-metadata.example.json](./contracts/publication-metadata.example.json) — Contrato JSON de metadados validados para publicação no YouTube.
- [docs/arquitetura.md](./docs/arquitetura.md) — Deep-dive técnico com diagrama de sequência e detalhamento das soluções de engenharia.

---

## Demonstração Visual

- **Canal no YouTube (Projeto em Produção):** [Vila do Sol Infantil](https://www.youtube.com/@ViladoSolInfantil)

### 1. Remotion Studio (`npm run dev` — Gate 1, `--draft` Gratuito)
Ambiente de inspeção usado para validar ritmo, keyframes de câmera, `VisualCues` e legendas em tempo real antes da síntese final de voz:

![Remotion Studio — Timeline e Preview 2D](./assets/remotion-studio.png)

### 2. Cena `16:9` — Engine v3 + Rig v2 e Legenda Estilo C
Trio em Rig v2 (olhos `sclera`, cel-shading, giro 2.5D suave) interagindo com props detalhados e balão de legenda com cor dinâmica conforme o falante:

![Cena 16:9 em Engine v3 e Rig v2 com legenda dinâmica](./assets/cena-engine-v3-rig-v2.png)

### 3. Thumbnail Automatizada (`1280×720`) — Padrão Cena Viva (Zero Texto)
Composição `<Still />` gerada diretamente pelo código do episódio, com micro-história visual, halo corrigido por temperatura, badge estático e canto inferior direito livre para o selo de duração do YouTube:

![Thumbnail 1280x720 Cena Viva sem texto via Remotion Still](./assets/thumbnail-remotion-still.png)

### 4. YouTube Short (`9:16`, `1080×1920 @ 30fps`) + Grade de QA `2×2`
Reenquadramento vertical automático combinado com a grade de QA `2×2` (`gerar-grade-qa.mjs --batch`, timestamps `T0..T3`) gerada em 1 único bundle:

![Short vertical 9:16 e grade de QA 2x2](./assets/short-vertical-qa-grid.png)

---

## Autor e Contato

- **Nome:** `Rodrigo Anjinho Gomes`
- **LinkedIn:** `https://www.linkedin.com/in/rodrigo-anjinho-gomes/`
- **GitHub:** `https://github.com/RoGomes96`
- **E-mail:** `rogomes96@outlook.com`
- **YouTube (Projeto em Produção):** `https://www.youtube.com/@ViladoSolInfantil`

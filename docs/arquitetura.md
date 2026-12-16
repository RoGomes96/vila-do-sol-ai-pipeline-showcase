# Arquitetura Detalhada — Vila do Sol

Este documento aprofunda as decisões técnicas, os contratos entre domínios e os mecanismos de segurança e controle de custo implementados no pipeline **Vila do Sol**.

---

## 1. Fluxo Ponta a Ponta e Gates Humanos

```mermaid
sequenceDiagram
    actor User as Produtor / Usuário
    participant Orq as Coordenador
    participant Rot as Módulo Roteiro
    participant Anim as Módulo Animação (Remotion)
    participant Pub as Módulo Publicação (YouTube)

    User->>Orq: Solicita novo episódio (tema ou backlog)
    Orq->>Rot: Delega criação e revisões (Editorial + Técnica 2D)
    Rot-->>Orq: Entrega pacote (cenas.json, narracao.txt, youtube.md)

    Orq->>Anim: Gera áudios-guia (--draft) e manifest.json
    Orq->>Anim: Monta composição, VisualCues e keyframes de câmera
    Anim-->>User: Gate 1 — Preview no Remotion Studio (custo R$ 0)
    User-->>Orq: Aprova ritmo/enquadramento (ou aciona Devolução Técnica)

    Orq->>Anim: Gera vozes finais (Azure/Gemini TTS com cache) + SFX
    Orq->>Anim: Executa QA de áudio e continuidade (--scale=0.5)
    Anim-->>Orq: Renderiza MP4 (1920x1080) + Thumbnail PNG (1280x720)

    Orq->>Pub: Prepara metadados, valida COPPA/API e roda --dry-run
    Pub-->>User: Gate 2 — Apresenta Título, Tags, Thumbnail e Privacidade
    User-->>Pub: Aprovação explícita para envio
    Pub-->>User: Upload via YouTube Data API v3 (OAuth 2.0) + recibo
```

---

## 2. Fronteiras Rígidas e Contratos Entre Módulos

O workspace é dividido em três diretórios independentes com **fluxo de dados unidirecional**:

1. **`roteiro/` → `cenas.json` + `narracao.txt` + `youtube.md`**
   - Responsável exclusivamente por pesquisa temática, estrutura narrativa, validação pedagógica e validação técnica prévia de viabilidade 2D.
   - Um script determinístico gera `narracao.txt` a partir de `cenas.json` e valida campos obrigatórios, contagem de palavras, pausas dramáticas (`[pausa 2s]`) e proporção entre narração e falas.
   - Exemplo sanitizado em [../contracts/handoff-scene.example.json](../contracts/handoff-scene.example.json).

2. **`animacao/` → `EpisodeManifest` → `.mp4` + `.png`**
   - Lê `roteiro/` **apenas como fonte** (nunca edita arquivos de roteiro).
   - Converte `cenas.json` + arquivos `.wav` em um manifesto tipado ([../contracts/animation-engine.types.ts](../contracts/animation-engine.types.ts)) com `startFrame`, `durationFrames` e `mouthTrack` exatos a `24 fps`.
   - Caso uma cena validada no papel se mostre inviável na montagem visual, aplica o **Protocolo de Devolução Técnica**: interrompe a cena afetada e gera um diagnóstico objetivo para decisão humana antes de gastar API de voz.

3. **`publicacao/` → `metadata.json` → YouTube Data API v3**
   - Lê `roteiro/` e `animacao/` **apenas como fonte**.
   - Centraliza preparação de metadados, pesquisa periódica de padrões de descrição, revisão automática de texto, validação de restrições da API e upload OAuth 2.0 com recibo auditável.
   - Exemplo sanitizado em [../contracts/publication-metadata.example.json](../contracts/publication-metadata.example.json).

---

## 3. Soluções de Engenharia em Destaque

### A. Sincronização Semântica via `VisualCue`
Em pipelines tradicionais de vídeo programático, animações secundárias são presas a frames absolutos (`frame: 342`). Isso quebra sempre que uma fala é reescrita ou o provedor de TTS altera a cadência em alguns décimos de segundo.

No **Vila do Sol**, cada episódio declara gatilhos `VisualCue` ancorados semanticamente:
- Um cue referencia `sceneId` + `matchText` (trecho case-insensitive da fala) ou `segmentId`.
- Em tempo de renderização, o motor localiza o `startFrame` real daquele segmento no `EpisodeManifest` e interpola a propriedade alvo (`offsetX`, `offsetY`, `expression`, `action`, `propVisible`, etc.) ao longo de `transitionFrames`.
- Deslocamentos suportam `steps`, dividindo o trajeto em passos discretos com leve arco vertical e ativação automática da ação de caminhada.
- Cues marcados com `persist: true` propagam o estado visual para as cenas seguintes, garantindo continuidade sem duplicar configuração manual.

### B. Lip-Sync Determinístico via Envelope RMS (`mouthTrack`)
Em vez de pagar por modelos de *viseme* ou *lip-sync* em nuvem:
1. O gerador de áudio lê os samples PCM do arquivo `.wav` recém-sintetizado (ou do áudio-guia `--draft`).
2. Calcula a energia RMS por janela equivalente a cada frame de vídeo (`1 / 24s`), normalizando os picos para o intervalo `[0, 1]`.
3. Armazena o array compacto `mouthTrack` diretamente no `SegmentManifest`.
4. Durante a renderização no Remotion, o rig SVG lê `mouthTrack[localFrame]` e encerra o movimento bucal exatamente ao atingir `durationSec * fps`, evitando abertura residual da boca durante silêncios pós-fala.

### C. Governança de Custos, Qualidade e Credenciais
- **Fluxo `--draft` antes de APIs pagas:** todo episódio é montado, revisado no Remotion Studio e ajustado em câmera/cues sem nenhum gasto de síntese neural.
- **Cache incremental por hash de fala:** ao gerar vozes reais, apenas falas cujo texto ou voz configurada mudaram são reenviadas à API.
- **Inspeção visual econômica:** frames estratégicos de cada cena são exportados em escala reduzida (`--scale=0.5`) para checagem de enquadramento, apoio no chão e legibilidade das legendas antes do render completo `1920×1080`.
- **Segurança de segredos e COPPA:** arquivos `.env`, `client_secret.json` e `tokens.json` ficam estritamente fora do controle de versão; uploads reais exigem validação programática (`madeForKids`, limites de título/tags) + simulação `--dry-run` + confirmação explícita do operador.

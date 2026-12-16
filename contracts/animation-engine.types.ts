/**
 * Contratos de referência (versão sanitizada) do motor de animação 2D em Remotion + TypeScript.
 *
 * Representa a modelagem de domínio usada para desacoplar o roteiro estruturado
 * da renderização determinística quadro a quadro (24 fps).
 */

export type CharacterId = 'PersonagemA' | 'PersonagemB' | 'PersonagemC';

export type SpeakerRole = 'NARRADOR' | 'PERSONAGEM_A' | 'PERSONAGEM_B' | 'PERSONAGEM_C';

export type Expression =
  | 'feliz'
  | 'triste'
  | 'surpreso'
  | 'pensativo'
  | 'calmo'
  | 'orgulhoso'
  | 'bravo'
  | 'com_medo';

export type ArmPose = 'hold' | 'raise' | 'offer' | 'shake' | 'wave';

export type CharacterAction =
  | 'idle'
  | 'wave'
  | 'jump'
  | 'walk'
  | 'lookAround'
  | 'point'
  | 'hug'
  | 'clap'
  | 'holdProp';

export type EyeGaze = {
  readonly x: number;
  readonly y?: number;
};

export type CameraKeyframe = {
  readonly frame: number;
  readonly zoom: number;
  readonly focusX?: number;
  readonly focusY?: number;
};

export type FrameRange = {
  readonly start: number;
  readonly end: number;
};

export type ReactionBadgeKind =
  | 'star'
  | 'exclamation'
  | 'heart'
  | 'sweat'
  | 'music'
  | 'question';

export type SceneGagKind =
  | 'prop_bounce'
  | 'sticker_drop'
  | 'peekaboo'
  | 'reaction_badge';

export type SceneGagSpec = {
  readonly kind: SceneGagKind;
  readonly triggerText?: string;
  readonly character?: CharacterId;
  readonly badge?: ReactionBadgeKind;
};

/**
 * Propriedades animáveis por gatilho semântico (`VisualCue`).
 * Permite disparar mudanças de estado no meio de uma narração sem acoplar a frame fixo.
 */
export type VisualCueProp =
  | 'offsetX'
  | 'offsetY'
  | 'action'
  | 'expression'
  | 'propVisible'
  | 'accentIntensity';

export type VisualCue = {
  readonly sceneId: number;
  /** Trecho case-insensitive da fala que dispara o gatilho (omitido = frame 0 da cena) */
  readonly matchText?: string;
  /** ID exato do segmento (alternativa ao matchText) */
  readonly segmentId?: string;
  readonly character: CharacterId;
  readonly prop: VisualCueProp;
  readonly value: number | boolean | CharacterAction | Expression;
  /** Duração da transição suave em frames (padrão: 14 frames ≈ 0,58s @ 24fps) */
  readonly transitionFrames?: number;
  /** Divide o deslocamento em N passos discretos com arco vertical */
  readonly steps?: number;
  /** Se true, o estado persiste nas cenas seguintes até outro cue alterá-lo */
  readonly persist?: boolean;
  /** Atraso opcional em frames após o startFrame do segmento */
  readonly offsetFrames?: number;
};

export type SegmentManifest =
  | {
      readonly id: string;
      readonly type: 'speech';
      readonly speaker: SpeakerRole;
      readonly text: string;
      readonly audioFile: string;
      readonly durationSec: number;
      readonly startFrame: number;
      readonly durationFrames: number;
      /** Envelope RMS normalizado por frame extraído localmente do arquivo .wav */
      readonly mouthTrack?: readonly number[];
      readonly emotion?: Expression;
      readonly sfxBefore?: string;
      readonly sfxAfter?: string;
    }
  | {
      readonly id: string;
      readonly type: 'pause';
      readonly durationSec: number;
      readonly startFrame: number;
      readonly durationFrames: number;
    };

export type SceneManifest = {
  readonly id: number;
  readonly block: number;
  readonly location: string;
  readonly characters: readonly CharacterId[];
  readonly actionDescription: string;
  readonly initialExpressions: Readonly<Record<string, Expression>>;
  readonly cameraPreset: string;
  readonly soundtrackNote: string;
  readonly sfxNotes: readonly string[];
  readonly gag?: SceneGagSpec;
  readonly startFrame: number;
  readonly durationFrames: number;
  readonly segments: readonly SegmentManifest[];
};

export type AudioSynthesisMode =
  | 'draft'
  | 'local-tts'
  | 'edge-tts'
  | 'azure-tts'
  | 'cloud-tts';

export type EpisodeManifest = {
  readonly slug: string;
  readonly episodeNumber: number;
  readonly title: string;
  readonly fps: number;
  readonly totalFrames: number;
  readonly totalDurationSec: number;
  readonly mode: AudioSynthesisMode;
  readonly scenes: readonly SceneManifest[];
};

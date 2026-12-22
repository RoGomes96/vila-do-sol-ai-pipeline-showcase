/**
 * Contratos de referência (versão sanitizada) do motor de animação 2D em Remotion + TypeScript.
 *
 * Representa a modelagem de domínio (Engine v3 + Rig v2) usada para desacoplar o roteiro
 * estruturado da renderização determinística quadro a quadro (30 fps; configurável por episódio).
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

export type ArmPose =
  | 'hold'
  | 'raise'
  | 'offer'
  | 'shake'
  | 'wave'
  | 'pat'
  | 'pour'
  | 'place'
  | 'reach'
  | 'scoop';

export type CharacterAction =
  | 'idle'
  | 'wave'
  | 'jump'
  | 'walk'
  | 'hop'
  | 'lookAround'
  | 'point'
  | 'hug'
  | 'clap'
  | 'holdProp'
  | 'patProp'
  | 'reachOut'
  | 'reachDown'
  | 'pourProp'
  | 'twoHandsHold';

export type ListenerMood = 'default' | 'curious' | 'excited' | 'calm' | 'sleepy';

export type AttentionTarget = {
  readonly x: number;
  readonly y?: number;
};

export type EyeGaze = {
  readonly x: number;
  readonly y?: number;
};

export type CameraAnchor = {
  readonly matchText?: string;
  readonly segmentId?: string;
  readonly offsetFrames?: number;
};

export type CameraKeyframe = {
  readonly frame: number;
  readonly zoom: number;
  readonly focusX?: number;
  readonly focusY?: number;
  readonly followCharacter?: CharacterId;
  readonly followOffsetX?: number;
  readonly followOffsetY?: number;
};

export type DeclarativeCameraKeyframe = {
  readonly frame?: number;
  readonly anchor?: CameraAnchor;
  readonly zoom: number;
  readonly focusX?: number;
  readonly focusY?: number;
  readonly followCharacter?: CharacterId;
  readonly followOffsetX?: number;
  readonly followOffsetY?: number;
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
  | 'torsoLean'
  | 'flipX'
  | 'zIndex'
  | 'eyeGazeX'
  | 'eyeGazeY'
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
  /** Duração da transição suave em frames (ex.: 14–18 frames ≈ 0,5s @ 30fps) */
  readonly transitionFrames?: number;
  /** Divide o deslocamento em N passos discretos com arco vertical */
  readonly steps?: number;
  /** Estilo de locomoção durante deslocamentos offsetX/offsetY */
  readonly moveStyle?: 'walk' | 'hop';
  /** Se true, o estado persiste nas cenas seguintes até outro cue alterá-lo */
  readonly persist?: boolean;
  /** Atraso opcional em frames após o startFrame do segmento */
  readonly offsetFrames?: number;
};

/**
 * DSL declarativa de coreografia (`choreograph()`).
 * Expande sequências encadeadas (andar → virar → agir → reagir) em `VisualCue[]`.
 */
export type ChoreographyAnchor = {
  readonly matchText?: string;
  readonly segmentId?: string;
  readonly offsetFrames?: number;
};

export type ChoreographyStep =
  | {
      readonly type: 'moveTo';
      readonly offsetX: number;
      readonly offsetY?: number;
      readonly frames?: number;
      readonly walkSteps?: number;
      readonly moveStyle?: 'walk' | 'hop';
      readonly autoFlip?: boolean;
      readonly flipX?: boolean;
      readonly zIndex?: number;
      readonly gazeX?: number;
      readonly gazeY?: number;
      readonly persist?: boolean;
    }
  | {
      readonly type: 'face';
      readonly flipX: boolean;
      readonly zIndex?: number;
      readonly gazeX?: number;
      readonly gazeY?: number;
      readonly frames?: number;
      readonly persist?: boolean;
    }
  | {
      readonly type: 'act';
      readonly action: CharacterAction;
      readonly frames: number;
      readonly torsoLean?: number;
      readonly transitionFrames?: number;
      readonly endAction?: CharacterAction;
      readonly resetLean?: boolean;
    }
  | {
      readonly type: 'express';
      readonly expression: Expression;
      readonly frames?: number;
      readonly persist?: boolean;
    }
  | {
      readonly type: 'wait';
      readonly frames: number;
    };

export type ChoreographySpec = {
  readonly sceneId: number;
  readonly character: CharacterId;
  readonly anchor?: ChoreographyAnchor;
  readonly initialOffsetX?: number;
  readonly steps: readonly ChoreographyStep[];
};

/**
 * Máquina de estados contínua de transferência de objetos
 * (`origin -> picking -> held -> placing -> placed`), evitando duplicidade ou teleporte.
 */
export type PropTransferPhase =
  | 'origin'
  | 'picking'
  | 'held'
  | 'placing'
  | 'placed';

export type PropTransferParams = {
  readonly frame: number;
  readonly pickFrame: number;
  readonly placeFrame: number;
  readonly transitionFrames?: number;
  readonly settleFrames?: number;
  readonly pickPose?: ArmPose;
  readonly holdPose?: ArmPose;
  readonly placePose?: ArmPose;
};

export type PropTransferState = {
  readonly phase: PropTransferPhase;
  readonly showAtOrigin: boolean;
  readonly showInHand: boolean;
  readonly showAtTarget: boolean;
  readonly armPose: ArmPose;
  readonly prevPose?: ArmPose;
  readonly poseTransitionProgress: number;
  readonly targetSettleProgress: number;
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
  | 'gemini-tts'
  | 'hybrid-tts';

export type EpisodeManifest = {
  readonly slug: string;
  readonly episodeNumber: number;
  readonly format?: 'episode' | 'short';
  readonly title: string;
  readonly fps: number;
  readonly totalFrames: number;
  readonly totalDurationSec: number;
  readonly mode: AudioSynthesisMode;
  readonly scenes: readonly SceneManifest[];
};

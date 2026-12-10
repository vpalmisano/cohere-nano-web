export interface CohereNanoWord {
  text: string;
  start: number;
  end: number;
  spacingBefore?: string;
}

export interface CohereNanoTranscript {
  text: string;
  words: CohereNanoWord[];
}

export type CohereNanoProgress =
  | { type: "download"; loaded: number; total: number; percent: number }
  | { type: "ready"; model: string }
  | {
      type: "transcription-progress";
      frac: number;
      windowsDone: number;
      totalWindows: number;
    }
  | { type: "transcribing"; samples: number }
  | { type: "loading"; modelURL: string }
  | { type: "log"; message: string };

export interface CohereNanoOptions {
  modelURL?: string;
  onProgress?: (event: CohereNanoProgress) => void;
}

export interface CohereNanoTranscribeOptions {
  language?: string;
  mode?: "verbatim" | "clean";
  audioOffset?: number;
  onProgress?: (event: CohereNanoProgress) => void;
}

export interface CohereNanoTranscriber {
  load(): Promise<void>;
  transcribe(
    audio: Blob,
    options?: CohereNanoTranscribeOptions,
  ): Promise<CohereNanoTranscript>;
  dispose(): void;
}

export function createCohereNano(
  options?: CohereNanoOptions,
): CohereNanoTranscriber;

export function transcriptFromCohereOutput(
  output: {
    text: string;
    words?: Array<{ text: string; timestamp?: [number, number] | null }>;
  },
  audioOffset?: number,
): CohereNanoTranscript;

export function splitChunks(
  pcm: Float32Array,
  options?: { sr?: number; maxClip?: number; overlap?: number; window?: number },
): Array<[number, number]>;

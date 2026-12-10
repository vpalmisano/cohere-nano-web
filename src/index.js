import debug from "debug";
import { Transcriber, splitChunks } from "./cohere-nano/transcribe.js";

const log = debug("cohere-nano-web");
const DEFAULT_MODEL_URL = "https://huggingface.co/vpalmisano/cohere-nano-web/resolve/main/";

export function transcriptFromCohereOutput(output, audioOffset = 0) {
  let textPosition = 0;
  const words = (output.words ?? []).flatMap(({ text, timestamp }) => {
    const [start, end] = timestamp ?? [];
    const word = text.trim();
    if (
      !word ||
      !Number.isFinite(start) ||
      !Number.isFinite(end) ||
      end < start
    )
      return [];
    const index = output.text.indexOf(word, textPosition);
    const gap = index < 0 ? undefined : output.text.slice(textPosition, index);
    if (index >= 0) textPosition = index + word.length;
    return [
      {
        text: word,
        ...(gap !== undefined && /^\s*$/u.test(gap)
          ? { spacingBefore: gap }
          : {}),
        start: audioOffset + start,
        end: audioOffset + end,
      },
    ];
  });

  if (output.text.trim() && words.length === 0) {
    throw new Error(
      "Cohere Transcribe 2 Nano returned no usable word-level timestamps.",
    );
  }
  return { text: output.text, words };
}

async function decodeAudio(audio) {
  const context = new OfflineAudioContext(1, 1, 16_000);
  const decoded = await context.decodeAudioData(await audio.arrayBuffer());
  const samples = new Float32Array(decoded.length);
  for (let channel = 0; channel < decoded.numberOfChannels; channel++) {
    const values = decoded.getChannelData(channel);
    for (let index = 0; index < values.length; index++) {
      samples[index] += values[index] / decoded.numberOfChannels;
    }
  }
  return samples;
}

export function createCohereNano({
  modelURL = DEFAULT_MODEL_URL,
  onProgress = () => {},
} = {}) {
  let worker;
  let ready = false;
  let loading;
  let loadRequest;
  let transcriptionRequest;
  let transcribing = false;
  let progress = onProgress;

  function reset(error) {
    log("reset worker | error:%s", error?.message ?? "none");
    const currentWorker = worker;
    const pendingLoad = loadRequest;
    const pendingTranscription = transcriptionRequest;
    worker = undefined;
    ready = false;
    loading = undefined;
    loadRequest = undefined;
    transcriptionRequest = undefined;
    transcribing = false;
    currentWorker?.terminate();
    if (error) {
      pendingLoad?.reject(error);
      pendingTranscription?.reject(error);
    }
  }

  function handleMessage({ data }) {
    if (data.type === "download") {
      const { loaded, total } = data.payload;
      const percent = total ? Math.round((loaded / total) * 100) : 0;
      log("download %d/100", percent);
      progress({ type: "download", loaded, total, percent });
    } else if (data.type === "ready") {
      log("ready | model:%s", data.model);
      ready = true;
      loadRequest?.resolve();
      loadRequest = undefined;
      loading = undefined;
      progress({ type: "ready", model: data.model });
    } else if (data.type === "progress") {
      progress({ type: "transcription-progress", ...data });
    } else if (data.type === "complete") {
      const request = transcriptionRequest;
      transcriptionRequest = undefined;
      request?.resolve(data);
    } else if (data.type === "error") {
      reset(new Error(data.message));
    } else if (data.type === "log") {
      log("worker | %s", data.message);
      progress({ type: "log", message: data.message });
    }
  }

  async function load() {
    if (ready) return;
    if (loading) return loading;
    if (
      typeof navigator === "undefined" ||
      !("gpu" in navigator) ||
      !navigator.gpu
    ) {
      throw new Error(
        "Cohere Transcribe 2 Nano requires WebGPU in this browser.",
      );
    }

    worker = new Worker(new URL("./cohere-nano/worker.js", import.meta.url), {
      type: "module",
    });
    worker.addEventListener("message", handleMessage);
    worker.addEventListener("error", (event) => {
      reset(new Error(event.message || "Cohere worker failed."));
    });
    const loadPromise = new Promise((resolve, reject) => {
      loadRequest = { resolve, reject };
    });
    loading = loadPromise;
    progress({ type: "loading", modelURL });
    try {
      worker.postMessage({ type: "load", model: modelURL });
    } catch (error) {
      reset(error instanceof Error ? error : new Error(String(error)));
    }
    return loadPromise;
  }

  async function transcribe(audio, options = {}) {
    if (transcribing)
      throw new Error("Cohere Nano is already transcribing audio.");
    transcribing = true;
    progress = options.onProgress ?? onProgress;
    try {
      const samples = await decodeAudio(audio);
      await load();
      if (!worker) throw new Error("Cohere worker failed to start.");

      progress({ type: "transcribing", samples: samples.length });
      const output = await new Promise((resolve, reject) => {
        transcriptionRequest = { resolve, reject };
        try {
          worker.postMessage(
            {
              type: "transcribe",
              audio: samples,
              language: options.language ?? "auto",
              mode: options.mode ?? "verbatim",
            },
            [samples.buffer],
          );
        } catch (error) {
          transcriptionRequest = undefined;
          reject(error);
        }
      });
      return transcriptFromCohereOutput(output, options.audioOffset ?? 0);
    } finally {
      transcribing = false;
    }
  }

  function dispose() {
    reset(new Error("Cohere worker was disposed."));
  }

  return { load, transcribe, dispose };
}

export { splitChunks };

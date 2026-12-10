# Cohere Nano Web

[GitHub](https://github.com/vpalmisano/cohere-nano-web) | [Demo](https://vpalmisano.github.io/cohere-nano-web/) | [Hugging Face](https://huggingface.co/vpalmisano/cohere-nano-web)

Browser-side inference for Cohere Transcribe 2 Nano using a quantized WebGPU engine. It returns a transcript plus word/token-level timestamps (Chinese and Japanese are timestamped token by token). Audio is processed locally.

## Requirements

- Node.js 22 or newer for development
- A browser with WebGPU and a functioning graphics adapter/driver
- An internet connection to download the model (about 236 MiB) from the [Hugging Face model repository](https://huggingface.co/vpalmisano/cohere-nano-web) on first use

The model data is fetched directly from Hugging Face; audio is still processed locally and never uploaded.

## Run the demo

```sh
npm install
npm run dev
```

Open the Vite URL, choose an audio file, then select language and transcript mode. No audio is uploaded. The demo shows the transcript and word timings.

`npm run build` builds the demo and copies `model/` into `dist/model/`. To self-host the model with the static site instead of using Hugging Face, set `modelURL` to `new URL("model/", location.href).href`. Serve the app over HTTPS (or localhost) for WebGPU.

## Use the API

```js
import { createCohereNano } from "@vpalmisano/cohere-nano-web";

const transcriber = createCohereNano({
  modelURL: "https://huggingface.co/vpalmisano/cohere-nano-web/resolve/main/",
  onProgress: (event) => console.log(event),
});

const result = await transcriber.transcribe(audioFile, {
  language: "en", // or 'auto'
  mode: "verbatim", // or 'clean'
  audioOffset: 0,
});
console.log(result.text);
console.log(result.words); // { text, start, end, spacingBefore? }[]
```

TypeScript declarations are included. Call `transcriber.dispose()` when finished to release the worker and WebGPU device. The model path must be served with CORS enabled if hosted on another origin.

## Model files and licenses

- Browser engine and alignment implementation adapted from [Oskar Austegard's `cohere-transcribe-pack/web`](https://github.com/oaustegard/experiments/tree/6896fa9f5f8644fc0487be855bdb751fecd72b7f/cohere-transcribe-pack/web), MIT; see [`LICENSE`](./LICENSE).
- Model weights: [Cohere Transcribe 2 Nano](https://huggingface.co/CohereLabs/cohere-transcribe-2.0-nano), Apache-2.0; license text is in [`model/LICENSE`](./model/LICENSE).
- The local pack uses the `nano-g128` quantization published by the engine author. The original pack endpoint is [model-packs.austegard.workers.dev](https://model-packs.austegard.workers.dev/models/cohere-transcribe-pack/nano-g128/).

## Development checks

```sh
npm test
npm run check
```

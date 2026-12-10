import { createCohereNano } from "./index.js";

const audioInput = document.querySelector("#audio");
const languageInput = document.querySelector("#language");
const modeInput = document.querySelector("#mode");
const button = document.querySelector("#transcribe");
const status = document.querySelector("#status");
const text = document.querySelector("#text");
const words = document.querySelector("#words");
const transcriber = createCohereNano({
  onProgress(event) {
    if (event.type === "download") {
      status.textContent = `Downloading model: ${event.percent}%`;
    } else if (event.type === "transcription-progress") {
      status.textContent = `Transcribing audio chunk ${event.windowsDone} of ${event.totalWindows}…`;
    } else if (event.type === "ready") {
      status.textContent = "Model ready.";
    } else if (event.type === "loading") {
      status.textContent =
        "Loading model… The first download is about 236 MiB.";
    } else if (event.type === "log") {
      status.textContent = event.message;
    }
  },
});

audioInput.addEventListener("change", () => {
  button.disabled = !audioInput.files?.length;
});

button.addEventListener("click", async () => {
  const audio = audioInput.files?.[0];
  if (!audio) return;
  button.disabled = true;
  text.textContent = "";
  words.replaceChildren();
  try {
    status.textContent = "Starting transcription…";
    const result = await transcriber.transcribe(audio, {
      language: languageInput.value,
      mode: modeInput.value,
      onProgress(event) {
        if (event.type === "download") {
          status.textContent = `Downloading model: ${event.percent}%`;
        } else if (event.type === "transcription-progress") {
          status.textContent = `Transcribing audio chunk ${event.windowsDone} of ${event.totalWindows}…`;
        } else if (event.type === "transcribing") {
          status.textContent = "Transcribing locally…";
        } else if (event.type === "log") {
          status.textContent = event.message;
        }
      },
    });
    text.textContent = result.text;
    for (const word of result.words) {
      const item = document.createElement("li");
      item.textContent = `${word.start.toFixed(2)}–${word.end.toFixed(2)}s  ${word.text}`;
      words.append(item);
    }
    status.textContent = `Done. ${result.words.length} timed words.`;
  } catch (error) {
    status.textContent = error instanceof Error ? error.message : String(error);
  } finally {
    button.disabled = !audioInput.files?.length;
  }
});

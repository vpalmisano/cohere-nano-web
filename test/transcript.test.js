import assert from "node:assert/strict";
import { test } from "node:test";
import { transcriptFromCohereOutput, splitChunks } from "../src/index.js";

test("maps model word timestamps and preserves transcript spacing", () => {
  const result = transcriptFromCohereOutput(
    {
      text: "Hello, world!",
      words: [
        { text: "Hello,", timestamp: [0.125, 0.4] },
        { text: "world!", timestamp: [0.5, 0.9] },
      ],
    },
    12,
  );
  assert.deepEqual(result.words, [
    { text: "Hello,", spacingBefore: "", start: 12.125, end: 12.4 },
    { text: "world!", spacingBefore: " ", start: 12.5, end: 12.9 },
  ]);
  assert.equal(result.text, "Hello, world!");
});

test("rejects a nonempty transcript when no timed words were returned", () => {
  assert.throws(
    () => transcriptFromCohereOutput({ text: "Hello", words: [] }),
    /no usable word-level timestamps/,
  );
  assert.deepEqual(transcriptFromCohereOutput({ text: "", words: [] }), {
    text: "",
    words: [],
  });
});

test("splits long model audio into overlapping-safe spans", () => {
  const samples = new Float32Array(40 * 16_000);
  const spans = splitChunks(samples);
  assert.ok(spans.length >= 2);
  assert.equal(spans[0][0], 0);
  assert.equal(spans.at(-1)[1], samples.length);
  assert.ok(spans.every(([start, end]) => end > start));
});

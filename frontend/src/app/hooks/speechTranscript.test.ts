import assert from "node:assert/strict";
import test from "node:test";
import { getFinalSpeechTranscript } from "./speechTranscript";

test("only returns newly added final speech results", () => {
  const event = {
    resultIndex: 1,
    results: [
      Object.assign([{ transcript: "first phrase" }], { isFinal: true }),
      Object.assign([{ transcript: "second phrase" }], { isFinal: true }),
    ],
  };

  assert.equal(getFinalSpeechTranscript(event), "second phrase");
});

test("ignores interim results and returns an empty string when no new final result exists", () => {
  const event = {
    resultIndex: 1,
    results: [
      Object.assign([{ transcript: "already emitted" }], { isFinal: true }),
      Object.assign([{ transcript: "still speaking" }], { isFinal: false }),
    ],
  };

  assert.equal(getFinalSpeechTranscript(event), "");
});

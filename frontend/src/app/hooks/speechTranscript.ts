export interface SpeechTranscriptEvent {
  results: ArrayLike<ArrayLike<{ transcript: string }> & { isFinal?: boolean }>;
  resultIndex: number;
}

export function getFinalSpeechTranscript(event: SpeechTranscriptEvent): string {
  return Array.from(event.results)
    .slice(event.resultIndex)
    .filter((result) => result.isFinal !== false)
    .map((result) => result[0]?.transcript || "")
    .join(" ")
    .trim();
}

import type { SegmentCorrectionMetadata } from "@charan-interiors/contracts";

export const SEGMENT_TYPES: SegmentCorrectionMetadata["segment_type"][] = [
  "front_matter",
  "part",
  "chapter",
  "back_matter",
  "other",
];

export const SEGMENT_TYPE_LABELS: Record<SegmentCorrectionMetadata["segment_type"], string> = {
  front_matter: "Front matter",
  part: "Part",
  chapter: "Chapter",
  back_matter: "Back matter",
  other: "Other",
};

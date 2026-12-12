/**
 * Backwards-compatible module entry point.
 *
 * The original implementation hard-coded ten Canva fields. The mapping engine
 * now lives in ./field-mapping.ts and matches any template dataset by field
 * name/alias, so both curated and user-owned templates can be autofilled.
 */
export {
  buildCanvaCanonicalValues,
  mapResumeToCanvaDataset,
  mapResumeToCanvaFields,
  normalizeFieldName,
} from "./field-mapping";
export type {
  CanvaFieldMapping,
  CanvaFieldMappingOptions,
} from "./field-mapping";

// The vowel model (lib/listen/vowel-model.ts), one for the whole page.

import { ASR_MODEL } from "./model";
import { ScoreClient } from "./score-client";
import { VOWEL_MODEL } from "./vowel-model";

export const vowels = new ScoreClient("vowel-worker.js", () => ({
  cdn: ASR_MODEL.transformersCdn,
  id: VOWEL_MODEL.id,
  revision: VOWEL_MODEL.revision,
  dtype: VOWEL_MODEL.dtype,
  webgpu: true,
}));

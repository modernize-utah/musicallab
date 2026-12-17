import { tmpdir } from "node:os";
import { join } from "node:path";

/** The platform rating thresholds for the whole run. One five-star rating is enough to qualify. */
export const E2E_THRESHOLDS = { minRatings: 1, minAverage: 4 };

export const THRESHOLDS_FILE = join(tmpdir(), "musical-lab-e2e-thresholds.json");

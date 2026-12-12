import { JobicyAdapter } from "./jobicy";
import { HimalayasAdapter } from "./himalayas";
import { JobsForceAdapter } from "./jobsforce";
import type { OpportunityProvider, OpportunitySourceAdapter } from "../types";

export const opportunityAdapters: Record<OpportunityProvider, OpportunitySourceAdapter> = {
  jobicy: new JobicyAdapter(),
  himalayas: new HimalayasAdapter(),
  jobsforce_india: new JobsForceAdapter(),
};

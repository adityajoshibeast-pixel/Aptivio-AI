# Phase 5 Provider Compliance

This document records activation gates for Opportunity Radar sources.

## Jobicy

The public API is usable without an API key. Public listings must credit Jobicy and link Apply actions to the listing URL returned by the API. Paid/direct-ATS API access is not used or assumed.

Do not:
- use a Commercial API key or paid endpoint without separate approval;
- disappear or close a listing merely because it leaves the seven-day feed;
- present a listing as Aptivio-original;
- remove Jobicy attribution or source URLs.

## Himalayas

Himalayas listings may be displayed inside Aptivio-operated properties with visible attribution and API-provided application links unchanged. Preserve expiry and eligibility restrictions.

Do not:
- export listings to third-party aggregators or feeds;
- emit Google/LinkedIn JobPosting structured data;
- replace `applicationLink` with another destination;
- claim Aptivio verified the vacancy.

## JobsForce India

`JOBSFORCE_ENABLED=false` is mandatory until written permission for commercial display is obtained.

If permission is confirmed:
1. Record the written approval and approval scope in this repository or an approved compliance record.
2. Set `JOBSFORCE_ENABLED=true` only in server environment configuration.
3. Retrieve listings live and keep only short-lived provider caches.
4. Do not insert JobsForce listings into `public.opportunities` or other permanent listing storage.
5. Preserve source and Apply URLs.
6. For `hiring.type = agency`, label listings as "JobsForce India - recruiting for a confidential client".
7. Never invent or display a named confidential employer.

Public API access alone is not blanket permission to resell or permanently store listing data.

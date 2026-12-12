# Canva Resume Studio Integration

Aptivio AI generates resumes in Canva through the official Canva Connect REST
APIs. Users can pick a curated Aptivio preset, one of their own Canva Brand
Templates, or a Canva design they already copied from a template. Aptivio maps
the saved resume data into the template's Autofill dataset, creates a new Canva
design, and lets the user edit and export it as a PDF.

## Canva account requirements

Autofill is only available to Canva accounts on:

- Canva Pro (including Canva Education and Canva for Nonprofits)
- Canva Teams
- Canva Enterprise

The Canva account that authorizes Aptivio must also have **multi-factor
authentication (MFA)** enabled. Canva controls these eligibility rules; Aptivio
cannot bypass them. The `GET /v1/users/me/capabilities` endpoint is used to
show a warning when the `autofill` capability is missing.

Canva Brand Template listing also requires the authorizing user to have a role
that can access brand templates (for example Team admin, Brand designer,
Organization admin, or Organization designer).

## What Canva's API can and cannot do

Supported Autofill sources:

| Source | Canva request | Notes |
| --- | --- | --- |
| Brand Template | `create_from_brand_template` | Requires a Brand Template that belongs to the user's team. |
| Existing design | `create_from_design` | The design must already contain tagged Autofill data fields. |
| Existing design in place | `update_design` | Not used by Aptivio; each generation creates a new design. |

Canva does **not** expose:

- An API to browse or copy the public Canva template library.
- An API to share a design or template from the app's account into a user's
  Canva account.
- Autofill for ordinary, untagged designs. Text must be tagged as data fields
  in Canva first.

The `POST /v1/designs` copy operation (`type: "design"` or
`type: "brand_template"`) is currently a Canva **preview** feature. It can create
an editable copy when the source is accessible to the user, but preview APIs may
change without notice and public apps that use preview features cannot pass
Canva's app review. Aptivio uses it only as an optional convenience in the
"Use a Canva design" flow.

Because of these limits, an Aptivio user cannot be handed a fully prepared
Aptivio-owned Canva design through the API. The practical models are:

1. **Curated presets** – Aptivio's admin publishes Brand Templates (or
   Autofill-tagged designs) in Canva and maps them to preset IDs through
   `CANVA_STARTER_TEMPLATES`.
2. **User-owned templates** – users browse Brand Templates already shared with
   their Canva account.
3. **Bring your own design** – users open a Canva template, click **Use
   template**, then paste the new design link into Aptivio. Aptivio detects the
   tagged fields and fills them.

## Environment configuration

The existing Canva OAuth variables are required:

```env
CANVA_CLIENT_ID=
CANVA_CLIENT_SECRET=
CANVA_REDIRECT_URI=
CANVA_ENCRYPTION_KEY=
```

`CANVA_ENCRYPTION_KEY` must be a 64-character hex string (32 bytes) used for
AES-256-GCM token encryption at rest.

Optionally publish curated presets by mapping preset IDs to Canva IDs:

```env
CANVA_STARTER_TEMPLATES={"classic-professional":{"canvaId":"EAG...","kind":"brand_template"},"tech-compact":{"canvaId":"DAF...","kind":"design"}}
```

Accepted preset IDs:

`classic-professional`, `modern-sidebar`, `minimal-ats`,
`creative-color-block`, `executive-serif`, `tech-compact`, `academic-cv`,
`entry-level-fresh`.

Each entry accepts:

- `canvaId` – Canva Brand Template ID or design ID.
- `kind` – `brand_template` (default) or `design`.
- `useTemplateUrl` – optional Canva URL shown when a preset is not configured.

An array form is also accepted:

```json
[
  {
    "id": "classic-professional",
    "canvaId": "EAG...",
    "kind": "brand_template"
  }
]
```

The catalog is optional. Without it, the curated tab shows "Setup needed" while
the user's own Brand Templates and the design-link flow remain available.

## Field mapping

`src/lib/canva/field-mapping.ts` maps canonical Aptivio resume fields to whatever
field names a template uses. Matching is case-insensitive, ignores punctuation,
strips common wrappers such as `TEXT` or `FIELD`, and accepts aliases such as
`JOB_TITLE` → `HEADLINE`, `ABOUT_ME` → `SUMMARY`, or `WORK_EXPERIENCE` →
`EXPERIENCE`. Custom resume sections match template fields with the same title.

Rules:

- Missing template fields are reported, never invented.
- Text is never truncated. Long content only raises a layout warning.
- Non-text fields (images, charts) are left unchanged.
- Users can override any mapping in the UI before generating.
- At least one text field must map before an Autofill job is submitted.

## API routes

- `GET /api/canva/templates` – curated presets, user Brand Templates,
  capabilities, and connection state. Curated presets are returned even before
  Canva is connected.
- `POST /api/canva/templates/[templateId]/validate` – validate mapping for a
  Brand Template or design (`source: "brand_template" | "design"`).
- `POST /api/canva/templates/detect` – inspect a design URL/ID, optionally copy
  it, and return its Autofill dataset and mapping.
- `POST /api/canva/autofill` – generate from a preset, Brand Template, or
  design. Accepts field overrides.
- `GET /api/canva/autofill/[jobId]` – poll the Autofill job.
- `POST /api/canva/exports` – start a PDF export.
- `GET /api/canva/exports/[exportId]` – poll the export; add `?download=1` to
  download the PDF.
- `GET /api/canva/status` – connection and latest design status.
- OAuth routes: `/api/canva/connect`, `/api/canva/callback`,
  `/api/canva/disconnect`.

## Security

The existing security model is preserved:

- Firebase ID token verification on every route.
- OAuth 2.0 authorization code flow with PKCE.
- Single-use OAuth state hashed at rest and bound to the browser with an
  HttpOnly cookie.
- AES-256-GCM encrypted access and refresh tokens with optimistic token
  versioning and atomic refresh rotation.
- Supabase service-role access scoped by `firebase_uid`.
- Resume ownership checks before reading resume data or creating a design.

No database migration is required for the redesigned flow. The existing
`resume_canva_designs.brand_template_id` column stores the source ID for both
Brand Templates and designs.

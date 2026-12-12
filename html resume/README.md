# Northstar Resume Template Library

A standalone collection of 25 independently previewable A4 resume templates. The library uses HTML5, CSS3, and small vanilla JavaScript modules only.

## Run locally

Open `index.html` in a browser, or serve the folder with any static file server. Choose a template from the gallery or open a file in `templates/` directly. The templates render the same fictional resume from `assets/sample-resume.js`.

## Structure

- `index.html` — searchable and filterable gallery.
- `assets/sample-resume.js` — integration-ready shared resume data object.
- `assets/shared.js` — safe, empty-aware rendering for standard resume sections.
- `assets/shared.css` — shared print rules, responsive behavior, and template-specific visual systems.
- `templates/` — 25 distinct HTML entry points.
- `previews/` — validation notes and QA report.

## Print / PDF

Use the browser Print command and select A4 paper size. Background graphics should be enabled for the color-led templates. `@page` and `@media print` rules remove screen shadows and keep text selectable. Content may flow to additional pages when needed.

## Integration

Replace `window.RESUME_DATA` before `assets/shared.js` loads, or adapt `assets/sample-resume.js` to receive JSON from a host application. Missing optional values are filtered out so empty sections do not leave orphaned headings.

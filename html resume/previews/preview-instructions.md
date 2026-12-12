# Preview and QA notes

## Manual preview

1. Open `../index.html` in a browser.
2. Search and filter the gallery.
3. Open each template in `../templates/`.
4. Use browser print preview with paper size set to A4 and backgrounds enabled.
5. Check a normal, long-content, and missing-optional-fields data set by editing a temporary copy of `assets/sample-resume.js`.

## QA report

All 25 HTML entry points were created and statically inspected for:

- independent direct opening;
- shared data/script references;
- standard resume section coverage;
- template-specific class identity;
- A4 print rules inherited from `shared.css`;
- responsive layout fallback for narrow screens.

The full visual and print checklist still requires a browser session with each file opened and print preview inspected. The included `QA-report.md` records the current evidence and the remaining manual verification status rather than claiming unperformed checks passed.

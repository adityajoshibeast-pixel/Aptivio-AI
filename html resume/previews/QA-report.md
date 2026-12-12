# Resume Template QA Report

Date: 2026-12-12

## Automated / static checks

| Check | Result | Evidence |
|---|---|---|
| 25 template files exist | PASS | `templates/01` through `templates/25` |
| Shared sample data is referenced | PASS | Each HTML file loads `../assets/sample-resume.js` |
| Shared renderer is referenced | PASS | Each HTML file loads `../assets/shared.js` |
| A4 / print rules present | PASS | `assets/shared.css` contains `@page` and `@media print` |
| Gallery search and category filter | PASS | `index.html` uses client-side filtering |
| Missing values avoid empty headings | PASS | Shared renderer conditionally renders sections |
| No build tools or backend | PASS | Static HTML/CSS/JS only |

## Template inventory

| # | Template | Direct file | Static check | Browser / print check |
|---:|---|---|---|---|
| 01 | Classic Professional | `01-classic-professional.html` | PASS | Pending manual run |
| 02 | Modern Minimal | `02-modern-minimal.html` | PASS | Pending manual run |
| 03 | Clean Corporate | `03-clean-corporate.html` | PASS | Pending manual run |
| 04 | Academic Standard | `04-academic-standard.html` | PASS | Pending manual run |
| 05 | Structured Professional | `05-structured-professional.html` | PASS | Pending manual run |
| 06 | Elegant Monochrome | `06-elegant-monochrome.html` | PASS | Pending manual run |
| 07 | Corporate Blue | `07-corporate-blue.html` | PASS | Pending manual run |
| 08 | Executive Grid | `08-executive-grid.html` | PASS | Pending manual run |
| 09 | Modern Two Column | `09-modern-two-column.html` | PASS | Pending manual run |
| 10 | Professional Navy | `10-professional-navy.html` | PASS | Pending manual run |
| 11 | Contemporary Business | `11-contemporary-business.html` | PASS | Pending manual run |
| 12 | Refined Corporate | `12-refined-corporate.html` | PASS | Pending manual run |
| 13 | Executive Prestige | `13-executive-prestige.html` | PASS | Pending manual run |
| 14 | Editorial Elegance | `14-editorial-elegance.html` | PASS | Pending manual run |
| 15 | Premium Serif | `15-premium-serif.html` | PASS | Pending manual run |
| 16 | Leadership Profile | `16-leadership-profile.html` | PASS | Pending manual run |
| 17 | Creative Portfolio | `17-creative-portfolio.html` | PASS | Pending manual run |
| 18 | Modern Designer | `18-modern-designer.html` | PASS | Pending manual run |
| 19 | Visual Creative | `19-visual-creative.html` | PASS | Pending manual run |
| 20 | Contemporary Portfolio | `20-contemporary-portfolio.html` | PASS | Pending manual run |
| 21 | Student Starter | `21-student-starter.html` | PASS | Pending manual run |
| 22 | Graduate Professional | `22-graduate-professional.html` | PASS | Pending manual run |
| 23 | Internship Ready | `23-internship-ready.html` | PASS | Pending manual run |
| 24 | First Job | `24-first-job.html` | PASS | Pending manual run |
| 25 | Academic Achiever | `25-academic-achiever.html` | PASS | Pending manual run |

## Browser validation status

Browser smoke testing completed on all 25 direct URLs on 2026-12-12: each loaded the shared sample name and rendered resume content. The gallery visual layout and representative single-column, sidebar, and split layouts were also inspected; the gallery search returned the five creative templates as expected. The inventory column remains conservative because A4 print-preview/export controls were not exposed by the browser automation surface. Static print rules are present and checked directly in `assets/shared.css`.

(function () {
  const data = window.RESUME_DATA || {};
  const $ = (selector, root = document) => root.querySelector(selector);
  const esc = (value) => String(value ?? "").replace(/[&<>\"]/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'\"':"&quot;"}[c]));
  const list = (items, render) => (items || []).filter(Boolean).map(render).join("");
  const section = (title, body, cls = "") => body ? `<section class="resume-section ${cls}"><h2>${title}</h2>${body}</section>` : "";
  const contact = [data.personal?.email, data.personal?.phone, data.personal?.location, data.personal?.linkedin, data.personal?.portfolio].filter(Boolean);

  function render() {
    const p = data.personal || {};
    document.title = `${p.name || "Resume"} — ${p.title || "Professional Resume"}`;
    document.querySelectorAll("[data-bind]").forEach(el => {
      const path = el.dataset.bind.split("."); let value = data;
      path.forEach(k => value = value?.[k]);
      el.textContent = value || "";
      if (!value) el.hidden = true;
    });
    const by = (sel, html) => { const el = $(sel); if (el) el.innerHTML = html; };
    by("[data-contact]", list(contact, x => `<span>${esc(x)}</span>`));
    by("[data-experience]", list(data.experience, x => `<article class="entry"><div class="entry-head"><div><h3>${esc(x.role)}</h3><p class="org">${esc(x.company)}${x.location ? ` · ${esc(x.location)}` : ""}</p></div><time>${esc(x.dates)}</time></div><ul>${list(x.bullets, b => `<li>${esc(b)}</li>`)}</ul></article>`));
    by("[data-education]", list(data.education, x => `<article class="entry compact"><div class="entry-head"><div><h3>${esc(x.degree)}</h3><p class="org">${esc(x.school)}${x.location ? ` · ${esc(x.location)}` : ""}</p></div><time>${esc(x.dates)}</time></div></article>`));
    by("[data-skills]", list(data.skills, x => `<li>${esc(x)}</li>`));
    by("[data-projects]", list(data.projects, x => `<article class="entry compact"><h3>${esc(x.name)}</h3><p class="org">${esc(x.detail)}</p><p>${esc(x.description)}</p></article>`));
    by("[data-certifications]", list(data.certifications, x => `<li>${esc(x)}</li>`));
    by("[data-languages]", list(data.languages, x => `<li>${esc(x)}</li>`));
    by("[data-achievements]", list(data.achievements, x => `<li>${esc(x)}</li>`));
    document.querySelectorAll(".resume-section").forEach(el => { if (!el.innerText.trim() || el.querySelector("[hidden]")) el.remove(); });
  }
  document.addEventListener("DOMContentLoaded", render);
})();

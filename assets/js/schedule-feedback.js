/* Public staff feedback form for the rotation schedule. No sign-in needed.
   Sends only what the visitor types; this page contains no roster or schedule data. */
(function(){
  const API = (MORRC.CONFIG && MORRC.CONFIG.API_BASE) || "https://api.morrc.sarcomaaihub.com";
  const SITES = ["MGH", "JGH", "SMH", "MCH / Shriners (Peds)", "MUHC / Other"];
  const SERVICES = ["Trauma", "Arthroplasty", "Spine", "Sports", "Hand / Upper Extremity", "Oncology / Tumour", "Foot & Ankle", "Pediatrics", "General / Other"];
  const IMPRESSIONS = ["Looks good", "Minor tweaks suggested", "Major concern"];
  const PRIORITIES = ["Must-fix", "Nice-to-have", "General comment"];
  const PERIODS = Array.from({ length: 13 }, (_, i) => "P" + (i + 1)).concat(["General / Full year"]);
  const h = MORRC.h;

  const raw = new URLSearchParams(location.search).get("v") || "";
  const version = /^[A-Za-z0-9][A-Za-z0-9._-]{0,19}$/.test(raw) ? raw : "v11";
  document.querySelectorAll(".sf-ver").forEach(e => e.textContent = version);
  document.getElementById("sf-ver-label").textContent = "2027–28 Rotation Schedule (" + version + ")";
  document.title = "Rotation schedule feedback (" + version + ") · MORRC";

  const form = document.getElementById("sf-form"), done = document.getElementById("sf-done"), msg = document.getElementById("sf-msg");
  const input = (type, name, value, cls) => `<label class="${cls}"><input type="${type}" name="${name}" value="${h(value)}"><span>${h(value)}</span></label>`;
  document.getElementById("sf-site").innerHTML = SITES.map(s => input("radio", "site", s, "sf-pill")).join("");
  document.getElementById("sf-impression").innerHTML = IMPRESSIONS.map(s => input("radio", "impression", s, "sf-segbtn")).join("");
  document.getElementById("sf-priority").innerHTML = PRIORITIES.map(s => input("radio", "priority", s, "sf-segbtn")).join("");
  document.getElementById("sf-periods").innerHTML = PERIODS.map(s => input("checkbox", "periods", s, "sf-chip")).join("");
  const svc = document.getElementById("sf-service");
  svc.innerHTML = '<option value="">— Select (optional) —</option>' + SERVICES.map(s => `<option>${h(s)}</option>`).join("");

  // Clear the validation highlight and message once the visitor edits the form.
  const clearFlags = () => { form.querySelectorAll(".sf-invalid").forEach(e => e.classList.remove("sf-invalid")); if(msg.classList.contains("err")) setMsg(""); };
  form.addEventListener("input", clearFlags); form.addEventListener("change", clearFlags);
  const comments = document.getElementById("sf-comments"), count = document.getElementById("sf-count");
  comments.addEventListener("input", () => count.textContent = String(comments.value.length));

  const checked = name => [...form.querySelectorAll(`input[name="${name}"]:checked`)].map(i => i.value);
  function setMsg(text, cls){ msg.textContent = text || ""; msg.className = "form-msg" + (cls ? " " + cls : ""); }
  function flag(el, on){ if(el) el.classList.toggle("sf-invalid", !!on); }

  form.addEventListener("submit", async ev => {
    ev.preventDefault();
    form.querySelectorAll(".sf-invalid").forEach(e => e.classList.remove("sf-invalid"));
    const name = document.getElementById("sf-name"), email = document.getElementById("sf-email");
    const body = {
      schedule_version: version,
      staff_name: name.value.trim(),
      staff_email: email.value.trim(),
      site: checked("site")[0] || "",
      service: svc.value,
      impression: checked("impression")[0] || "",
      priority: checked("priority")[0] || "",
      periods: checked("periods"),
      comments: comments.value.trim(),
      website_url: document.getElementById("sf-website").value
    };
    const missing = [];
    if(!body.staff_name){ missing.push("your name"); flag(name, true); }
    if(body.staff_email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(body.staff_email)){ missing.push("a valid email address"); flag(email, true); }
    if(!body.site){ missing.push("your hospital site"); flag(document.getElementById("sf-site"), true); }
    if(!body.impression){ missing.push("your overall impression"); flag(document.getElementById("sf-impression"), true); }
    if(!body.priority){ missing.push("a priority"); flag(document.getElementById("sf-priority"), true); }
    if(!body.comments){ missing.push("your feedback"); flag(comments, true); }
    if(missing.length){ setMsg("Please provide " + missing.join(", ") + ".", "err"); const f = form.querySelector(".sf-invalid"); if(f){ (f.matches("input,textarea") ? f : f.querySelector("input")).focus(); } return; }

    const btn = document.getElementById("sf-submit"); btn.disabled = true; setMsg("Sending…");
    try {
      const r = await fetch(API + "/api/schedule-feedback", { method: "POST", headers: { "Content-Type": "application/json", "X-MORRC": "1" }, body: JSON.stringify(body) });
      const j = await r.json().catch(() => ({}));
      if(r.status === 201){ form.hidden = true; done.hidden = false; setMsg(""); done.focus(); window.scrollTo({ top: 0, behavior: "smooth" }); return; }
      if(r.status === 429) setMsg("Too many submissions from your connection in the past hour. Please try again later.", "err");
      else setMsg(j.message || "Sorry, your feedback couldn't be submitted. Please check the form and try again.", "err");
    } catch(e) {
      setMsg("Couldn't reach the MORRC server. Please check your connection and try again.", "err");
    } finally { btn.disabled = false; }
  });

  document.getElementById("sf-again").addEventListener("click", () => {
    form.reset(); count.textContent = "0"; setMsg(""); done.hidden = true; form.hidden = false;
    document.getElementById("sf-name").focus();
  });
})();

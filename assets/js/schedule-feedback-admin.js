/* Staff schedule feedback – admin review page (admins only).
   Data comes from /api/admin/schedule-feedback behind an admin session; the server enforces access. */
(function(){
  const h = MORRC.h;
  const root = document.getElementById("sfa-root");
  const api = (...a) => MORRC.auth.api(...a);
  const errMsg = e => e.status ? (e.message || e.code) : "Couldn't reach the MORRC server.";
  const STATUSES = [["new","New"],["reviewed","Reviewed"],["addressed","Addressed"]];
  const SITES = ["MGH", "JGH", "SMH", "MCH / Shriners (Peds)", "MUHC / Other"];
  const PUBLIC_URL = location.origin + location.pathname.replace(/schedule-feedback-admin\.html$/, "schedule-feedback.html");
  let data = null, ui = { version: "", site: "", status: "" }, flash = "";

  const fmt = s => { const d = new Date(s); return isNaN(d) ? h(s) : d.toLocaleString("en-CA", { year:"numeric", month:"short", day:"numeric", hour:"2-digit", minute:"2-digit" }); };
  const impClass = i => i === "Major concern" ? "bad" : i === "Minor tweaks suggested" ? "warn" : "ok";

  function kpi(label, n, cls){ return `<div class="sfa-kpi ${cls || ""}"><b>${n}</b><span>${h(label)}</span></div>`; }

  function filters(){
    const versions = [...new Set((data.versions || []).concat(ui.version ? [ui.version] : []))].sort();
    const opt = (v, cur, label) => `<option value="${h(v)}" ${v === cur ? "selected" : ""}>${h(label || v)}</option>`;
    return `<div class="sfa-filters">
      <label class="tr-ctl">Version<select id="sfa-f-version">${opt("", ui.version, "All versions")}${versions.map(v => opt(v, ui.version)).join("")}</select></label>
      <label class="tr-ctl">Site<select id="sfa-f-site">${opt("", ui.site, "All sites")}${SITES.map(v => opt(v, ui.site)).join("")}</select></label>
      <label class="tr-ctl">Status<select id="sfa-f-status">${opt("", ui.status, "All statuses")}${STATUSES.map(([v, l]) => opt(v, ui.status, l)).join("")}</select></label>
      <span class="small muted sfa-shown">${data.rows.length} response${data.rows.length === 1 ? "" : "s"} shown</span>
    </div>`;
  }

  function card(r){
    return `<article class="card sfa-item st-${h(r.status)}" data-id="${r.id}">
      <div class="sfa-top">
        <div><strong>${h(r.staffName)}</strong> <span class="small muted">· ${h(r.site)}${r.service ? " · " + h(r.service) : ""}</span>
          ${r.staffEmail ? `<div class="small"><a href="mailto:${h(r.staffEmail)}">${h(r.staffEmail)}</a></div>` : ""}</div>
        <div class="small muted sfa-when">${fmt(r.createdAt)} · ${h(r.scheduleVersion)} · #${r.id}</div>
      </div>
      <div class="sfa-tags">
        <span class="sfa-tag ${impClass(r.impression)}">${h(r.impression)}</span>
        <span class="sfa-tag ${r.priority === "Must-fix" ? "bad" : ""}">${h(r.priority)}</span>
        ${r.periods.length ? r.periods.map(p => `<span class="sfa-tag period">${h(p)}</span>`).join("") : '<span class="small muted">No specific period</span>'}
      </div>
      <p class="sfa-comments">${h(r.comments)}</p>
      <div class="sfa-actions">
        <label class="tr-ctl">Status<select class="sfa-status" data-id="${r.id}" aria-label="Status for response #${r.id}">${STATUSES.map(([v, l]) => `<option value="${v}" ${v === r.status ? "selected" : ""}>${l}</option>`).join("")}</select></label>
        <label class="tr-ctl sfa-note-l">Admin note<input type="text" class="sfa-note" data-id="${r.id}" maxlength="2000" value="${h(r.adminNote)}" placeholder="Internal note (optional)"></label>
        <button type="button" class="btn small secondary sfa-save" data-id="${r.id}">Save note</button>
        <button type="button" class="btn small secondary sfa-del" data-id="${r.id}">Delete</button>
      </div>
    </article>`;
  }

  function render(){
    const s = data.summary;
    const link = PUBLIC_URL + (ui.version ? "?v=" + encodeURIComponent(ui.version) : "?v=v11");
    root.innerHTML = `
      <div class="sfa-toolbar">
        <a class="small" href="rotations.html">← Rotation scheduler</a>
        <div class="btn-row">
          <button type="button" class="btn small secondary" id="sfa-copy">Copy public form link</button>
          <a class="btn small secondary" href="${h(link)}" target="_blank" rel="noopener">Open public form</a>
          <button type="button" class="btn small secondary" id="sfa-csv">Export CSV</button>
          <button type="button" class="btn small secondary" id="sfa-refresh">Refresh</button>
        </div>
      </div>
      <div class="form-msg" id="sfa-msg" role="status">${h(flash)}</div>
      <div class="sfa-kpis">${kpi("Total responses", s.total)}${kpi("Major concerns", s.majorConcerns, s.majorConcerns ? "bad" : "")}${kpi("Must-fix", s.mustFix, s.mustFix ? "warn" : "")}${kpi("Unreviewed", s.unreviewed, s.unreviewed ? "new" : "")}</div>
      <p class="small muted" style="margin:4px 0 10px">Summary counts cover ${ui.version ? "version " + h(ui.version) : "all versions"}.</p>
      ${filters()}
      <div class="sfa-list">${data.rows.length ? data.rows.map(card).join("") : '<div class="card"><p class="muted" style="margin:0">No feedback matches these filters.</p></div>'}</div>`;
    flash = "";
    wire();
  }

  function setMsg(t, cls){ const m = document.getElementById("sfa-msg"); if(m){ m.textContent = t || ""; m.className = "form-msg" + (cls ? " " + cls : ""); } }

  async function load(){
    const q = new URLSearchParams();
    if(ui.version) q.set("version", ui.version);
    if(ui.status) q.set("status", ui.status);
    if(ui.site) q.set("site", ui.site);
    try { data = await api("GET", "/api/admin/schedule-feedback" + (q.toString() ? "?" + q : "")); render(); }
    catch(e){ root.innerHTML = `<div class="callout"><strong>Couldn't load staff feedback</strong>${h(errMsg(e))}</div>`; }
  }

  async function copyText(t){
    try { await navigator.clipboard.writeText(t); return true; } catch(e){}
    const ta = document.createElement("textarea"); ta.value = t; document.body.append(ta); ta.select();
    let ok = false; try { ok = document.execCommand("copy"); } catch(e){} ta.remove(); return ok;
  }

  function wire(){
    for(const [id, key] of [["sfa-f-version","version"],["sfa-f-site","site"],["sfa-f-status","status"]])
      document.getElementById(id).onchange = e => { ui[key] = e.target.value; load(); };
    document.getElementById("sfa-refresh").onclick = () => load();
    document.getElementById("sfa-copy").onclick = async () => {
      const link = PUBLIC_URL + "?v=" + encodeURIComponent(ui.version || "v11");
      setMsg((await copyText(link)) ? "Public form link copied: " + link : "Copy failed. Link: " + link, "ok");
    };
    document.getElementById("sfa-csv").onclick = async () => {
      const q = new URLSearchParams(); if(ui.version) q.set("version", ui.version); if(ui.status) q.set("status", ui.status); if(ui.site) q.set("site", ui.site);
      try {
        const r = await fetch(MORRC.CONFIG.API_BASE + "/api/admin/schedule-feedback.csv" + (q.toString() ? "?" + q : ""), { credentials: "include" });
        if(!r.ok) throw new Error("HTTP " + r.status);
        const blob = await r.blob(); const url = URL.createObjectURL(blob);
        const a = document.createElement("a"); a.href = url; a.download = "morrc-schedule-feedback-" + new Date().toISOString().slice(0, 10) + ".csv";
        document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(url), 2000);
        setMsg("CSV exported" + (q.toString() ? " (current filters applied)" : "") + ".", "ok");
      } catch(e){ setMsg("CSV export failed: " + e.message, "err"); }
    };
    root.querySelectorAll(".sfa-status").forEach(sel => sel.onchange = async () => {
      try { await api("PATCH", "/api/admin/schedule-feedback/" + sel.dataset.id, { status: sel.value }); flash = "Status updated."; await load(); }
      catch(e){ setMsg("Couldn't update status: " + errMsg(e), "err"); }
    });
    root.querySelectorAll(".sfa-save").forEach(b => b.onclick = async () => {
      const note = root.querySelector(`.sfa-note[data-id="${b.dataset.id}"]`).value;
      try { await api("PATCH", "/api/admin/schedule-feedback/" + b.dataset.id, { admin_note: note }); flash = "Note saved."; await load(); }
      catch(e){ setMsg("Couldn't save note: " + errMsg(e), "err"); }
    });
    root.querySelectorAll(".sfa-del").forEach(b => b.onclick = async () => {
      if(!confirm("Delete this feedback response? This cannot be undone.")) return;
      try { await api("DELETE", "/api/admin/schedule-feedback/" + b.dataset.id); flash = "Response deleted."; await load(); }
      catch(e){ setMsg("Couldn't delete: " + errMsg(e), "err"); }
    });
  }

  async function init(){
    if(!MORRC.auth || !MORRC.auth.enabled){ root.innerHTML = `<div class="card"><p>Sign-in is not available.</p></div>`; return; }
    const u = await MORRC.auth.ready;
    if(!u || u.offlineHint){ root.innerHTML = `<div class="card"><p>Please <a href="signin.html?next=schedule-feedback-admin.html">sign in</a> with an admin account.</p></div>`; return; }
    if(u.needsConsent){ root.innerHTML = `<div class="card"><p>Please <a href="signin.html?next=schedule-feedback-admin.html">finish setting up your account</a> first.</p></div>`; return; }
    if(u.rotations !== "admin"){ root.innerHTML = `<div class="card"><p>This page is only for MORRC admins.</p></div>`; return; }
    root.innerHTML = `<p class="muted">Loading…</p>`;
    load();
  }
  init();
})();

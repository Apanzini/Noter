/* Browser demo layer for Notes 0.8.
   Replaces the desktop app's native hooks (encrypted vault, file dialogs, GNOME portals)
   with in-browser stand-ins. Nothing is saved: reloading the page starts over. */
(() => {
"use strict";
document.body.classList.add("demo");

/* ---------- lock screen wording ---------- */
const hint = document.querySelector("#lock .hint");
if (hint) hint.textContent = "Browser demo: type any password to unlock. Nothing you write is saved or sent anywhere.";

const asDataURL = blob => new Promise((res, rej) => { const r = new FileReader(); r.onload = () => res(r.result); r.onerror = rej; r.readAsDataURL(blob); });

/* ---------- exports (the same HTML the desktop app writes) ---------- */
const CSS = [...document.querySelectorAll("style")].map(s => s.textContent).join("\n");
async function inlineCovers(html) {
  for (const rel of [...new Set([...html.matchAll(/url\((covers\/[^)]+?\.jpg)\)/g)].map(m => m[1]))]) {
    try { const u = await asDataURL(await (await fetch(rel)).blob()); html = html.split("url(" + rel + ")").join("url(" + u + ")"); } catch (_) {}
  }
  return html;
}
async function htmlDoc(n) {
  const t = document.createElement("template");
  let mo; try { mo = mathOut; mathOut = "mathml"; } catch (_) {}
  try { t.innerHTML = `<div class="doc">${coverHTML(n)}<div class="page" id="prev">${md(n.body)}</div></div>`; }
  finally { try { mathOut = mo; } catch (_) {} }
  t.content.querySelectorAll(".banner-actions,.reframe-hint,.reframe-actions,.coverbar,.embdel,.emb-act,script").forEach(e => e.remove());
  t.content.querySelectorAll("*").forEach(e => { for (const a of [...e.attributes]) if (/^on/i.test(a.name)) e.removeAttribute(a.name); });
  t.content.querySelectorAll("img[loading]").forEach(e => e.removeAttribute("loading"));
  const page = `<!DOCTYPE html><html><head><meta charset="utf-8"><title>${esc(n.title)}</title><style>${CSS}</style>
<style>html,body{height:auto}body{display:block;padding:0;background:var(--view-bg)}.doc{overflow:visible}.embdel,.emb-act{display:none!important}
@media print{.banner{filter:none}}</style></head><body data-theme="light">${t.innerHTML}</body></html>`;
  return inlineCovers(page);
}
/* Downloads and printing are blocked where this demo is hosted, so exports open a
   dialog with the exact file the app would write, ready to copy. */
const xd = document.createElement("div"); xd.className = "scrim"; xd.id = "xdlg";
xd.innerHTML = `<div class="dialog"><div class="dbody"><h2 id="xtitle"></h2><p id="xnote"></p>
<textarea id="xtext" readonly spellcheck="false"></textarea></div>
<div class="dlgbtns"><button onclick="$('xdlg').classList.remove('show')">Close</button><button id="xdown">Download</button><button class="accent" id="xcopy">Copy</button></div></div>`;
xd.onclick = e => { if (e.target === xd) xd.classList.remove("show"); };
$("win").appendChild(xd);
const st = document.createElement("style");
st.textContent = `#xdlg .dialog{width:min(640px,calc(100% - 32px))}#xtext{width:100%;height:min(46vh,360px);resize:none;border:0;border-radius:8px;padding:10px 12px;
background:var(--entry-bg);color:inherit;font:13px/1.5 "Source Code Pro",ui-monospace,monospace;white-space:pre;overflow:auto;outline:none}`;
document.head.appendChild(st);
/* On a normal website (not inside a sandboxed viewer) downloads and printing work. */
const canSave = (() => { try { return window.self === window.top; } catch (_) { return false; } })();
let xName = "", xType = "text/plain";
function showExport(title, note, text, type) {
  xName = title; xType = type || "text/plain";
  $("xdown").style.display = canSave && !/\.(pdf|zip)$/.test(title) ? "" : "none";
  $("xtitle").textContent = title; $("xnote").textContent = note; $("xtext").value = text;
  xd.classList.add("show"); setTimeout(() => $("xtext").scrollTop = 0, 0);
}
$("xdown").onclick = () => {
  const a = document.createElement("a"); a.href = URL.createObjectURL(new Blob([$("xtext").value], { type: xType })); a.download = xName;
  document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 4000); toast(`Downloaded “${xName}”`);
};
function printHTML(html) {
  const f = document.createElement("iframe"); f.style.cssText = "position:fixed;width:0;height:0;border:0;right:0;bottom:0";
  document.body.appendChild(f); f.srcdoc = html;
  f.onload = () => { try { f.contentWindow.focus(); f.contentWindow.print(); } catch (_) {} setTimeout(() => f.remove(), 60000); };
}
$("xcopy").onclick = async () => {
  const t = $("xtext");
  try { await navigator.clipboard.writeText(t.value); toast("Copied"); }
  catch (_) { t.focus(); t.select(); try { document.execCommand("copy"); toast("Copied"); } catch (__) { toast("Press Ctrl+C to copy the selected text"); } }
};
async function exportNote(n, kind) {
  const base = fileName(n.title);
  try {
    if (kind === "md") showExport(`${base}.md`, "The Markdown file the app saves.", n.body, "text/markdown");
    else if (kind === "html") showExport(`${base}.html`, "The web page the app saves, with styles and cover picture built in.", await htmlDoc(n), "text/html");
    else if (canSave) { printHTML(await htmlDoc(n)); toast("Choose “Save as PDF” in the print dialog"); }
    else showExport(`${base}.pdf`, "In the app, this opens the Print dialog to save a PDF. Printing is not available in this demo, so here is the web page the PDF is made from.", await htmlDoc(n));
  } catch (x) { toast("Export failed: " + x.message); }
}
window.rowExport = function (kind) { closeMenus(); clearCtxMark(); const n = notes.find(n => n.id === rowT.id); if (n) exportNote(n, kind); };
window.noteExport = kind => { closeMenus(); const n = cur(); if (n) exportNote(n, kind); };
window.nativeExportFolder = function (f) {
  closeMenus();
  const list = notes.filter(n => inFolder(n, f)), cut = parentOf(f) ? parentOf(f).length + 1 : 0;
  const text = list.map(n => `===== ${(n.folder.slice(cut) + "/").replace(/^\/+/, "")}${fileName(n.title)}.md =====\n${n.body}`).join("\n\n");
  showExport(`${fileName(f.split("/").pop())}.zip`, `In the app, this saves a zip with ${list.length} Markdown file${list.length === 1 ? "" : "s"} and their attachments. Here are the notes it would contain.`, text);
};

/* ---------- attachments ---------- */
window.nativeOpenAtt = name => toast(`In the app, “${name}” opens with your default app, decrypted to a private temp folder`);

/* ---------- move to folder from the note menu ---------- */
window.nativeNoteMove = e => {
  const r = $("notemenu").getBoundingClientRect(); closeMenus(); if (!cur()) return;
  rowT = { k: "n", id: state.sel }; e && e.stopPropagation(); rowMenuMain(r.left, r.top); rowMoveMenu();
};

/* ---------- change password (demo) ---------- */
const pwd = document.createElement("div"); pwd.className = "scrim"; pwd.id = "pwdlg";
pwd.innerHTML = `<div class="dialog"><div class="dbody"><h2>Change Password</h2><p>In the app, this re-locks the vault key with the new password in one atomic step. In this demo nothing is stored.</p>
<input class="dlgentry" id="pwold" type="password" placeholder="Current password"><input class="dlgentry" id="pwnew" type="password" placeholder="New password">
<input class="dlgentry" id="pwnew2" type="password" placeholder="Confirm new password"><div class="errmsg" id="pwerr"></div></div>
<div class="dlgbtns"><button onclick="$('pwdlg').classList.remove('show')">Cancel</button><button class="accent" id="pwgo">Change Password</button></div></div>`;
pwd.onclick = e => { if (e.target === pwd) pwd.classList.remove("show"); };
$("win").appendChild(pwd);
window.openChangePw = () => { closePrefs(); ["pwold", "pwnew", "pwnew2"].forEach(i => $(i).value = ""); $("pwerr").textContent = ""; pwd.classList.add("show"); setTimeout(() => $("pwold").focus(), 50); };
$("pwgo").onclick = () => {
  const o = $("pwold").value, n = $("pwnew").value, n2 = $("pwnew2").value, er = $("pwerr");
  if (!o) return er.textContent = "Enter the current password.";
  if (n.length < 8) return er.textContent = "Use at least 8 characters.";
  if (n !== n2) return er.textContent = "The new passwords don't match.";
  pwd.classList.remove("show"); toast("Password changed (demo)");
};

/* ---------- keyboard shortcuts window ---------- */
const ks = document.createElement("div"); ks.className = "scrim"; ks.id = "keysdlg";
const K = [["Ctrl+N", "New note"], ["Ctrl+Shift+N", "New folder"], ["Ctrl+E", "Switch between editing and reading"], ["Ctrl+F", "Search notes"],
  ["Ctrl+B / I / U", "Bold, italic, underline"], ["/", "Insert menu on an empty line"], ["F9", "Show or hide the sidebar"],
  ["Ctrl+,", "Preferences"], ["Ctrl+L", "Lock the vault"]];
ks.innerHTML = `<div class="dialog"><div class="dbody"><h2>Keyboard Shortcuts</h2><div class="prefgroup">${K.map(([k, t]) => `<div class="prefrow"><div>${t}</div><kbd>${k}</kbd></div>`).join("")}</div></div>
<div class="dlgbtns"><button class="accent" onclick="$('keysdlg').classList.remove('show')">Done</button></div></div>`;
ks.onclick = e => { if (e.target === ks) ks.classList.remove("show"); };
$("win").appendChild(ks);
window.openShortcuts = () => { closeMenus(); ks.classList.add("show"); };
addEventListener("keydown", e => {
  if (e.key === "Escape") { pwd.classList.remove("show"); ks.classList.remove("show"); }
  if (e.ctrlKey && (e.key === "?" || (e.shiftKey && e.key === "/"))) { e.preventDefault(); openShortcuts(); }
});


/* ---------- small screens: sidebar overlays the note and folds away after picking one ---------- */
const sm = matchMedia("(max-width: 720px)");
const ss = document.createElement("style");
ss.textContent = `@media (max-width:720px){body{padding:0}.caption{display:none}
.window{width:100vw;height:100vh;height:100dvh;min-height:0;border-radius:0}
#sidebar{position:absolute;z-index:30;top:0;bottom:0;left:0;width:min(300px,86vw);box-shadow:0 0 0 1px var(--border),0 12px 40px rgba(0,0,0,.25)}
#sidebar.collapsed{width:0;box-shadow:none}}`;
document.head.appendChild(ss);
if (sm.matches) $("sidebar").classList.add("collapsed");
$("nav").addEventListener("click", e => {
  if (sm.matches && e.target.closest("[data-nid]")) setTimeout(() => $("sidebar").classList.add("collapsed"), 120);
});

/* window controls do nothing useful in a browser */
document.querySelectorAll(".btn.close").forEach(b => { b.onclick = () => toast("This is a demo window, so it can't close"); });
})();

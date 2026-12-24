import { sb } from "./supabase.js";
const $ = id => document.getElementById(id);
const { data: { session } } = await sb.auth.getSession();
if (!session) { location.replace("login.html"); throw new Error("sem sessão"); }
const me = (await sb.rpc("app_me")).data;
if (!me) { location.replace("login.html"); throw new Error("sem login"); }
const U = { id: me.id };

// ---------- estado ----------
let S = { tx: [], cats: [], lim: {}, cards: [], cp: [], paid: {}, set: {} }, CM = new Map();
let cur = new Date(), filt = "all", ftype = "out", edit = null, ecp = null, ecard = null, hist = ["home"];
const PAL = ["#3d7bf0", "#e0558f", "#16866a", "#8a5cf0", "#f0883d", "#3aa6c9"];
const pad = n => String(n).padStart(2, "0");
const iso = d => d.getFullYear() + "-" + pad(d.getMonth() + 1) + "-" + pad(d.getDate());
const today = () => iso(new Date());
const brl = n => S.set.hide ? "R$ ••••" : n.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
const num = s => parseFloat(String(s).replace(/\./g, "").replace(",", "."));
const clean = s => s.replace(/[<>&"]/g, "").trim();
const open = id => $(id).classList.add("on"), close = id => $(id).classList.remove("on");
const C = id => CM.get(id) || ["?", "📦", "#7a889e"];
const ids = k => S.cats.filter(c => c.kind === k).map(c => c.id);
const opts = l => l.map(k => `<option value="${k}">${C(k)[1]} ${C(k)[0]}</option>`).join("");
const sum = (T, ty) => T.filter(t => t.type === ty).reduce((a, t) => a + t.val, 0);
async function db(p) { const r = await p; if (r.error) { alert("Erro: " + r.error.message); throw r.error; } return r.data; }

// ---------- conversões banco <-> tela ----------
const toTx = x => ({ id: x.id, type: x.kind === "income" ? "in" : "out", cat: x.category_id, desc: x.description, val: +x.amount, date: x.occurred_on });
const toCard = x => ({ id: x.id, name: x.name, icon: x.icon, close: x.closing_day, due: x.due_day });
const toCp = x => ({ id: x.id, card: x.card_id, desc: x.description, total: +x.total_amount, n: x.installments, date: x.purchased_on, cat: x.category_id });
function setCats(rows) { S.cats = rows; CM = new Map(rows.map(c => [c.id, [c.name, c.icon, c.color]])); }

async function loadAll() {
  const q = t => sb.from(t).select("*");
  const [c, t, b, k, p, i, s] = await Promise.all([
    q("categories").order("name"), q("transactions"), q("budgets"), q("credit_cards").order("name"),
    q("card_purchases"), q("invoice_payments"), q("user_settings").maybeSingle()]);
  const bad = [c, t, b, k, p, i, s].find(r => r.error); if (bad) throw bad.error;
  setCats(c.data); S.tx = t.data.map(toTx); S.cards = k.data.map(toCard); S.cp = p.data.map(toCp);
  S.lim = {}; b.data.forEach(x => S.lim[x.category_id] = +x.monthly_limit);
  S.paid = {}; i.data.forEach(x => S.paid[x.card_id + "|" + x.reference_month.slice(0, 7)] = x.id);
  S.set = { theme: s.data?.theme || null, hide: !!s.data?.hide_values };
}
const saveSet = () => db(sb.from("user_settings").upsert({ user_id: U.id, theme: S.set.theme, hide_values: !!S.set.hide, updated_at: new Date().toISOString() }));

// ---------- ícones ----------
const IC = b => `<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${b}</svg>`;
const EYE = IC('<path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/>');
const EYEOFF = IC('<path d="M3 3l18 18"/><path d="M10.6 6.1A10.5 10.5 0 0 1 12 5c6.5 0 10 7 10 7a17 17 0 0 1-3.2 4.2M6.6 6.7A17 17 0 0 0 2 12s3.5 7 10 7c1.7 0 3.2-.4 4.5-1"/><path d="M9.9 9.9a3 3 0 0 0 4.2 4.2"/>');
const SUN = IC('<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/>');
const MOON = IC('<path d="M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8z"/>');
const EM = ["💰", "💵", "💳", "🏦", "📈", "🧾", "🎁", "🤝", "💼", "🧑‍💻", "🛠️", "🎨", "📚", "🏠", "🚗", "🛒", "🛍️", "🍽️", "☕", "🎓", "🎵", "🎮", "📱", "💻", "✈️", "🌱", "🐶", "🏋️", "🎉", "🔁", "🪙", "⭐"];
const BANK = ["🏦", "💳", "🟣", "🟠", "🔵", "🟢", "🔴", "⚫", "🟡", "🪙"];

// ---------- cartões: regras de fatura ----------
function addM(s, k) { const a = s.split("-").map(Number), d = new Date(a[0], a[1] - 1 + k, 1); return d.getFullYear() + "-" + pad(d.getMonth() + 1); }
function first(p) { const c = S.cards.find(c => c.id === p.card) || { close: 31, due: 31 }; let k = +p.date.slice(8) <= c.close ? 0 : 1; if (c.due < c.close) k++; return addM(p.date.slice(0, 7), k); }
function inst(p, i) { const b = Math.round(p.total / p.n * 100) / 100; return i < p.n - 1 ? b : Math.round((p.total - b * (p.n - 1)) * 100) / 100; }
function invItems(c, m) { const r = []; S.cp.filter(p => p.card === c.id).forEach(p => { const f = first(p); for (let i = 0; i < p.n; i++) if (addM(f, i) === m) r.push({ p, i, v: inst(p, i) }); }); return r; }

// ---------- renderização ----------
const txRow = t => { const c = C(t.cat); return `<button class="tx" data-id="${t.id}"><div class="ic">${c[1]}</div><div class="t"><b>${t.desc}</b><span>${c[0]} · ${t.date.slice(8)}/${t.date.slice(5, 7)}</span></div><div class="amt ${t.type}">${t.type === "in" ? "+" : "−"}${brl(t.val)}</div></button>`; };

function render() {
  $("mlabel").textContent = cur.toLocaleDateString("pt-BR", { month: "long", year: "numeric" });
  $("eye").innerHTML = S.set.hide ? EYEOFF : EYE; $("eye").setAttribute("aria-label", S.set.hide ? "Mostrar valores" : "Ocultar valores");
  const M = iso(cur).slice(0, 7), T = S.tx.filter(t => t.date.slice(0, 7) === M).sort((a, b) => b.date.localeCompare(a.date));
  const rec = sum(T, "in"), gas = sum(T, "out");
  $("saldo").textContent = brl(rec - gas); $("rec").textContent = brl(rec); $("gas").textContent = brl(gas);
  const by = {}; T.filter(t => t.type === "out").forEach(t => by[t.cat] = (by[t.cat] || 0) + t.val);
  const ent = Object.entries(by).sort((a, b) => b[1] - a[1]); let off = 0, svg = '<circle cx="21" cy="21" r="15.9" fill="none" stroke="var(--soft)" stroke-width="6"/>';
  ent.forEach(([k, v]) => { const p = v / gas * 100; svg += `<circle cx="21" cy="21" r="15.9" fill="none" stroke="${C(k)[2]}" stroke-width="6" stroke-dasharray="${p} ${100 - p}" stroke-dashoffset="${-off + 25}"/>`; off += p; });
  $("dn").innerHTML = svg;
  $("leg").innerHTML = ent.length ? ent.slice(0, 5).map(([k, v]) => `<div><i style="background:${C(k)[2]}"></i>${C(k)[0]}<b>${Math.round(v / gas * 100)}%</b></div>`).join("") : '<div class="empty">Sem gastos neste mês</div>';
  $("last").innerHTML = T.length ? T.slice(0, 4).map(txRow).join("") : '<div class="empty">Nada por aqui. Toque em + para lançar.</div>';
  $("chips").innerHTML = [["all", "Todos"], ["in", "Receitas"], ...ids("expense").map(k => [k, C(k)[0]])].map(([k, l]) => `<button class="chip ${filt === k ? "on" : ""}" data-f="${k}">${l}</button>`).join("");
  const L = T.filter(t => filt === "all" || (filt === "in" ? t.type === "in" : t.cat === filt)); let h = "", last = "";
  L.forEach(t => { if (t.date !== last) { last = t.date; h += `<div class="day">${new Date(t.date + "T12:00").toLocaleDateString("pt-BR", { weekday: "long", day: "numeric", month: "short" })}</div>`; } h += txRow(t); });
  $("list").innerHTML = h ? `<div class="card" style="margin-top:8px">${h}</div>` : '<div class="empty">Nenhum lançamento neste filtro.</div>';
  $("buds").innerHTML = ids("expense").map(k => {
    const l = S.lim[k] || 0, v = by[k] || 0, p = l ? Math.min(v / l * 100, 100) : 0, over = l && v > l, col = over ? "var(--out)" : p > 80 ? "#e0a31a" : C(k)[2];
    return `<div class="bud"><div class="h"><span>${C(k)[1]} ${C(k)[0]}</span><b>${brl(v)}</b></div><div class="bar"><i style="width:${p}%;background:${col}"></i></div><div class="f"><span>${over ? "Passou " + brl(v - l) : l ? "Restam " + brl(l - v) : "Sem limite"}</span><span>limite <input class="lim" data-k="${k}" inputmode="decimal" value="${l || ""}" aria-label="Limite ${C(k)[0]}"></span></div></div>`;
  }).join("");
  renderCards(M);
}

function renderCards(M) {
  const td = today(); let tot = 0, unp = 0, h = "";
  S.cards.forEach(c => {
    const it = invItems(c, M), s = it.reduce((a, x) => a + x.v, 0), key = c.id + "|" + M, paid = !!S.paid[key]; tot += s; if (!paid) unp += s;
    const dd = M + "-" + pad(c.due), st = !s ? "Sem fatura" : paid ? "Paga" : dd < td ? "Vencida" : "Vence dia " + c.due;
    h += `<div class="card"><div class="hh"><button class="cardh" data-card="${c.id}"><span class="ic">${c.icon}</span><span><b>${c.name}</b><br><small class="mut">Fecha dia ${c.close} · ${st}</small></span></button><b class="inv">${brl(s)}</b></div>` +
      (it.length ? it.map(x => `<div class="li"><span>${x.p.desc}${x.p.n > 1 ? ` <small class="mut">${x.i + 1}/${x.p.n}</small>` : ""}</span><span>${brl(x.v)}</span></div>`).join("") + `<button class="btn alt pay" data-pay="${key}">${paid ? "Desfazer pagamento" : "Marcar como paga"}</button>` : '<div class="empty">Nenhuma compra nesta fatura.</div>') + "</div>";
  });
  $("ctot").textContent = brl(tot); $("csub").textContent = S.cards.length ? "A pagar: " + brl(unp) : "";
  $("cinv").innerHTML = S.cards.length ? h : '<div class="card empty">Cadastre seu primeiro cartão para ver as faturas.</div>';
  const L = S.cp.filter(p => p.n > 1).map(p => { const f = first(p); let d = 0, r = 0; for (let i = 0; i < p.n; i++) { if (addM(f, i) <= M) d++; else r += inst(p, i); } return { p, f, d, r }; }).filter(x => addM(x.f, x.p.n - 1) >= M);
  $("cpl").innerHTML = L.length ? L.map(({ p, f, d, r }) => {
    const c = S.cards.find(c => c.id === p.card) || { icon: "💳", name: "?" }, st = f > M ? "começa em " + f.slice(5) + "/" + f.slice(0, 4) : d + "/" + p.n + " parcelas";
    return `<button class="tx" data-cp="${p.id}"><div class="ic">${C(p.cat)[1]}</div><div class="t"><b>${p.desc}</b><span>${c.icon} ${c.name} · ${p.n}x de ${brl(inst(p, 0))} · ${st} · restam ${brl(r)}</span><div class="bar" style="margin-top:6px"><i style="width:${d / p.n * 100}%;background:var(--acc)"></i></div></div><div class="amt">${brl(p.total)}</div></button>`;
  }).join("") : '<div class="empty">Nenhuma compra parcelada em andamento neste mês.</div>';
}

// ---------- lançamentos ----------
function setType(t) {
  ftype = t; $("nc").style.display = "none";
  document.querySelectorAll(".seg button").forEach(b => b.classList.toggle("on", b.dataset.t === t));
  $("f-c").innerHTML = opts(ids(t === "out" ? "expense" : "income"));
}
function openSheet(t) {
  edit = t || null; setType(t ? t.type : "out");
  $("f-v").value = t ? String(t.val).replace(".", ",") : ""; $("f-d").value = t ? t.desc : ""; $("f-dt").value = t ? t.date : today();
  if (t) $("f-c").value = t.cat; $("f-del").style.display = t ? "" : "none"; open("sh"); setTimeout(() => $("f-v").focus(), 50);
}
$("f-ok").onclick = async () => {
  const v = num($("f-v").value); if (!(v > 0)) { $("f-v").focus(); return; }
  const cat = $("f-c").value; if (!cat) return;
  const row = { kind: ftype === "in" ? "income" : "expense", category_id: cat, description: clean($("f-d").value) || C(cat)[0], amount: v, occurred_on: $("f-dt").value || today() };
  const r = await db(edit ? sb.from("transactions").update(row).eq("id", edit.id).select().single() : sb.from("transactions").insert(row).select().single());
  if (edit) Object.assign(edit, toTx(r)); else S.tx.push(toTx(r));
  close("sh"); render();
};
$("f-del").onclick = async () => { await db(sb.from("transactions").delete().eq("id", edit.id)); S.tx = S.tx.filter(t => t !== edit); close("sh"); render(); };
document.querySelector(".seg").onclick = e => { if (e.target.dataset.t) setType(e.target.dataset.t); };
$("nc-open").onclick = () => { $("nc").style.display = "block"; $("nc-n").focus(); };
$("nc-em").innerHTML = EM.map(e => `<button type="button" data-e="${e}">${e}</button>`).join("");
$("nc-em").onclick = e => { if (e.target.dataset.e) $("nc-i").value = e.target.dataset.e; };
$("nc-ok").onclick = async () => {
  const n = clean($("nc-n").value); if (!n) { $("nc-n").focus(); return; }
  const r = await db(sb.from("categories").insert({ kind: ftype === "in" ? "income" : "expense", name: n, icon: clean($("nc-i").value) || "✨", color: PAL[S.cats.length % PAL.length] }).select().single());
  setCats([...S.cats, r]); const t = ftype; setType(t); $("f-c").value = r.id; $("nc-n").value = ""; $("nc-i").value = "";
};

// ---------- limites ----------
document.body.addEventListener("change", async e => {
  if (!e.target.classList.contains("lim")) return;
  const k = e.target.dataset.k, v = num(e.target.value) || 0;
  if (v > 0) await db(sb.from("budgets").upsert({ user_id: U.id, category_id: k, monthly_limit: v }, { onConflict: "user_id,category_id" }));
  else await db(sb.from("budgets").delete().eq("category_id", k));
  S.lim[k] = v; render();
});

// ---------- cartões e compras ----------
function prev() { const v = num($("p-v").value), n = Math.max(1, parseInt($("p-n").value) || 1); $("p-prev").textContent = v > 0 ? n + "x de " + brl(Math.round(v / n * 100) / 100) : ""; }
function openCp(p) {
  if (!S.cards.length) { openCard(); return; } ecp = p || null;
  $("p-card").innerHTML = S.cards.map(c => `<option value="${c.id}">${c.icon} ${c.name}</option>`).join(""); $("p-c").innerHTML = opts(ids("expense"));
  $("p-v").value = p ? String(p.total).replace(".", ",") : ""; $("p-d").value = p ? p.desc : ""; $("p-n").value = p ? p.n : 1;
  $("p-card").value = p ? p.card : S.cards[0].id; $("p-c").value = p ? p.cat : (S.cats.find(c => c.kind === "expense" && c.name === "Outros") || {}).id || ids("expense")[0];
  $("p-dt").value = p ? p.date : today(); $("p-del").style.display = p ? "" : "none"; prev(); open("sh2");
}
function openCard(c) {
  ecard = c || null; $("k-n").value = c ? c.name : ""; $("k-i").value = c ? c.icon : "💳"; $("k-c").value = c ? c.close : ""; $("k-v").value = c ? c.due : "";
  $("k-del").style.display = c && !S.cp.some(p => p.card === c.id) ? "" : "none"; open("sh3");
}
$("p-v").oninput = prev; $("p-n").oninput = prev;
$("p-ok").onclick = async () => {
  const v = num($("p-v").value), n = Math.max(1, Math.min(48, parseInt($("p-n").value) || 1)); if (!(v > 0)) { $("p-v").focus(); return; }
  const row = { card_id: $("p-card").value, category_id: $("p-c").value, description: clean($("p-d").value) || "Compra", total_amount: v, installments: n, purchased_on: $("p-dt").value || today() };
  const r = await db(ecp ? sb.from("card_purchases").update(row).eq("id", ecp.id).select().single() : sb.from("card_purchases").insert(row).select().single());
  if (ecp) Object.assign(ecp, toCp(r)); else S.cp.push(toCp(r)); close("sh2"); render();
};
$("p-del").onclick = async () => { await db(sb.from("card_purchases").delete().eq("id", ecp.id)); S.cp = S.cp.filter(p => p !== ecp); close("sh2"); render(); };
$("k-em").innerHTML = BANK.map(e => `<button type="button" data-e="${e}">${e}</button>`).join("");
$("k-em").onclick = e => { if (e.target.dataset.e) $("k-i").value = e.target.dataset.e; };
$("k-ok").onclick = async () => {
  const n = clean($("k-n").value), cl = parseInt($("k-c").value), du = parseInt($("k-v").value);
  if (!n) { $("k-n").focus(); return; } if (!(cl >= 1 && cl <= 31)) { $("k-c").focus(); return; } if (!(du >= 1 && du <= 31)) { $("k-v").focus(); return; }
  const row = { name: n, icon: clean($("k-i").value) || "💳", closing_day: cl, due_day: du };
  const r = await db(ecard ? sb.from("credit_cards").update(row).eq("id", ecard.id).select().single() : sb.from("credit_cards").insert(row).select().single());
  if (ecard) Object.assign(ecard, toCard(r)); else S.cards.push(toCard(r)); close("sh3"); render();
};
$("k-del").onclick = async () => { await db(sb.from("credit_cards").delete().eq("id", ecard.id)); S.cards = S.cards.filter(c => c !== ecard); close("sh3"); render(); };
async function togglePay(key) {
  const [card, m] = key.split("|");
  if (S.paid[key]) { await db(sb.from("invoice_payments").delete().eq("id", S.paid[key])); delete S.paid[key]; }
  else { const r = await db(sb.from("invoice_payments").insert({ card_id: card, reference_month: m + "-01" }).select().single()); S.paid[key] = r.id; }
  render();
}

// ---------- navegação, tema, valores ocultos, sessão ----------
function go(v, push) {
  if (push && v !== hist[hist.length - 1]) hist.push(v);
  document.querySelectorAll(".tab").forEach(x => x.classList.toggle("on", x.dataset.v === v));
  document.querySelectorAll(".view").forEach(x => x.classList.toggle("on", x.id === "v-" + v));
  document.querySelector("main").scrollTop = 0; $("back").style.display = hist.length > 1 ? "" : "none";
  document.querySelector("header").classList.toggle("sub", hist.length > 1);
}
function applyTheme() {
  const t = S.set.theme, r = document.documentElement; if (t) r.dataset.theme = t; else delete r.dataset.theme;
  const dark = t ? t === "dark" : matchMedia("(prefers-color-scheme: dark)").matches;
  $("theme").innerHTML = dark ? SUN : MOON; $("theme").setAttribute("aria-label", dark ? "Usar tema claro" : "Usar tema escuro");
}
$("theme").onclick = () => { const r = document.documentElement.dataset.theme, dark = r ? r === "dark" : matchMedia("(prefers-color-scheme: dark)").matches; S.set.theme = dark ? "light" : "dark"; applyTheme(); saveSet(); };
$("eye").onclick = () => { S.set.hide = !S.set.hide; render(); saveSet(); };
$("back").onclick = () => { if (hist.length > 1) { hist.pop(); go(hist[hist.length - 1], false); } };
$("prev").onclick = () => { cur = new Date(cur.getFullYear(), cur.getMonth() - 1, 1); render(); };
$("next").onclick = () => { cur = new Date(cur.getFullYear(), cur.getMonth() + 1, 1); render(); };
$("add").onclick = () => openSheet();
$("add-cp").onclick = () => openCp(); $("add-card").onclick = () => openCard();
$("sh-back").onclick = () => close("sh"); $("s2-back").onclick = () => close("sh2"); $("s3-back").onclick = () => close("sh3");
["sh", "sh2", "sh3"].forEach(id => $(id).onclick = e => { if (e.target === $(id)) close(id); });
$("logout").onclick = async () => { await sb.rpc("app_logout"); await sb.auth.signOut(); location.replace("login.html"); };
document.body.addEventListener("click", async e => {
  const g = s => e.target.closest(s); let x;
  if (x = g(".tx")) { if (x.dataset.id) openSheet(S.tx.find(t => t.id === x.dataset.id)); else if (x.dataset.cp) openCp(S.cp.find(p => p.id === x.dataset.cp)); return; }
  if (x = g(".chip")) { filt = x.dataset.f; render(); return; }
  if (x = g(".tab")) { go(x.dataset.v, true); return; }
  if (x = g("[data-card]")) { openCard(S.cards.find(c => c.id === x.dataset.card)); return; }
  if (x = g("[data-pay]")) await togglePay(x.dataset.pay);
});

// ---------- início ----------
try { await loadAll(); }
catch (e) { document.body.innerHTML = '<p style="padding:24px">Não foi possível carregar seus dados. Confira se o <b>schema.sql</b> foi executado no Supabase e se o <b>js/config.js</b> está preenchido.</p>'; throw e; }
$("who").textContent = "Usuário: " + me.username; applyTheme(); render();

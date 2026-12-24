import { sb } from "./supabase.js";
import { SUPABASE_URL, SUPABASE_KEY } from "./config.js";
const $ = id => document.getElementById(id);
let up = false;
const VALID = /^[a-z0-9._-]{3,20}$/;
const tr = m =>
  /anonymous/i.test(m) ? "Ative \"Allow anonymous sign-ins\" em Authentication > Sign In / Providers, no Supabase." :
  /failed to fetch|network|load failed/i.test(m) ? "Não consegui falar com o Supabase. Confira a URL e a chave em js/config.js e se o deploy já foi atualizado." :
  /could not find the function|schema cache/i.test(m) ? "O banco ainda não foi configurado. Rode o schema.sql no SQL Editor do Supabase." :
  m;

// Entra no Supabase como "anônimo"; quem liga a sessão ao seu usuário é a função app_login/app_signup.
async function session() {
  let { data: { session: s } } = await sb.auth.getSession();
  if (!s) { const { data, error } = await sb.auth.signInAnonymously(); if (error) throw error; s = data.session; }
  return s;
}
try { const { data: { session: s } } = await sb.auth.getSession(); if (s && (await sb.rpc("app_me")).data) location.replace("index.html"); } catch (_) {}

function mode(u) {
  up = u;
  $("t-in").classList.toggle("on", !u); $("t-up").classList.toggle("on", u);
  $("go").textContent = u ? "Criar conta" : "Entrar";
  $("pw").autocomplete = u ? "new-password" : "current-password";
  $("w2").style.display = u ? "" : "none"; $("pw2").required = u;
  $("hint").style.display = u ? "" : "none";
  $("msg").textContent = "";
}
$("t-in").onclick = () => mode(false);
$("t-up").onclick = () => mode(true);

$("f").onsubmit = async e => {
  e.preventDefault();
  if (/SEU-PROJETO|COLE_AQUI/.test(SUPABASE_URL + SUPABASE_KEY)) { $("msg").textContent = "Falta preencher js/config.js com a URL e a chave do Supabase."; return; }
  const user = $("us").value.trim().toLowerCase(), password = $("pw").value;
  if (!VALID.test(user)) { $("msg").textContent = "Usuário: de 3 a 20 caracteres, só letras, números, ponto, hífen ou sublinhado."; return; }
  if (up && password !== $("pw2").value) { $("msg").textContent = "As senhas não são iguais."; return; }
  $("go").disabled = true; $("msg").textContent = "";
  try {
    await session();
    const { data, error } = await sb.rpc(up ? "app_signup" : "app_login", { p_username: user, p_password: password });
    if (error) { $("msg").textContent = tr(error.message); return; }
    if (data === "ok") { location.replace("index.html"); return; }
    $("msg").textContent = {
      exists: "Este usuário já existe.",
      closed: "Novos cadastros estão desativados.",
      locked: "Muitas tentativas erradas. Tente de novo em 10 minutos.",
      invalid: up ? "Dados inválidos. A senha precisa de pelo menos 6 caracteres." : "Usuário ou senha incorretos."
    }[data] || "Não foi possível entrar.";
  } catch (err) { $("msg").textContent = tr(String(err.message || err)); }
  finally { $("go").disabled = false; }
};

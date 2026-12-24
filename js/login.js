import { sb } from "./supabase.js";
import { USER_DOMAIN } from "./config.js";
const $ = id => document.getElementById(id);
let up = false;
const { data: { session } } = await sb.auth.getSession();
if (session) location.replace("index.html");

const VALID = /^[a-z0-9._-]{3,20}$/;
const toEmail = u => u + "@" + USER_DOMAIN;
const tr = m =>
  /invalid login/i.test(m) ? "Usuário ou senha incorretos." :
  /already registered|already been registered/i.test(m) ? "Este usuário já existe." :
  /at least \d+ char/i.test(m) ? "A senha é curta demais (mínimo de 6 caracteres)." :
  /signups? not allowed|signup is disabled/i.test(m) ? "Novos cadastros estão desativados." :
  m;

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
  const user = $("us").value.trim().toLowerCase(), password = $("pw").value;
  if (!VALID.test(user)) { $("msg").textContent = "Usuário: de 3 a 20 caracteres, só letras, números, ponto, hífen ou sublinhado."; return; }
  if (up && password !== $("pw2").value) { $("msg").textContent = "As senhas não são iguais."; return; }
  $("go").disabled = true;
  const email = toEmail(user);
  const { data, error } = up ? await sb.auth.signUp({ email, password }) : await sb.auth.signInWithPassword({ email, password });
  $("go").disabled = false;
  if (error) { $("msg").textContent = tr(error.message); return; }
  if (data.session) location.replace("index.html");
  else $("msg").textContent = "O Supabase está exigindo confirmação por e-mail. Desative \"Confirm email\" em Authentication > Providers > Email e tente criar a conta de novo.";
};

# Bolso – controle financeiro pessoal

Site estático (HTML + JS) com login e banco de dados no **Supabase**, hospedado na **Vercel**. Não precisa de build.

## Estrutura
```
index.html, login.html     telas
css/styles.css             visual (tema claro/escuro, efeito vidro)
js/config.js               URL e chave pública do Supabase  <- você edita
js/supabase.js             cliente Supabase
js/login.js, js/app.js     login/cadastro e o app
supabase/schema.sql        tabelas, regras de segurança (RLS) e categorias padrão
vercel.json                configuração da Vercel
```

## 1. Supabase
1. Crie um projeto em supabase.com (região South America – São Paulo).
2. **SQL Editor > New query**: cole o conteúdo de `supabase/schema.sql` e clique em **Run**. Faça isso ANTES de criar sua conta no app.
3. **Settings > API Keys**: copie a **Project URL** e a chave **publishable** (`sb_publishable_...`) para `js/config.js`.
   Nunca use a chave `secret` neste projeto.
4. **Authentication > Providers > Email**: **desative "Confirm email"** (obrigatório neste projeto: o login é por usuário e senha, sem e-mail real, então nenhuma confirmação pode ser enviada).
5. Depois do deploy (passo 3), em **Authentication > URL Configuration**: coloque o endereço da Vercel em *Site URL* e em *Redirect URLs* (ex.: `https://seu-app.vercel.app/**`).
   Para testar local, adicione também `http://localhost:3000/**`.

## 2. Testar no computador
```bash
npx serve -l 3000 .
```
Abra http://localhost:3000, crie sua conta e lance um gasto.

## 3. Publicar na Vercel
1. Crie um repositório no GitHub e envie esta pasta:
   ```bash
   git init && git add -A && git commit -m "Bolso" && git branch -M main
   git remote add origin https://github.com/SEU-USUARIO/bolso.git && git push -u origin main
   ```
2. Em vercel.com: **Add New > Project**, importe o repositório.
   Framework Preset: **Other**. Deixe Build Command e Output Directory em branco.
3. **Deploy**. Cada `git push` atualiza o site sozinho.
4. Volte ao passo 1.5 (URLs de autenticação) e teste o login no site publicado.

## Como os dados são organizados
| Tabela | Conteúdo |
|---|---|
| `categories` | categorias de gasto e receita (nome, ícone, cor) |
| `transactions` | gastos e receitas |
| `budgets` | limite mensal por categoria |
| `credit_cards` | cartões (fechamento e vencimento) |
| `card_purchases` | compras no cartão, com nº de parcelas |
| `invoice_payments` | faturas marcadas como pagas |
| `user_settings` | tema e ocultar valores |

- Valores em dinheiro usam `numeric(12,2)` (sem erro de arredondamento).
- Toda tabela tem `user_id` e RLS: cada conta só enxerga os próprios dados.
- Chaves compostas `(id, user_id)` impedem um registro de apontar para dados de outra conta.
- As faturas são calculadas no app a partir das compras (parcelas) e dos dias de fechamento/vencimento.

## Dicas
- Faça backup de vez em quando (Supabase > Database > Backups, ou exporte as tabelas em CSV).
- Em `js/supabase.js` a biblioteca vem de `@supabase/supabase-js@2`. Quando tudo estiver funcionando, você pode fixar uma versão exata (ex.: `@2.xx.x`).

## Login por usuário e senha (sem e-mail)
- Você digita só **usuário** (3 a 20 caracteres: letras, números, ponto, hífen, sublinhado) e **senha** (mínimo 6; dá para aumentar em Authentication > Policies/Sign In no Supabase).
- Por trás dos panos o app transforma `joao` em `joao@bolso.example.com` (domínio reservado, que nunca recebe mensagens), porque o Supabase Auth exige um e-mail. Você nunca vê nem digita isso.
- **Não existe "esqueci a senha"**. Anote a senha. Se esquecer, no SQL Editor do Supabase você pode definir uma nova (troque o usuário e a senha):
  ```sql
  update auth.users
  set encrypted_password = extensions.crypt('NOVA_SENHA_AQUI', extensions.gen_salt('bf'))
  where email = 'SEU_USUARIO@bolso.example.com';
  ```
- Para uso pessoal, depois de criar sua conta, desative a opção de permitir **novos cadastros** nas configurações de Authentication do Supabase. Assim ninguém mais consegue criar conta no seu app.

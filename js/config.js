// Cole aqui a URL e a chave PUBLISHABLE do seu projeto (Supabase > Settings > API Keys).
// Essas duas são públicas por design: quem protege os dados é o RLS. NUNCA coloque a chave "secret" aqui.
export const SUPABASE_URL = "https://bolso-a7idnsl4g-guirochabarreto-6340.vercel.app/login";
export const SUPABASE_KEY = "sb_publishable_VhOFe7BPrsL4f5DmDjysqQ_KawEUl_g";

// O Supabase exige um e-mail internamente. O app monta "usuario@DOMINIO" por trás dos panos,
// então você nunca digita e-mail. Este domínio é reservado (nunca recebe mensagens). Não precisa mudar.
export const USER_DOMAIN = "bolsoapp.example.com";

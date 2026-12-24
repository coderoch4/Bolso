// URL e chave PUBLISHABLE do Supabase (essas duas são públicas por design).
// NUNCA coloque a chave "secret" aqui.
export const SUPABASE_URL = "https://ctkurluembzgdsunjhad.supabase.co";
export const SUPABASE_KEY = "sb_publishable_VhOFe7BPrsL4f5DmDjysqQ_KawEUl_g";

// O Supabase exige um e-mail internamente, então o app monta "usuario@DOMINIO" por trás dos panos.
// O domínio precisa ser real: o Supabase recusa example.com e outros domínios de teste.
// Depois de criar a conta, não troque mais este valor.
export const USER_DOMAIN = "gmail.com";


// Monta o site publicado (site/) a partir da fonte do Ares (fonte/index.html, no formato de artifact: sem doctype e sem <head>).
// Acrescenta o cabeçalho que o artifact ganhava da hospedagem (charset e viewport) e o que uma página pública precisa
// (idioma, descrição, prévia para redes, ícone e política de segurança), fixa a integridade (SRI) dos scripts de CDN,
// barra a publicação se achar algo com cara de segredo e copia só as imagens que a página usa.
// Uso: node montar.mjs   (URL_PUBLICA=https://seu-dominio/ node montar.mjs quando o domínio estiver configurado)
import { readFileSync, writeFileSync, mkdirSync, copyFileSync, rmSync, existsSync, readdirSync } from 'node:fs';
import { createHash } from 'node:crypto';

const URL_PUBLICA = (process.env.URL_PUBLICA || 'https://tdda1.github.io/thiago-alves-lp/').replace(/\/?$/, '/');
const DESCRICAO = 'Thiago Alves, arquiteto multiagente. Projeto, desenvolvo e sustento sistemas web para empresas que exigem rigor técnico.';

let html = readFileSync('fonte/index.html', 'utf8');
if (/<!doctype/i.test(html.slice(0, 200))) throw new Error('fonte/index.html já tem doctype: aqui entra a fonte no formato do artifact (sem <head>)');

// 1) Nada com cara de segredo vai para o ar.
const SUSPEITOS = [/sk-[A-Za-z0-9_-]{20,}/, /gh[pousr]_[A-Za-z0-9]{20,}/, /AKIA[0-9A-Z]{16}/, /eyJ[A-Za-z0-9_-]{15,}\.[A-Za-z0-9_-]{15,}\./, /sb_secret_/, /service_role/, /-----BEGIN [A-Z ]*PRIVATE KEY-----/, /xox[baprs]-[A-Za-z0-9-]{10,}/];
for (const r of SUSPEITOS) if (r.test(html)) throw new Error(`a fonte tem algo com cara de segredo (${r}); nada foi publicado`);

// 2) Scripts de CDN com integridade fixa: se o arquivo do CDN mudar, o navegador recusa em vez de rodar código alterado.
for (const [tag, url, resto] of [...html.matchAll(/<script src="(https:\/\/[^"]+)"([^>]*)><\/script>/g)]) {
  if (/integrity=/.test(resto)) continue;
  const r = await fetch(url);
  if (!r.ok) throw new Error(`não baixei ${url} (${r.status}) para calcular a integridade`);
  const sri = 'sha384-' + createHash('sha384').update(Buffer.from(await r.arrayBuffer())).digest('base64');
  html = html.replace(tag, `<script src="${url}"${resto} integrity="${sri}" crossorigin="anonymous"></script>`);
}

// 2b) Chave publishable do contador "Curtiu a viagem?" (OPUS-CORE). Entra só na montagem, vinda do ambiente
// (segredo TALOS_CHAVE_PUBLICA do repositório no Actions, mascarado no log): não fica na fonte e nunca é impressa aqui.
// Vale para as duas páginas (computador e celular): onde houver o botão, a fonte traz CHAVE = ''.
const CHAVE_CONTADOR = (process.env.TALOS_CHAVE_PUBLICA || '').trim();
if (CHAVE_CONTADOR && !/^sb_publishable_[A-Za-z0-9_-]+$/.test(CHAVE_CONTADOR)) throw new Error('TALOS_CHAVE_PUBLICA não tem formato de chave publishable; nada foi publicado');
function comChave(texto, nome) {
  if (!CHAVE_CONTADOR) return texto;
  if (!texto.includes("CHAVE = ''")) throw new Error(`não achei o lugar da chave do contador em ${nome}`);
  return texto.replace("CHAVE = ''", `CHAVE = '${CHAVE_CONTADOR}'`);
}
html = comChave(html, 'fonte/index.html');

// 3) Cabeçalho da página pública.
const CSP = ["default-src 'self'", "script-src 'self' 'unsafe-inline' https://cdn.jsdelivr.net https://cdnjs.cloudflare.com",
  "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com", 'font-src https://fonts.gstatic.com', "img-src 'self' data: blob:",
  "media-src 'self' data: blob:", "connect-src 'self' https://aknvljivkwcksdkvzerl.supabase.co", "object-src 'none'", "base-uri 'self'", "form-action 'none'"].join('; ');
// Celular e tablet em pé (menos de 900 px) vão para a LP de celular em m/; ?pc=1 fixa o computador nesta visita.
const DESVIO = `<script>(function(){try{if(/(^|[?&])pc=1(&|$)/.test(location.search)){sessionStorage.setItem('versao','pc');return;}if(sessionStorage.getItem('versao')==='pc')return;if(window.matchMedia&&matchMedia('(max-width: 899px)').matches)location.replace('m/'+location.hash);}catch(e){}})();</script>`;
const cabeca = `<!doctype html>
<html lang="pt-BR">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
${DESVIO}
<link rel="alternate" media="only screen and (max-width: 899px)" href="${URL_PUBLICA}m/">
<meta http-equiv="Content-Security-Policy" content="${CSP}">
<meta name="referrer" content="strict-origin-when-cross-origin">
<meta name="description" content="${DESCRICAO}">
<meta name="theme-color" content="#0d0d0d">
<meta property="og:type" content="website">
<meta property="og:locale" content="pt_BR">
<meta property="og:title" content="Thiago Alves · arquiteto multiagente">
<meta property="og:description" content="${DESCRICAO}">
<meta property="og:url" content="${URL_PUBLICA}">
<meta property="og:image" content="${URL_PUBLICA}og.jpg">
<meta name="twitter:card" content="summary_large_image">
<link rel="canonical" href="${URL_PUBLICA}">
<link rel="icon" href="favicon.svg" type="image/svg+xml">
`;
html = cabeca + html.replace(/<meta name="claude:[^"]*" content="[^"]*">\s*/g, '') + '\n';

// 4) Site: a página, as imagens que ela usa e os arquivos fixos (ícone, prévia, 404, robots).
rmSync('site', { recursive: true, force: true });
mkdirSync('site', { recursive: true });
writeFileSync('site/index.html', html);
const usadas = new Set([...html.matchAll(/(?:src|href)="([^":#?]+\.(?:jpe?g|png|webp|avif|gif|svg))"/g)].map((m) => m[1]));
for (const arq of usadas) {
  if (existsSync(`fonte/${arq}`)) copyFileSync(`fonte/${arq}`, `site/${arq}`);
  else if (!existsSync(`estatico/${arq}`)) throw new Error(`a página usa ${arq}, que não está em fonte/ nem em estatico/`);
}
for (const arq of readdirSync('estatico')) copyFileSync(`estatico/${arq}`, `site/${arq}`);
writeFileSync('site/.nojekyll', '');

// 5) LP de celular (fonte/m/): página própria, completa; só troca o endereço público e passa pela mesma varredura de segredo.
if (existsSync('fonte/m/index.html')) {
  mkdirSync('site/m', { recursive: true });
  for (const arq of readdirSync('fonte/m')) {
    if (arq === 'index.html') {
      let m = readFileSync('fonte/m/index.html', 'utf8').replaceAll('%URL_PUBLICA%', URL_PUBLICA);
      if (m.includes("CHAVE = ''")) m = comChave(m, 'fonte/m/index.html');
      for (const r of SUSPEITOS) if (r.test(m)) throw new Error(`fonte/m/index.html tem algo com cara de segredo (${r}); nada foi publicado`);
      writeFileSync('site/m/index.html', m);
    } else copyFileSync(`fonte/m/${arq}`, `site/m/${arq}`);
  }
  console.log(`site/m/ pronto: LP de celular com ${readdirSync('site/m').length} arquivo(s)`);
}
console.log(`site/ pronto: index.html (${Math.round(html.length / 1024)} KB), ${usadas.size} arquivo(s) usados pela página, URL pública ${URL_PUBLICA}`);

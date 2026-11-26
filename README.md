# LP do Thiago Alves

Página pessoal (o portfólio do buraco negro). O conteúdo e o desenho são do Ares; a hospedagem é o GitHub Pages da conta `tdda1`.

- **No ar:** https://talos.opus.services (desde 26/11/2026, HTTPS obrigatório; o endereço antigo https://tdda1.github.io/thiago-alves-lp/ redireciona para ele)
- **Repositório:** https://github.com/tdda1/thiago-alves-lp

## Como está organizado

| Pasta / arquivo | O que é |
|---|---|
| `fonte/index.html` | A página no formato do artifact (sem `<head>`). É o arquivo que o Ares edita. |
| `fonte/*.jpg` | As imagens que a página usa (prints de 1200 px e a foto). |
| `estatico/` | Ícone, prévia para redes (`og.jpg`), página 404 e `robots.txt`. |
| `montar.mjs` | Gera `site/` a partir da fonte. Põe o cabeçalho da página pública (idioma, viewport, descrição, prévia, ícone, política de segurança), fixa a integridade dos scripts de CDN e barra a publicação se achar algo com cara de segredo. |
| `.github/workflows/publicar.yml` | A cada push no `main`, roda o `montar.mjs` e publica no GitHub Pages (cerca de 1 minuto). |

## Atualizar a página

1. Troque `fonte/index.html` (e as imagens, se mudarem) pela versão nova.
2. Faça commit e push no `main`. A publicação é automática; acompanhe em **Actions**.

Para ver antes de subir: `node montar.mjs && python3 -m http.server 8080 -d site` e abra http://localhost:8080.

## Domínio

Configurado: **talos.opus.services**. Na GoDaddy (zona opus.services): CNAME `talos` → `tdda1.github.io` e TXT `_github-pages-challenge-tdda1` (verificação do opus.services na conta tdda1); no repositório: domínio em Settings → Pages e variável `URL_PUBLICA=https://talos.opus.services/`. Detalhes em `DNS-GODADDY.txt`. **Nunca importe arquivo de zona no opus.services**: derrubaria o aurea.opus.services.

### Para outro domínio (referência)

1. **No registrador (ex.: GoDaddy), DNS do domínio:**
   - raiz (`@`): quatro registros **A** → `185.199.108.153`, `185.199.109.153`, `185.199.110.153`, `185.199.111.153`;
   - opcional, IPv6: registros **AAAA** → `2606:50c0:8000::153`, `2606:50c0:8001::153`, `2606:50c0:8002::153`, `2606:50c0:8003::153`;
   - `www`: registro **CNAME** → `tdda1.github.io`.
2. **No GitHub:** repositório → Settings → Pages → *Custom domain*: digite o domínio e salve. Depois que o certificado sair (alguns minutos), marque **Enforce HTTPS**.
3. **Variável `URL_PUBLICA`:** em Settings → Secrets and variables → Actions → Variables, crie `URL_PUBLICA` com o endereço novo (ex.: `https://seudominio.com.br/`) e rode o workflow de novo. Isso corrige o link canônico e a prévia para redes.
4. Recomendado: em Settings → Pages, verifique o domínio na conta (*Verified domains*), para ninguém mais conseguir apontá-lo para outro site.

## Segurança

- Página estática: sem banco, sem formulário, sem chave. O único contato é o e-mail mostrado na própria página.
- Política de segurança (CSP) no cabeçalho: só roda script da própria página, do jsDelivr e do cdnjs; fontes só do Google Fonts.
- Os dois scripts de CDN (Lenis e three.js) entram com `integrity` (SRI) calculado na montagem.

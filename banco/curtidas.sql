-- Contador "Curtiu a viagem?" da LP (talos.opus.services). Projeto Supabase OPUS-CORE.
-- Esquema próprio (talos): o visitante anônimo só alcança as duas funções abaixo; a tabela e o resto do banco
-- seguem fechados. Não guarda nada da pessoa (nem IP, nem navegador): só o total.
-- Teto contra robô: no máximo 20 curtidas por minuto contam; acima disso a chamada responde, mas o total não sobe.
-- Rodar uma vez no SQL Editor do OPUS-CORE e depois incluir "talos" em Settings > Data API > Exposed schemas.

create schema if not exists talos;
revoke all on schema talos from public;

create table if not exists talos.curtidas (
  pagina     text primary key check (pagina = 'lp'),
  total      bigint not null default 0 check (total >= 0),
  janela     timestamptz not null default now(),
  na_janela  integer not null default 0
);
alter table talos.curtidas enable row level security;
revoke all on talos.curtidas from public, anon, authenticated;
insert into talos.curtidas (pagina) values ('lp') on conflict do nothing;

-- Soma uma curtida (respeitando o teto do minuto) e devolve o total.
create or replace function talos.curtir()
returns bigint
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_total bigint;
begin
  update talos.curtidas
     set na_janela = case when janela > now() - interval '1 minute' then na_janela + 1 else 1 end,
         janela    = case when janela > now() - interval '1 minute' then janela else now() end,
         total     = case when janela > now() - interval '1 minute' and na_janela >= 20 then total else total + 1 end
   where pagina = 'lp'
  returning total into v_total;
  return v_total;
end;
$$;

-- Só lê o total.
create or replace function talos.total()
returns bigint
language sql
stable
security definer
set search_path = ''
as $$
  select total from talos.curtidas where pagina = 'lp';
$$;

-- Os privilégios padrão do Supabase podem dar EXECUTE a anon/authenticated em função nova: tira tudo e dá só o que precisa.
revoke all on function talos.curtir() from public, anon, authenticated;
revoke all on function talos.total() from public, anon, authenticated;
grant usage on schema talos to anon;
grant execute on function talos.curtir() to anon;
grant execute on function talos.total() to anon;

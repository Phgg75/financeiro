-- =====================================================================
-- FINANCEIRO PH — banco de dados (cole tudo no SQL Editor do Supabase e clique em RUN)
-- =====================================================================

-- Contas que se repetem: salário, gastos fixos, parcelamentos, faturas
create table if not exists public.recorrencias (
  id               uuid primary key default gen_random_uuid(),
  user_id          uuid not null default auth.uid() references auth.users(id) on delete cascade,
  tipo             text not null check (tipo in ('receita','despesa')),
  natureza         text not null default 'fixo' check (natureza in ('fixo','parcelado')),
  descricao        text not null,
  categoria        text,
  grupo            text,                     -- ex: Moto, Faturas, Casa
  valor            numeric(12,2) not null check (valor >= 0),
  regra_dia        text not null default 'dia_fixo' check (regra_dia in ('dia_fixo','dia_util')),
  dia              int check (dia between 1 and 31),
  inicio           date not null,            -- 1º dia do mês da primeira cobrança considerada
  fim              date,                     -- 1º dia do mês da última cobrança (null = sem fim)
  parcela_inicial  int,                      -- nº da parcela no mês "inicio" (ex: 6)
  total_parcelas   int,                      -- ex: 60
  observacao       text,
  ativo            boolean not null default true,
  created_at       timestamptz not null default now()
);

-- Marca o que já foi pago/recebido em cada mês (e permite ajustar o valor daquele mês)
create table if not exists public.pagamentos (
  id              uuid primary key default gen_random_uuid(),
  user_id         uuid not null default auth.uid() references auth.users(id) on delete cascade,
  recorrencia_id  uuid not null references public.recorrencias(id) on delete cascade,
  mes             date not null,             -- 1º dia do mês de referência
  valor           numeric(12,2) not null,
  pago_em         date not null default current_date,
  created_at      timestamptz not null default now(),
  unique (recorrencia_id, mes)
);

-- Lançamentos avulsos: gastos variáveis, renda extra, vendas
create table if not exists public.lancamentos (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null default auth.uid() references auth.users(id) on delete cascade,
  tipo        text not null check (tipo in ('receita','despesa')),
  descricao   text not null,
  categoria   text,
  valor       numeric(12,2) not null check (valor >= 0),
  data        date not null default current_date,
  forma       text,                          -- pix, dinheiro, débito, cartão...
  pago        boolean not null default true, -- false = previsto / a receber
  created_at  timestamptz not null default now()
);

-- Projetos futuros / metas
create table if not exists public.metas (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null default auth.uid() references auth.users(id) on delete cascade,
  nome        text not null,
  valor_alvo  numeric(12,2) not null check (valor_alvo > 0),
  prazo       date,
  cor         text default '#22c55e',
  created_at  timestamptz not null default now()
);

create table if not exists public.aportes (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null default auth.uid() references auth.users(id) on delete cascade,
  meta_id     uuid not null references public.metas(id) on delete cascade,
  valor       numeric(12,2) not null,        -- negativo = retirada
  data        date not null default current_date,
  created_at  timestamptz not null default now()
);

create index if not exists idx_rec_user  on public.recorrencias(user_id);
create index if not exists idx_pag_user  on public.pagamentos(user_id, mes);
create index if not exists idx_pag_rec   on public.pagamentos(recorrencia_id);
create index if not exists idx_lan_user  on public.lancamentos(user_id, data);
create index if not exists idx_meta_user on public.metas(user_id);
create index if not exists idx_apo_user  on public.aportes(user_id);
create index if not exists idx_apo_meta  on public.aportes(meta_id);

-- Segurança: cada usuário só vê e mexe nos próprios dados
do $$
declare t text;
begin
  foreach t in array array['recorrencias','pagamentos','lancamentos','metas','aportes'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('drop policy if exists "dono" on public.%I', t);
    execute format($p$create policy "dono" on public.%I for all to authenticated
                     using ((select auth.uid()) = user_id)
                     with check ((select auth.uid()) = user_id)$p$, t);
  end loop;
end $$;

-- Dinheiro guardado por banco
create table if not exists public.reservas (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  nome text not null, banco text not null, observacao text,
  created_at timestamptz not null default now()
);
create table if not exists public.reservas_mov (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  reserva_id uuid not null references public.reservas(id) on delete cascade,
  tipo text not null check (tipo in ('deposito','retirada','ajuste')),
  valor numeric(12,2) not null, data date not null default current_date, nota text,
  created_at timestamptz not null default now()
);
create index if not exists idx_res_user on public.reservas(user_id);
create index if not exists idx_rmov_user on public.reservas_mov(user_id, data);
create index if not exists idx_rmov_res on public.reservas_mov(reserva_id);
alter table public.reservas enable row level security;
alter table public.reservas_mov enable row level security;
drop policy if exists "dono" on public.reservas;
drop policy if exists "dono" on public.reservas_mov;
create policy "dono" on public.reservas for all to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy "dono" on public.reservas_mov for all to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);

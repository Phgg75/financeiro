/* ================== FINANCEIRO — app ================== */
'use strict';

/* ---------- utilidades ---------- */
const $ = s => document.querySelector(s);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const brl = v => (Number(v)||0).toLocaleString('pt-BR',{style:'currency',currency:'BRL'});
const num = s => { if (typeof s === 'number') return s; s = String(s||'').trim().replace(/[R$\s]/g,''); if (s.includes(',')) s = s.replace(/\./g,'').replace(',','.'); const n = parseFloat(s); return isNaN(n) ? 0 : Math.round(n*100)/100; };
const uid = () => (crypto.randomUUID ? crypto.randomUUID() : 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g,c=>{const r=Math.random()*16|0;return (c=='x'?r:(r&3|8)).toString(16)}));
const MES  = ['jan','fev','mar','abr','mai','jun','jul','ago','set','out','nov','dez'];
const MESL = ['Janeiro','Fevereiro','Março','Abril','Maio','Junho','Julho','Agosto','Setembro','Outubro','Novembro','Dezembro'];
const idxOf = d => { const [y,m] = String(d).slice(0,7).split('-').map(Number); return y*12 + (m-1); };
const dateOfIdx = i => `${Math.floor(i/12)}-${String(i%12+1).padStart(2,'0')}-01`;
const monthInputOfIdx = i => dateOfIdx(i).slice(0,7);
const labelIdx = i => `${MESL[i%12]} ${Math.floor(i/12)}`;
const shortIdx = i => `${MES[i%12]}/${String(Math.floor(i/12)).slice(2)}`;
const todayISO = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`; };
const parseDate = s => { const [y,m,d] = String(s).slice(0,10).split('-').map(Number); return new Date(y,m-1,d); };
const fmtDia = d => d ? `${String(d.getDate()).padStart(2,'0')}/${String(d.getMonth()+1).padStart(2,'0')}` : '';
const CORES = ['#7c5cff','#22c55e','#3b82f6','#f59e0b','#ef4444','#ec4899','#14b8a6','#a3e635','#f97316','#8b5cf6','#06b6d4','#eab308','#94a3b8'];
const CATEGORIAS = ['Salário','Renda extra','Venda de skins','Mercado Livre','Serviços','Casa','Transporte','Cartão','Celular','Alimentação','Saúde','Cuidados pessoais','Assinaturas','Lazer','Educação','Compras','Outros'];

/* ---------- feriados e dia útil ---------- */
function pascoa(y){const a=y%19,b=Math.floor(y/100),c=y%100,d=Math.floor(b/4),e=b%4,f=Math.floor((b+8)/25),g=Math.floor((b-f+1)/3),h=(19*a+b-d-g+15)%30,i=Math.floor(c/4),k=c%4,l=(32+2*e+2*i-h-k)%7,m=Math.floor((a+11*h+22*l)/451),mo=Math.floor((h+l-7*m+114)/31),da=((h+l-7*m+114)%31)+1;return new Date(y,mo-1,da);}
const _fer = {};
function feriados(y){
  if (_fer[y]) return _fer[y];
  const s = new Set(['01-01','04-21','05-01','09-07','10-12','11-02','11-15','11-20','12-25']);
  const sx = pascoa(y); sx.setDate(sx.getDate()-2);
  s.add(`${String(sx.getMonth()+1).padStart(2,'0')}-${String(sx.getDate()).padStart(2,'0')}`);
  return (_fer[y] = s);
}
function diaUtil(y, m, n){
  const d = new Date(y, m, 1), f = feriados(y); let c = 0;
  for (let k=0;k<40;k++){
    const wd = d.getDay(), key = `${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`;
    if (wd!==0 && wd!==6 && !f.has(key)) { c++; if (c===n) return new Date(d); }
    d.setDate(d.getDate()+1);
  }
  return null;
}

/* ---------- camada de dados ---------- */
const TABLES = ['recorrencias','pagamentos','lancamentos','metas','aportes','reservas','reservas_mov'];
const Local = {
  key:'fin_demo_db',
  d:null,
  load(){ try{ this.d = JSON.parse(localStorage.getItem(this.key)); }catch{ this.d=null; } if(!this.d){ this.d={}; } TABLES.forEach(t=>this.d[t] ||= []); },
  save(){ try{ localStorage.setItem(this.key, JSON.stringify(this.d)); }catch{} },
  async list(t){ if(!this.d) this.load(); return this.d[t].map(x=>({...x})); },
  async insert(t,row){ if(!this.d) this.load(); const r={id:uid(),created_at:new Date().toISOString(),...row}; this.d[t].push(r); this.save(); return {...r}; },
  async insertMany(t,rows){ const out=[]; for(const r of rows) out.push(await this.insert(t,r)); return out; },
  async update(t,id,p){ const r=this.d[t].find(x=>x.id===id); Object.assign(r,p); this.save(); return {...r}; },
  async remove(t,id){ this.d[t]=this.d[t].filter(x=>x.id!==id);
    if(t==='recorrencias') this.d.pagamentos=this.d.pagamentos.filter(x=>x.recorrencia_id!==id);
    if(t==='metas') this.d.aportes=this.d.aportes.filter(x=>x.meta_id!==id);
    if(t==='reservas') this.d.reservas_mov=this.d.reservas_mov.filter(x=>x.reserva_id!==id);
    this.save(); },
  async wipe(){ TABLES.forEach(t=>this.d[t]=[]); this.save(); }
};
let sb = null;
const Supa = {
  async list(t){ const {data,error} = await sb.from(t).select('*'); if(error) throw error; return data; },
  async insert(t,row){ const {data,error} = await sb.from(t).insert(row).select().single(); if(error) throw error; return data; },
  async insertMany(t,rows){ const {data,error} = await sb.from(t).insert(rows).select(); if(error) throw error; return data; },
  async update(t,id,p){ const {data,error} = await sb.from(t).update(p).eq('id',id).select().single(); if(error) throw error; return data; },
  async remove(t,id){ const {error} = await sb.from(t).delete().eq('id',id); if(error) throw error; },
  async wipe(){ for (const t of ['pagamentos','aportes','reservas_mov','lancamentos','recorrencias','metas','reservas']) { const {error} = await sb.from(t).delete().not('id','is',null); if(error) throw error; } }
};
/* Offline: grava no Supabase quando dá; sem internet, guarda a alteração numa fila
   no aparelho e envia sozinho quando a conexão volta. Os dados ficam em cache para abrir offline. */
const Q_KEY='fin_fila', C_KEY='fin_cache';
const ehRede = e => !navigator.onLine || /fetch|network|Load failed|NetworkError|timeout/i.test(String(e && (e.message||e)));
const Off = {
  fila: (()=>{ try{ return JSON.parse(localStorage.getItem(Q_KEY))||[]; }catch{ return []; } })(),
  salvarFila(){ try{ localStorage.setItem(Q_KEY, JSON.stringify(this.fila)); }catch{} atualizarSync(); },
  async exec(op){
    if (op.k==='insert'){ const {error}=await sb.from(op.t).upsert(op.rows); if(error) throw error; }
    if (op.k==='update'){ const {error}=await sb.from(op.t).update(op.p).eq('id',op.id); if(error) throw error; }
    if (op.k==='remove'){ const {error}=await sb.from(op.t).delete().eq('id',op.id); if(error) throw error; }
    if (op.k==='wipe'){ await Supa.wipe(); }
  },
  async rodar(op){
    if (!this.fila.length && navigator.onLine){
      try{ await this.exec(op); return; }catch(e){ if(!ehRede(e)) throw e; }
    }
    this.fila.push(op); this.salvarFila();
  },
  sincronizando:false,
  async sincronizar(){
    if (this.sincronizando || !this.fila.length || !navigator.onLine || S.mode!=='supabase') return;
    this.sincronizando=true; atualizarSync();
    try{
      while (this.fila.length){
        try{ await this.exec(this.fila[0]); }
        catch(e){ if (ehRede(e)) break; console.error('Descartada', this.fila[0], e); toast('Uma alteração não pôde ser enviada: '+(e.message||e)); }
        this.fila.shift(); this.salvarFila();
      }
      if (!this.fila.length){ toast('Alterações sincronizadas ✓'); await loadAll(); render(); }
    } finally { this.sincronizando=false; atualizarSync(); }
  },
  async list(t){
    try{ if(this.fila.length) throw new Error('fila'); return await Supa.list(t); }
    catch(e){ const c=lerCache(); if(c && c[t]) return c[t]; if(e.message==='fila') return Supa.list(t); throw e; }
  },
  async insert(t,row){ const r={id:uid(),...row}; await this.rodar({k:'insert',t,rows:[r]}); return {created_at:new Date().toISOString(),...r}; },
  async insertMany(t,rows){ const rs=rows.map(r=>({id:uid(),...r})); await this.rodar({k:'insert',t,rows:rs}); return rs.map(r=>({created_at:new Date().toISOString(),...r})); },
  async update(t,id,p){ await this.rodar({k:'update',t,id,p}); return {...p}; },
  async remove(t,id){ await this.rodar({k:'remove',t,id}); },
  async wipe(){ await this.rodar({k:'wipe'}); }
};
function lerCache(){ try{ return JSON.parse(localStorage.getItem(C_KEY)); }catch{ return null; } }
function salvarCache(){ if(S.mode!=='supabase') return; try{ localStorage.setItem(C_KEY, JSON.stringify({recorrencias:S.rec,pagamentos:S.pag,lancamentos:S.lan,metas:S.metas,aportes:S.apo,reservas:S.res,reservas_mov:S.rmov})); }catch{} }
function atualizarSync(){
  const el=document.getElementById('sync'); if(!el) return;
  const n=Off.fila.length;
  if (!navigator.onLine) el.innerHTML=`<span class="pill off">● offline${n?` · ${n} ${n>1?'alterações guardadas':'alteração guardada'}`:''}</span>`;
  else if (n) el.innerHTML=`<span class="pill sy">● sincronizando ${n}…</span>`;
  else el.innerHTML='';
}
addEventListener('online', ()=>{ atualizarSync(); Off.sincronizar(); });
addEventListener('offline', atualizarSync);
document.addEventListener('visibilitychange', ()=>{ if(document.visibilityState==='visible') Off.sincronizar(); });
let DB = Local;

/* ---------- estado ---------- */
const now = new Date();
const S = {
  mode:null, user:null, tab:'home',
  month: now.getFullYear()*12 + now.getMonth() + (now.getDate() >= 25 ? 1 : 0), // perto do fim do mês, já mostra o próximo
  rec:[], pag:[], lan:[], metas:[], apo:[], res:[], rmov:[], lanFiltro:'todos', charts:{}
};
const N = r => { ['valor','valor_alvo'].forEach(k=>{ if(r[k]!=null) r[k]=Number(r[k]); }); return r; };

async function loadAll(){
  const [rec,pag,lan,metas,apo,res,rmov] = await Promise.all(TABLES.map(t=>DB.list(t)));
  S.rec=rec.map(N); S.pag=pag.map(N); S.lan=lan.map(N); S.metas=metas.map(N); S.apo=apo.map(N); S.res=res.map(N); S.rmov=rmov.map(N);
}

/* ---------- regras das contas ---------- */
function recFim(r){
  if (r.fim) return idxOf(r.fim);
  if (r.natureza==='parcelado' && r.total_parcelas) return idxOf(r.inicio) + (r.total_parcelas - (r.parcela_inicial||1));
  return null;
}
function ocorre(r, M){ if(!r.ativo) return false; const s=idxOf(r.inicio), e=recFim(r); return M>=s && (e===null || M<=e); }
function parcInfo(r, M){
  if (r.natureza!=='parcelado') return null;
  const s=idxOf(r.inicio), e=recFim(r);
  const n = r.parcela_inicial ? r.parcela_inicial + (M - s) : null;
  const total = r.total_parcelas || (r.parcela_inicial && e!=null ? r.parcela_inicial + (e - s) : null);
  return { n, total, restantes: e!=null ? e - M : null, fim: e };
}
function vencimento(r, M){
  const y=Math.floor(M/12), m=M%12;
  if (r.regra_dia==='dia_util') return diaUtil(y, m, r.dia||5);
  if (r.dia) return new Date(y, m, Math.min(r.dia, new Date(y,m+1,0).getDate()));
  return null;
}
function itensMes(M){
  const a = S.rec.filter(r=>ocorre(r,M)).map(r=>{
    const p = S.pag.find(x=>x.recorrencia_id===r.id && idxOf(x.mes)===M);
    return {k:'rec', id:r.id, r, p, tipo:r.tipo, desc:r.descricao, cat:r.categoria||'Outros', grupo:r.grupo,
            valor: p ? p.valor : r.valor, pago: !!p, data: vencimento(r,M), parc: parcInfo(r,M)};
  });
  const b = S.lan.filter(l=>idxOf(l.data)===M).map(l=>({k:'lan', id:l.id, l, tipo:l.tipo, desc:l.descricao, cat:l.categoria||'Outros',
            valor:l.valor, pago:!!l.pago, data:parseDate(l.data)}));
  return a.concat(b).sort((x,y)=>(x.data?x.data.getTime():9e15)-(y.data?y.data.getTime():9e15));
}
function aportesMes(M){ return S.apo.filter(a=>idxOf(a.data)===M).reduce((s,a)=>s+a.valor,0)
  + S.rmov.filter(x=>x.tipo!=='ajuste' && idxOf(x.data)===M).reduce((s,x)=>s+x.valor,0); }
const saldoRes = id => Math.round(S.rmov.filter(x=>x.reserva_id===id).reduce((s,x)=>s+x.valor,0)*100)/100;
const BANCOS = {'Banco do Brasil':'#facc15','Mercado Pago':'#00b1ea','Nubank':'#a855f7'};
const corBanco = b => BANCOS[b] || '#94a3b8';
function totalGuardado(){ return Math.round(S.res.reduce((s,r)=>s+saldoRes(r.id),0)*100)/100; }
function porBanco(){ const m={}; S.res.forEach(r=>{ m[r.banco]=(m[r.banco]||0)+saldoRes(r.id); }); return Object.entries(m).sort((a,b)=>b[1]-a[1]); }
function totais(M){
  const it = itensMes(M); const t = {entradas:0,saidas:0,recebido:0,pago:0,fixas:0,parcelas:0,variaveis:0,extras:0};
  it.forEach(i=>{
    if (i.tipo==='receita'){ t.entradas+=i.valor; if(i.pago) t.recebido+=i.valor; if(i.k==='lan') t.extras+=i.valor; }
    else { t.saidas+=i.valor; if(i.pago) t.pago+=i.valor;
      if (i.k==='lan') t.variaveis+=i.valor; else if (i.r.natureza==='parcelado') t.parcelas+=i.valor; else t.fixas+=i.valor; }
  });
  t.sobra = t.entradas - t.saidas; t.guardado = aportesMes(M); t.livre = t.sobra - t.guardado; t.aPagar = t.saidas - t.pago;
  Object.keys(t).forEach(k=>t[k]=Math.round(t[k]*100)/100);
  return t;
}
const guardadoMeta = id => S.apo.filter(a=>a.meta_id===id).reduce((s,a)=>s+a.valor,0);

/* ---------- interface ---------- */
let toastT;
function toast(msg){ clearTimeout(toastT); let el=$('#toast'); if(!el){el=document.createElement('div');el.id='toast';el.className='toast';document.body.appendChild(el);} el.textContent=msg; el.style.display='block'; toastT=setTimeout(()=>el.style.display='none',2600); }
function erro(e){ console.error(e); toast('Erro: '+(e.message||e)); }

function render(){
  Object.values(S.charts).forEach(c=>c.destroy()); S.charts={};
  const views = {home:vHome, contas:vContas, lanc:vLanc, guardado:vGuardado, metas:vMetas, mais:vMais};
  const ABAS=[['home','◎','Início'],['contas','▤','Contas'],['lanc','⇅','Lançamentos'],['guardado','◈','Guardado'],['metas','◆','Projetos'],['mais','⚙','Mais']];
  const atual=ABAS.find(x=>x[0]===S.tab);
  $('#app').innerHTML = `
    <header class="hd"><div class="hdin" style="position:relative">
      ${S.tab!=='home'?'<button class="mbtn" data-a="voltar" aria-label="Voltar">‹</button>':''}
      <div class="logo">Financeiro<small>${atual[2]} <span id="sync"></span></small></div>
      <div class="tabs">${ABAS.map(([k,ic,t])=>`<button class="${S.tab===k?'on':''}" data-tab="${k}">${t}</button>`).join('')}</div>
      <div class="menuwrap"><button class="menubtn" data-a="menu" aria-label="Abrir menu"><b>☰</b> Menu</button>
        <div class="dd" id="dd">${ABAS.map(([k,ic,t])=>`<button class="${S.tab===k?'on':''}" data-tab="${k}"><span>${ic}</span>${t}</button>`).join('')}</div></div>
    </div></header>
    <div class="wrap">
      ${S.mode==='demo'?'<div class="demo">Modo demonstração — os dados ficam só neste aparelho</div>':''}
      ${views[S.tab]()}
    </div>
    ${S.tab!=='mais'?'<button class="fab" data-a="novo">+</button>':''}
    `;
  if (S.tab==='home') desenharGraficos();
  salvarCache(); atualizarSync();
}
const seletorMes = () => `<div class="top"><button class="mbtn" data-a="mes-" aria-label="Mês anterior">‹</button><div class="mname">${labelIdx(S.month)}</div><button class="mbtn" data-a="mes+" aria-label="Próximo mês">›</button></div>`;

function linhaItem(i, comCheck=true){
  const sinal = i.tipo==='receita' ? '+' : '−';
  const tags = [];
  if (i.parc){ if(i.parc.n && i.parc.total) tags.push(`<span class="tag p">${i.parc.n}/${i.parc.total}</span>`);
               else if(i.parc.restantes!=null) tags.push(`<span class="tag p">${i.parc.restantes===0?'última parcela':(i.parc.restantes+1)+' restantes · até '+shortIdx(i.parc.fim)}</span>`); }
  if (i.k==='lan') tags.push(`<span class="tag">avulso</span>`);
  const quando = i.data ? fmtDia(i.data) : 'sem dia';
  const estado = i.tipo==='receita' ? (i.pago?'recebido':'a receber') : (i.pago?'pago':'a pagar');
  return `<div class="item ${i.pago?'done':''}" data-a="abrir" data-k="${i.k}" data-id="${i.id}">
    ${comCheck?`<button class="chk ${i.pago?'on':''}" data-a="toggle" data-k="${i.k}" data-id="${i.id}" aria-label="Marcar como ${i.tipo==='receita'?'recebido':'pago'}">${i.pago?'✓':''}</button>`:''}
    <div class="sp"><div class="t">${esc(i.desc)}</div><div class="small mut">${quando} · ${esc(i.cat)} · ${estado} ${tags.join('')}</div></div>
    <div class="v ${i.tipo==='receita'?'in':'out'}">${sinal} ${brl(i.valor)}</div>
    <button class="ed" data-a="editar-item" data-k="${i.k}" data-id="${i.id}" aria-label="Editar ou excluir">✎</button></div>`;
}

function vHome(){
  const M=S.month, t=totais(M), it=itensMes(M);
  if (!S.rec.length && !S.lan.length && !S.res.length) return seletorMes() + `
    <div class="card banner"><h1>Vamos configurar 👋</h1><p class="mut">Siga os passos. Você pode voltar e mudar tudo depois.</p>
    ${[['1','Seu salário','Receita fixa, no 5º dia útil','setup-salario'],
       ['2','Contas fixas','Internet, academia, gasolina…','setup-fixa'],
       ['3','Parcelas e faturas','Consórcio, celular, cartões…','setup-parc'],
       ['4','Dinheiro guardado','Saldos no BB, Mercado Pago, Nubank','setup-res'],
       ['5','Renda extra e gastos do dia','Use o botão + quando acontecer','setup-lanc']]
      .map(([n,t,d,ac])=>`<div class="item" data-a="${ac}"><span class="chk" style="font-weight:800">${n}</span><div class="sp"><div class="t">${t}</div><div class="small mut">${d}</div></div><span class="mut">›</span></div>`).join('')}
    </div>`;
  const uso = t.entradas>0 ? Math.min(100, Math.round(t.saidas/t.entradas*100)) : 0;
  const pend = it.filter(i=>!i.pago);
  const parcelados = S.rec.filter(r=>r.ativo && r.natureza==='parcelado' && (recFim(r)===null || recFim(r)>=M) && idxOf(r.inicio)<=M+12)
    .map(r=>({r, pi:parcInfo(r, Math.max(M, idxOf(r.inicio)))})).sort((a,b)=>(a.pi.fim??1e9)-(b.pi.fim??1e9));
  return seletorMes() + `
  <div class="grid two">
    <div class="card hero">
      <div class="mut small">Sobra prevista no mês</div>
      <div class="big ${t.sobra>=0?'in':'out'}">${brl(t.sobra)}</div>
      <div class="kpis">
        <div class="kpi"><span class="small mut">Entradas</span><b class="in">${brl(t.entradas)}</b></div>
        <div class="kpi"><span class="small mut">Saídas</span><b class="out">${brl(t.saidas)}</b></div>
        <div class="kpi"><span class="small mut">Já pago</span><b>${brl(t.pago)}</b></div>
        <div class="kpi"><span class="small mut">Falta pagar</span><b class="warn">${brl(t.aPagar)}</b></div>
      </div>
      <div class="bar"><i style="width:${uso}%"></i></div>
      <div class="small mut" style="margin-top:6px">${uso}% da renda comprometida${t.guardado?` · guardado no mês: ${brl(t.guardado)} · livre: <b class="${t.livre>=0?'in':'out'}">${brl(t.livre)}</b>`:''}</div>
    </div>
    <div class="card">
      <h2>Para onde vai o dinheiro</h2>
      <div class="chartbox"><canvas id="cDonut"></canvas></div>
      <div class="legend" id="lgDonut"></div>
    </div>
  </div>
  <div class="grid two">
    <div class="card">
      <h2>Pendentes do mês (${pend.length})</h2>
      ${pend.length ? pend.map(i=>linhaItem(i)).join('') : '<div class="empty">Tudo pago e recebido neste mês ✓</div>'}
    </div>
    <div class="card">
      <h2>Parcelas em andamento</h2>
      ${parcelados.length ? parcelados.map(({r,pi})=>{
        const pct = pi.n && pi.total ? Math.round(pi.n/pi.total*100) : null;
        const restVal = pi.restantes!=null ? (pi.restantes+1)*r.valor : null;
        return `<div class="item" data-a="editar-rec" data-id="${r.id}"><div class="sp">
          <div class="row"><span class="t">${esc(r.descricao)}</span><span class="sp"></span><span class="small">${brl(r.valor)}/mês</span></div>
          <div class="small mut">${pi.n&&pi.total?`parcela ${pi.n} de ${pi.total} · `:''}${pi.fim!=null?`termina em ${shortIdx(pi.fim)}`:'sem fim definido'}${restVal!=null?` · resta ${brl(restVal)}`:''}</div>
          ${pct!=null?`<div class="pbar"><i style="width:${pct}%"></i></div>`:''}</div></div>`;}).join('')
        : '<div class="empty">Nenhum parcelamento.</div>'}
    </div>
  </div>
  <div class="card">
    <h2>Próximos 12 meses</h2>
    <div class="chartbox" style="height:260px"><canvas id="cProj"></canvas></div>
    <div class="small mut" style="margin-top:8px">Barras: entradas e saídas previstas. Linha: sobra. Conforme as parcelas terminam, a sobra sobe.</div>
  </div>
  ${S.res.length?`<div class="card" data-tab="guardado" style="cursor:pointer"><div class="row"><h2 class="sp" style="margin:0">Dinheiro guardado</h2><b class="in">${brl(totalGuardado())}</b></div>
    <div class="legend">${porBanco().map(([b,v])=>`<span><i style="background:${corBanco(b)}"></i>${esc(b)} ${brl(v)}</span>`).join('')}</div></div>`:''}
  ${S.metas.length?`<div class="card"><h2>Projetos</h2>${S.metas.map(cardMetaMini).join('')}</div>`:''}
  <div class="card"><h2>Todos os itens de ${labelIdx(M)}</h2>${it.length?it.map(i=>linhaItem(i)).join(''):'<div class="empty">Nada neste mês.</div>'}</div>`;
}
function cardMetaMini(m){ const g=guardadoMeta(m.id), p=Math.min(100,Math.round(g/m.valor_alvo*100));
  return `<div class="item" data-a="aporte" data-id="${m.id}"><div class="sp"><div class="row"><span class="t">${esc(m.nome)}</span><span class="sp"></span><span class="small">${brl(g)} / ${brl(m.valor_alvo)}</span></div>
  <div class="pbar"><i style="width:${p}%;background:${esc(m.cor||'#22c55e')}"></i></div></div></div>`; }

function desenharGraficos(){
  if (typeof Chart==='undefined') return;
  Chart.defaults.color='#9a9aab'; Chart.defaults.borderColor='#2a2a36'; Chart.defaults.font.family='-apple-system,Segoe UI,Roboto,sans-serif';
  const M=S.month, porCat={};
  itensMes(M).filter(i=>i.tipo==='despesa').forEach(i=>{ const k=i.grupo||i.cat; porCat[k]=(porCat[k]||0)+i.valor; });
  const ent = Object.entries(porCat).sort((a,b)=>b[1]-a[1]);
  const d = $('#cDonut');
  if (d && ent.length){
    S.charts.d = new Chart(d,{type:'doughnut',data:{labels:ent.map(e=>e[0]),datasets:[{data:ent.map(e=>e[1]),backgroundColor:ent.map((_,i)=>CORES[i%CORES.length]),borderWidth:0}]},
      options:{maintainAspectRatio:false,cutout:'68%',plugins:{legend:{display:false},tooltip:{callbacks:{label:c=>`${c.label}: ${brl(c.raw)}`}}}}});
    $('#lgDonut').innerHTML = ent.map((e,i)=>`<span><i style="background:${CORES[i%CORES.length]}"></i>${esc(e[0])} ${brl(e[1])}</span>`).join('');
  } else if (d) d.parentElement.innerHTML='<div class="empty">Sem gastos neste mês.</div>';
  const p = $('#cProj');
  if (p){
    const ms=[...Array(12)].map((_,i)=>M+i), ts=ms.map(totais);
    S.charts.p = new Chart(p,{data:{labels:ms.map(shortIdx),datasets:[
      {type:'line',label:'Sobra',data:ts.map(t=>t.sobra),borderColor:'#7c5cff',backgroundColor:'#7c5cff',tension:.3,pointRadius:3,order:0},
      {type:'bar',label:'Entradas',data:ts.map(t=>t.entradas),backgroundColor:'#22c55e99',borderRadius:5,order:1},
      {type:'bar',label:'Saídas',data:ts.map(t=>t.saidas),backgroundColor:'#ef444499',borderRadius:5,order:1}]},
      options:{maintainAspectRatio:false,interaction:{mode:'index',intersect:false},
        plugins:{legend:{labels:{boxWidth:10,boxHeight:10}},tooltip:{callbacks:{label:c=>`${c.dataset.label}: ${brl(c.raw)}`}}},
        scales:{y:{ticks:{callback:v=>'R$ '+Number(v).toLocaleString('pt-BR')}},x:{grid:{display:false}}}}});
  }
}

function vContas(){
  const grupos = [
    ['Receitas fixas', r=>r.tipo==='receita'],
    ['Gastos fixos', r=>r.tipo==='despesa' && r.natureza==='fixo'],
    ['Parcelamentos e faturas', r=>r.tipo==='despesa' && r.natureza==='parcelado']];
  const M=S.month;
  const linha = r => { const fim=recFim(r), pi=parcInfo(r,Math.max(M,idxOf(r.inicio))); const acabou = fim!=null && fim<M;
    const dia = r.regra_dia==='dia_util' ? `${r.dia||5}º dia útil` : (r.dia?`dia ${r.dia}`:'sem dia');
    return `<div class="item" data-a="editar-rec" data-id="${r.id}" style="${!r.ativo||acabou?'opacity:.45':''}"><div class="sp">
      <div class="t">${esc(r.descricao)}</div>
      <div class="small mut">${dia} · ${esc(r.categoria||'Outros')}${r.grupo?` · ${esc(r.grupo)}`:''}
      ${pi&&pi.n&&pi.total?` <span class="tag p">${pi.n}/${pi.total}</span>`:''}${fim!=null?` <span class="tag">até ${shortIdx(fim)}</span>`:''}${acabou?' <span class="tag w">encerrada</span>':''}${!r.ativo?' <span class="tag w">pausada</span>':''}</div>
      ${r.observacao?`<div class="small warn">${esc(r.observacao)}</div>`:''}</div>
      <div class="v ${r.tipo==='receita'?'in':'out'}">${brl(r.valor)}</div><button class="ed" data-a="editar-rec" data-id="${r.id}" aria-label="Editar ou excluir">✎</button></div>`; };
  return `<div class="top"><h1 class="sp">Contas do mês a mês</h1><button class="btn" data-a="nova-rec">+ Conta</button></div>
    <p class="small mut" style="margin-top:-6px">Tudo que se repete: salário, contas fixas, parcelas e faturas. Elas aparecem sozinhas em cada mês.</p>
    ${grupos.map(([t,f])=>{ const l=S.rec.filter(f); const tot=l.filter(r=>ocorre(r,M)).reduce((s,r)=>s+r.valor,0);
      return `<div class="card"><div class="row"><h2 class="sp">${t}</h2><span class="small mut">${shortIdx(M)}: ${brl(tot)}</span></div>${l.length?l.map(linha).join(''):'<div class="empty">Nada aqui ainda.</div>'}</div>`;}).join('')}`;
}

function vLanc(){
  const M=S.month; let l=itensMes(M).filter(i=>i.k==='lan');
  if (S.lanFiltro!=='todos') l=l.filter(i=>i.tipo===S.lanFiltro);
  const ent=l.filter(i=>i.tipo==='receita').reduce((s,i)=>s+i.valor,0), sai=l.filter(i=>i.tipo==='despesa').reduce((s,i)=>s+i.valor,0);
  return seletorMes() + `
    <div class="seg" style="margin-bottom:12px">${[['todos','Todos'],['despesa','Gastos'],['receita','Extras / vendas']].map(([k,t])=>`<button class="${S.lanFiltro===k?'on':''}" data-a="filtro" data-v="${k}">${t}</button>`).join('')}</div>
    <div class="card"><div class="row"><span class="small mut sp">Avulsos do mês</span><span class="in small">+ ${brl(ent)}</span><span class="out small">− ${brl(sai)}</span></div>
    ${l.length? l.map(i=>linhaItem(i)).join('') : '<div class="empty">Nenhum lançamento avulso neste mês.<br>Use o + para registrar um gasto do dia a dia, uma venda ou um serviço extra.</div>'}</div>`;
}

function vMetas(){
  return `<div class="top"><h1 class="sp">Projetos futuros</h1><button class="btn" data-a="nova-meta">+ Projeto</button></div>
  ${S.metas.length? S.metas.map(m=>{ const g=guardadoMeta(m.id), falta=Math.max(0,m.valor_alvo-g), p=Math.min(100,Math.round(g/m.valor_alvo*100));
    let porMes=''; if(m.prazo && falta>0){ const meses=Math.max(1, idxOf(m.prazo)-(now.getFullYear()*12+now.getMonth())); porMes=`Para chegar até ${fmtDia(parseDate(m.prazo))}/${m.prazo.slice(0,4)}: guarde <b>${brl(falta/meses)}</b>/mês (${meses} ${meses>1?'meses':'mês'})`; }
    return `<div class="card"><div class="row"><h1 class="sp" style="font-size:17px">${esc(m.nome)}</h1><button class="btn sec" data-a="editar-meta" data-id="${m.id}">Editar</button></div>
      <div class="row" style="margin-top:8px"><b style="font-size:22px">${brl(g)}</b><span class="mut">de ${brl(m.valor_alvo)}</span><span class="sp"></span><b>${p}%</b></div>
      <div class="pbar" style="height:10px"><i style="width:${p}%;background:${esc(m.cor||'#22c55e')}"></i></div>
      <div class="small mut" style="margin-top:8px">${falta>0?`Faltam ${brl(falta)}. `:'Meta atingida! 🎉 '}${porMes}</div>
      <div class="row" style="margin-top:12px"><button class="btn full" data-a="aporte" data-id="${m.id}">Guardar / retirar</button></div></div>`;}).join('')
  : '<div class="card empty">Cadastre seus objetivos: reserva de emergência, trocar de moto, viagem, curso, concurso... O app mostra quanto guardar por mês para chegar lá.</div>'}`;
}

function vGuardado(){
  const tot=totalGuardado(), pb=porBanco();
  const grupos={}; S.res.forEach(r=>{ (grupos[r.banco] ||= []).push(r); });
  return `<div class="top"><h1 class="sp">Dinheiro guardado</h1><button class="btn" data-a="nova-res">+ Reserva</button></div>
  <div class="card hero"><div class="mut small">Total guardado</div><div class="big in">${brl(tot)}</div>
    ${pb.length?`<div class="bar" style="display:flex">${pb.filter(x=>x[1]>0).map(([b,v])=>`<i style="width:${tot>0?v/tot*100:0}%;background:${corBanco(b)}"></i>`).join('')}</div>
    <div class="legend">${pb.map(([b,v])=>`<span><i style="background:${corBanco(b)}"></i>${esc(b)} <b>${brl(v)}</b></span>`).join('')}</div>`:''}</div>
  ${S.res.length? Object.entries(grupos).map(([b,lista])=>`<div class="card" style="border-left:4px solid ${corBanco(b)}">
      <div class="row"><h2 class="sp" style="margin:0">${esc(b)}</h2><b>${brl(lista.reduce((s,r)=>s+saldoRes(r.id),0))}</b></div>
      ${lista.map(r=>`<div class="item" data-a="editar-res" data-id="${r.id}" style="flex-wrap:wrap">
        <div class="sp"><div class="t">${esc(r.nome)}</div>${r.observacao?`<div class="small mut">${esc(r.observacao)}</div>`:''}</div>
        <div class="v in">${brl(saldoRes(r.id))}</div><button class="ed" data-a="editar-res" data-id="${r.id}" aria-label="Editar ou excluir">✎</button>
        <div class="row" style="width:100%;gap:8px">
          <button class="btn sec" style="flex:1;padding:8px" data-a="mov-res" data-t="deposito" data-id="${r.id}">+ Guardar</button>
          <button class="btn sec" style="flex:1;padding:8px" data-a="mov-res" data-t="retirada" data-id="${r.id}">− Retirar</button>
          <button class="btn sec" style="flex:1;padding:8px" data-a="mov-res" data-t="ajuste" data-id="${r.id}">Ajustar</button></div></div>`).join('')}
    </div>`).join('')
  : '<div class="card empty">Cadastre onde está o seu dinheiro: conta do Banco do Brasil, caixinha do Nubank, saldo no Mercado Pago… Use "+ Reserva".</div>'}
  <p class="small mut" style="text-align:center">"Guardar" e "Retirar" contam no mês (reduzem ou aumentam o que fica livre). "Ajustar" só corrige o saldo, sem contar como gasto.</p>`;
}

function formReserva(r={}){
  const novo=!r.id, bancos=Object.keys(BANCOS);
  const outro = r.banco && !bancos.includes(r.banco);
  const hist = novo?[]:S.rmov.filter(x=>x.reserva_id===r.id).sort((a,b)=>(b.data+b.created_at).localeCompare(a.data+a.created_at)).slice(0,12);
  const nomeTipo={deposito:'Guardou',retirada:'Retirou',ajuste:'Ajuste'};
  const m = modal(`<div class="row"><h1 class="sp">${novo?'Nova reserva':'Editar reserva'}</h1><button class="mbtn" data-close>✕</button></div>
    <label>Banco</label><div class="seg" id="rbB">${bancos.map(b=>`<button type="button" data-v="${b}" class="${(r.banco||bancos[0])===b?'on':''}">${b}</button>`).join('')}<button type="button" data-v="outro" class="${outro?'on':''}">Outro</button></div>
    <input class="inp" id="rbO" style="margin-top:8px;display:${outro?'block':'none'}" placeholder="Nome do banco" value="${outro?esc(r.banco):''}">
    <label>Nome</label><input class="inp" id="rbN" value="${esc(r.nome||'')}" placeholder="ex: Caixinha, Conta corrente, Reserva de emergência">
    ${novo?`<label>Quanto tem hoje (R$)</label><input class="inp" id="rbS" inputmode="decimal" placeholder="0,00">`:''}
    <label>Observação (opcional)</label><input class="inp" id="rbObs" value="${esc(r.observacao||'')}" placeholder="ex: rende 100% CDI">
    <div class="row" style="margin-top:16px">${novo?'':'<button class="btn red" id="rbDel">Excluir</button>'}<span class="sp"></span><button class="btn" id="rbOk">Salvar</button></div>
    ${hist.length?`<h2 style="margin-top:18px">Movimentações</h2>${hist.map(x=>`<div class="item"><div class="sp"><div class="small">${nomeTipo[x.tipo]}${x.nota?' · '+esc(x.nota):''}</div><div class="small mut">${x.data.split('-').reverse().join('/')}</div></div><span class="${x.valor>=0?'in':'out'}">${x.valor>=0?'+':'−'} ${brl(Math.abs(x.valor))}</span><button class="chk" data-delmov="${x.id}" title="Apagar">✕</button></div>`).join('')}`:''}`);
  let banco = outro ? 'outro' : (r.banco||bancos[0]);
  m.querySelector('[data-close]').onclick=()=>fecharModal();
  m.querySelector('#rbB').onclick=e=>{ const b=e.target.closest('button'); if(!b) return; banco=b.dataset.v; m.querySelectorAll('#rbB button').forEach(x=>x.classList.toggle('on',x===b)); m.querySelector('#rbO').style.display=banco==='outro'?'block':'none'; };
  m.querySelectorAll('[data-delmov]').forEach(btn=>btn.onclick=async()=>{ if(!confirm('Apagar esta movimentação?')) return;
    try{ await DB.remove('reservas_mov', btn.dataset.delmov); S.rmov=S.rmov.filter(x=>x.id!==btn.dataset.delmov); fecharModal(); render(); }catch(e){erro(e);} });
  m.querySelector('#rbOk').onclick=async()=>{
    const b = banco==='outro' ? m.querySelector('#rbO').value.trim() : banco;
    const row={nome:m.querySelector('#rbN').value.trim()||b, banco:b, observacao:m.querySelector('#rbObs').value.trim()||null};
    if(!b) return toast('Informe o banco');
    try{
      if(novo){ const nr=N(await DB.insert('reservas',row)); S.res.push(nr);
        const s=num(m.querySelector('#rbS').value); if(s) S.rmov.push(N(await DB.insert('reservas_mov',{reserva_id:nr.id,tipo:'ajuste',valor:s,data:todayISO(),nota:'Saldo inicial'}))); }
      else Object.assign(r, N(await DB.update('reservas', r.id, row)));
      fecharModal(); render(); toast('Salvo ✓');
    }catch(e){erro(e);}
  };
  m.querySelector('#rbDel')?.addEventListener('click',async()=>{ if(!confirm('Excluir esta reserva e o histórico dela?')) return;
    try{ await DB.remove('reservas', r.id); S.res=S.res.filter(x=>x.id!==r.id); S.rmov=S.rmov.filter(x=>x.reserva_id!==r.id); fecharModal(); render(); }catch(e){erro(e);} });
}

function formMovRes(id, tipo){
  const r=S.res.find(x=>x.id===id), saldo=saldoRes(id);
  const tit={deposito:'Guardar dinheiro',retirada:'Retirar dinheiro',ajuste:'Ajustar saldo'}[tipo];
  const m = modal(`<div class="row"><h1 class="sp">${tit}</h1><button class="mbtn" data-close>✕</button></div>
    <p class="mut small">${esc(r.banco)} · ${esc(r.nome)} · saldo atual <b>${brl(saldo)}</b></p>
    <div class="two-col"><div><label>${tipo==='ajuste'?'Saldo correto hoje (R$)':'Valor (R$)'}</label><input class="inp" id="mvV" inputmode="decimal" placeholder="0,00" value="${tipo==='ajuste'?String(saldo).replace('.',','):''}"></div>
    <div><label>Data</label><input class="inp" type="date" id="mvD" value="${todayISO()}"></div></div>
    <label>Nota (opcional)</label><input class="inp" id="mvN" placeholder="${tipo==='retirada'?'ex: conserto da moto':'ex: sobra do mês'}">
    ${tipo==='ajuste'?'<p class="small mut">Use quando o saldo do banco estiver diferente (rendimento, por exemplo). Não conta como gasto nem como guardado no mês.</p>':''}
    <button class="btn full" style="margin-top:14px" id="mvOk">${tit}</button>`);
  m.querySelector('[data-close]').onclick=()=>fecharModal();
  setTimeout(()=>m.querySelector('#mvV').focus(),50);
  m.querySelector('#mvOk').onclick=async()=>{
    let v=num(m.querySelector('#mvV').value);
    if (tipo==='ajuste') v=Math.round((v-saldo)*100)/100; else { if(!v) return toast('Informe o valor'); if(tipo==='retirada') v=-v; }
    if (tipo==='ajuste' && !v) { fecharModal(); return; }
    try{ S.rmov.push(N(await DB.insert('reservas_mov',{reserva_id:id,tipo,valor:v,data:m.querySelector('#mvD').value||todayISO(),nota:m.querySelector('#mvN').value.trim()||null})));
      fecharModal(); render(); toast('Registrado ✓'); }catch(e){erro(e);}
  };
}

function vMais(){
  return `<h1 style="margin-bottom:14px">Mais</h1>
  <div class="card"><h2>Exportar</h2><p class="small mut">Baixa uma planilha Excel com o mês atual, as contas, os lançamentos, a projeção de 12 meses e os projetos.</p>
    <button class="btn full" data-a="excel">Baixar planilha Excel (.xlsx)</button></div>
  <div class="card"><h2>Conta</h2>
    <p class="small mut">${S.mode==='demo'?'Modo demonstração (dados só neste aparelho).':`Conectado como <b>${esc(S.user?.email||'')}</b>. Os dados sincronizam entre celular e computador.`}</p>
    ${S.mode==='demo'?'<button class="btn full" data-a="sair-demo">Conectar ao Supabase</button>':'<button class="btn sec full" data-a="sair">Sair</button>'}</div>
  <div class="card"><h2>Dados</h2>
    <p class="small mut">Para configurar tudo de novo: apaga contas, lançamentos, projetos e saldos. Não dá para desfazer.</p>
    <button class="btn red full" data-a="apagar-tudo">Começar do zero (apagar tudo)</button></div>
  <p class="small mut" style="text-align:center">Salário calculado no 5º dia útil (fins de semana e feriados nacionais não contam).</p>`;
}

/* ---------- modais / formulários ---------- */
let ignorarPop=false;
function modal(html){
  const m=document.createElement('div'); m.className='modal'; m.innerHTML=`<div class="sheet">${html}</div>`;
  m.addEventListener('click',e=>{ if(e.target===m) fecharModal(); });
  if (!(history.state && history.state.modal)) history.pushState({...(history.state||{}), tab:S.tab, modal:1}, '');
  document.body.appendChild(m); return m;
}
function fecharModal(porVoltar){
  document.querySelectorAll('.modal').forEach(m=>m.remove());
  if (!porVoltar) setTimeout(()=>{ if(!document.querySelector('.modal') && history.state && history.state.modal){ ignorarPop=true; history.back(); } },0);
}
function irPara(tab){ if(tab===S.tab) return; S.tab=tab; history.pushState({tab}, ''); render(); scrollTo(0,0); }
function voltar(){ if (history.state && history.state.tab && history.length>1 && S.tab!=='home') history.back(); else { S.tab='home'; history.replaceState({tab:'home'},''); render(); } }
addEventListener('popstate', e=>{
  if (ignorarPop){ ignorarPop=false; return; }
  if (document.querySelector('.modal')){ fecharModal(true); return; }
  const st=e.state||{}; S.tab=st.tab||'home'; render(); scrollTo(0,0);
});
const dl = `<datalist id="cats">${CATEGORIAS.map(c=>`<option value="${c}">`).join('')}</datalist>`;

function formLanc(l={}){
  const novo=!l.id, tipo=l.tipo||'despesa';
  const m = modal(`<div class="row"><h1 class="sp">${novo?'Novo lançamento':'Editar lançamento'}</h1><button class="mbtn" data-close>✕</button></div>
    <div class="seg" style="margin-top:12px" id="fTipo"><button type="button" data-v="despesa" class="${tipo==='despesa'?'on':''}">Gasto</button><button type="button" data-v="receita" class="${tipo==='receita'?'on':''}">Entrada extra / venda</button></div>
    <label>Descrição</label><input class="inp" id="fDesc" value="${esc(l.descricao||'')}" placeholder="ex: mercado, venda de skin, serviço">
    <div class="two-col"><div><label>Valor (R$)</label><input class="inp" id="fVal" inputmode="decimal" value="${l.valor!=null?String(l.valor).replace('.',','):''}" placeholder="0,00"></div>
    <div><label>Data</label><input class="inp" type="date" id="fData" value="${l.data||(idxOf(todayISO())===S.month?todayISO():dateOfIdx(S.month))}"></div></div>
    <div class="two-col"><div><label>Categoria</label><input class="inp" id="fCat" list="cats" value="${esc(l.categoria||'')}" placeholder="escolha ou digite"></div>
    <div><label>Forma</label><select class="inp" id="fForma">${['Pix','Dinheiro','Débito','Crédito','Boleto','Outro'].map(f=>`<option ${l.forma===f?'selected':''}>${f}</option>`).join('')}</select></div></div>
    <label style="display:flex;gap:8px;align-items:center;color:var(--txt)"><input type="checkbox" id="fPago" ${l.pago!==false?'checked':''}> <span id="fPagoT">${tipo==='receita'?'Já recebi':'Já paguei'}</span></label>
    ${dl}
    <div class="row" style="margin-top:16px">${novo?'':'<button class="btn red" id="fDel">Excluir</button>'}<span class="sp"></span><button class="btn" id="fSave">Salvar</button></div>
    ${novo?'<p class="small mut" style="text-align:center;margin-bottom:0">Conta que se repete todo mês? <a href="#" id="fRec" style="color:#a78bfa">Cadastre como conta fixa/parcelada</a></p>':''}`);
  let t=tipo;
  m.querySelector('#fTipo').onclick=e=>{ const b=e.target.closest('button'); if(!b) return; t=b.dataset.v; m.querySelectorAll('#fTipo button').forEach(x=>x.classList.toggle('on',x===b)); m.querySelector('#fPagoT').textContent=t==='receita'?'Já recebi':'Já paguei'; };
  m.querySelector('[data-close]').onclick=()=>fecharModal();
  m.querySelector('#fRec')?.addEventListener('click',e=>{e.preventDefault();fecharModal();formRec({tipo:t});});
  m.querySelector('#fSave').onclick=async()=>{
    const row={tipo:t, descricao:m.querySelector('#fDesc').value.trim(), valor:num(m.querySelector('#fVal').value), data:m.querySelector('#fData').value,
      categoria:m.querySelector('#fCat').value.trim()||null, forma:m.querySelector('#fForma').value, pago:m.querySelector('#fPago').checked};
    if(!row.descricao||!row.valor||!row.data) return toast('Preencha descrição, valor e data');
    try{ if(novo) S.lan.push(N(await DB.insert('lancamentos',row))); else Object.assign(l, N(await DB.update('lancamentos',l.id,row)));
      fecharModal(); render(); toast('Salvo ✓'); }catch(e){erro(e);} };
  m.querySelector('#fDel')?.addEventListener('click',async()=>{ if(!confirm('Excluir este lançamento?')) return;
    try{ await DB.remove('lancamentos',l.id); S.lan=S.lan.filter(x=>x.id!==l.id); fecharModal(); render(); }catch(e){erro(e);} });
  setTimeout(()=>m.querySelector('#fDesc').focus(),50);
}

function formRec(r={}){
  const novo=!r.id; const tipo=r.tipo||'despesa', nat=r.natureza||'fixo';
  const m = modal(`<div class="row"><h1 class="sp">${novo?'Nova conta':'Editar conta'}</h1><button class="mbtn" data-close>✕</button></div>
    <div class="seg" style="margin-top:12px" id="rTipo"><button type="button" data-v="despesa" class="${tipo==='despesa'?'on':''}">Despesa</button><button type="button" data-v="receita" class="${tipo==='receita'?'on':''}">Receita</button></div>
    <div class="seg" style="margin-top:8px" id="rNat"><button type="button" data-v="fixo" class="${nat==='fixo'?'on':''}">Fixa (todo mês)</button><button type="button" data-v="parcelado" class="${nat==='parcelado'?'on':''}">Parcelada / fatura</button></div>
    <label>Descrição</label><input class="inp" id="rDesc" value="${esc(r.descricao||'')}" placeholder="ex: consórcio moto">
    <div class="two-col"><div><label>Valor por mês (R$)</label><input class="inp" id="rVal" inputmode="decimal" value="${r.valor!=null?String(r.valor).replace('.',','):''}"></div>
    <div><label>Categoria</label><input class="inp" id="rCat" list="cats" value="${esc(r.categoria||'')}"></div></div>
    <div class="two-col"><div><label>Vencimento</label><select class="inp" id="rRegra"><option value="dia_fixo" ${r.regra_dia!=='dia_util'?'selected':''}>Dia do mês</option><option value="dia_util" ${r.regra_dia==='dia_util'?'selected':''}>Nº dia útil</option></select></div>
    <div><label>Dia</label><input class="inp" id="rDia" type="number" min="1" max="31" value="${r.dia??''}" placeholder="ex: 10"></div></div>
    <div class="two-col"><div><label>Grupo (opcional)</label><input class="inp" id="rGrupo" value="${esc(r.grupo||'')}" placeholder="ex: Moto, Faturas"></div>
    <div><label>Começa em</label><input class="inp" type="month" id="rIni" value="${r.inicio?r.inicio.slice(0,7):monthInputOfIdx(S.month)}"></div></div>
    <div id="rParc" style="display:${nat==='parcelado'?'block':'none'}">
      <div class="two-col"><div><label>Nº da parcela nesse mês</label><input class="inp" id="rPI" type="number" min="1" value="${r.parcela_inicial??''}" placeholder="ex: 6"></div>
      <div><label>Total de parcelas</label><input class="inp" id="rTot" type="number" min="1" value="${r.total_parcelas??''}" placeholder="ex: 60"></div></div>
      <p class="small mut" style="margin:6px 0 0">Não sabe o total? Deixe em branco e preencha só "Termina em".</p></div>
    <label>Termina em <span class="small">(opcional${nat==='parcelado'?'; calculado pelo total se vazio':''})</span></label><input class="inp" type="month" id="rFim" value="${r.fim?r.fim.slice(0,7):''}">
    <label>Observação</label><input class="inp" id="rObs" value="${esc(r.observacao||'')}">
    <label style="display:flex;gap:8px;align-items:center;color:var(--txt)"><input type="checkbox" id="rAtivo" ${r.ativo!==false?'checked':''}> Ativa</label>
    ${dl}
    <div class="row" style="margin-top:16px">${novo?'':'<button class="btn red" id="rDel">Excluir</button>'}<span class="sp"></span><button class="btn" id="rSave">Salvar</button></div>
    ${novo?'':`<div class="row" style="margin-top:10px">${nat==='parcelado'?'<button class="btn sec" style="flex:1" id="rAnt">Antecipar parcelas</button>':''}<button class="btn sec" style="flex:1" id="rNV">Novo valor a partir de ${shortIdx(S.month)}</button></div>`}`);
  let t=tipo, n=nat;
  m.querySelector('[data-close]').onclick=()=>fecharModal();
  m.querySelector('#rAnt')?.addEventListener('click',()=>{fecharModal();formAntecipar(r);});
  m.querySelector('#rNV')?.addEventListener('click',()=>{fecharModal();formNovoValor(r);});
  const seg=(id,cb)=>m.querySelector(id).onclick=e=>{const b=e.target.closest('button'); if(!b) return; m.querySelectorAll(id+' button').forEach(x=>x.classList.toggle('on',x===b)); cb(b.dataset.v);};
  seg('#rTipo',v=>t=v); seg('#rNat',v=>{n=v; m.querySelector('#rParc').style.display=v==='parcelado'?'block':'none';});
  m.querySelector('#rSave').onclick=async()=>{
    const ini=m.querySelector('#rIni').value, fim=m.querySelector('#rFim').value, pi=parseInt(m.querySelector('#rPI').value), tot=parseInt(m.querySelector('#rTot').value), dia=parseInt(m.querySelector('#rDia').value);
    const row={tipo:t, natureza:n, descricao:m.querySelector('#rDesc').value.trim(), valor:num(m.querySelector('#rVal').value), categoria:m.querySelector('#rCat').value.trim()||null,
      grupo:m.querySelector('#rGrupo').value.trim()||null, regra_dia:m.querySelector('#rRegra').value, dia:isNaN(dia)?null:dia, inicio:ini?ini+'-01':null,
      fim:fim?fim+'-01':null, parcela_inicial:n==='parcelado'&&!isNaN(pi)?pi:null, total_parcelas:n==='parcelado'&&!isNaN(tot)?tot:null,
      observacao:m.querySelector('#rObs').value.trim()||null, ativo:m.querySelector('#rAtivo').checked};
    if(!row.descricao||!row.inicio) return toast('Preencha descrição e mês de início');
    if(row.total_parcelas && !row.fim) row.parcela_inicial ||= 1;
    try{ if(novo) S.rec.push(N(await DB.insert('recorrencias',row))); else Object.assign(r, N(await DB.update('recorrencias',r.id,row)));
      fecharModal(); render(); toast('Salvo ✓'); }catch(e){erro(e);} };
  m.querySelector('#rDel')?.addEventListener('click',async()=>{ if(!confirm('Excluir esta conta e o histórico de pagamentos dela?')) return;
    try{ await DB.remove('recorrencias',r.id); S.rec=S.rec.filter(x=>x.id!==r.id); S.pag=S.pag.filter(x=>x.recorrencia_id!==r.id); fecharModal(); render(); }catch(e){erro(e);} });
}

function abrirItemRec(id){
  const r=S.rec.find(x=>x.id===id), M=S.month, i=itensMes(M).find(x=>x.k==='rec'&&x.id===id); if(!i) return formRec(r);
  const ver = r.tipo==='receita'?'recebido':'pago';
  const m = modal(`<div class="row"><h1 class="sp">${esc(r.descricao)}</h1><button class="mbtn" data-close>✕</button></div>
    <p class="mut small">${labelIdx(M)}${i.data?` · vence ${fmtDia(i.data)}`:''}${i.parc&&i.parc.n&&i.parc.total?` · parcela ${i.parc.n}/${i.parc.total}`:''}</p>
    <label>Valor neste mês (R$)</label><input class="inp" id="pVal" inputmode="decimal" value="${String(i.valor).replace('.',',')}">
    <p class="small mut">Mude aqui se este mês veio diferente (só afeta este mês).</p>
    <div class="row" style="margin-top:14px">
      ${i.pago?`<button class="btn red" id="pUn">Desmarcar ${ver}</button>`:''}<span class="sp"></span>
      <button class="btn" id="pOk">${i.pago?'Atualizar valor':'Marcar como '+ver}</button></div>
    ${r.natureza==='parcelado'?'<button class="btn sec full" style="margin-top:10px" id="pAnt">Antecipar parcelas</button>':''}
    <button class="btn sec full" style="margin-top:10px" id="pNV">Mudar o valor a partir deste mês</button>
    <div class="row" style="margin-top:10px"><button class="btn sec" style="flex:1" id="pEdit">✎ Editar a conta</button><button class="btn red" style="flex:1" id="pDel">🗑 Excluir a conta</button></div>`);
  m.querySelector('[data-close]').onclick=()=>fecharModal();
  m.querySelector('#pEdit').onclick=()=>{fecharModal();formRec(r);};
  m.querySelector('#pAnt')?.addEventListener('click',()=>{fecharModal();formAntecipar(r);});
  m.querySelector('#pNV').onclick=()=>{fecharModal();formNovoValor(r);};
  m.querySelector('#pDel').onclick=async()=>{ if(!confirm(`Excluir "${r.descricao}" de todos os meses?`)) return;
    try{ await DB.remove('recorrencias',r.id); S.rec=S.rec.filter(x=>x.id!==r.id); S.pag=S.pag.filter(x=>x.recorrencia_id!==r.id); fecharModal(); render(); toast('Excluída'); }catch(e){erro(e);} };
  m.querySelector('#pOk').onclick=async()=>{ const v=num(m.querySelector('#pVal').value);
    try{ if(i.p) Object.assign(i.p, N(await DB.update('pagamentos',i.p.id,{valor:v})));
         else S.pag.push(N(await DB.insert('pagamentos',{recorrencia_id:r.id, mes:dateOfIdx(M), valor:v, pago_em:todayISO()})));
         fecharModal(); render(); }catch(e){erro(e);} };
  m.querySelector('#pUn')?.addEventListener('click',async()=>{ try{ await DB.remove('pagamentos',i.p.id); S.pag=S.pag.filter(x=>x.id!==i.p.id); fecharModal(); render(); }catch(e){erro(e);} });
}

/* Antecipar: paga N parcelas do fim agora; a conta passa a terminar N meses antes */
function formAntecipar(r){
  const M=S.month, e=recFim(r);
  if (e===null) return toast('Informe o total de parcelas ou o mês final da conta primeiro');
  const base=Math.max(M, idxOf(r.inicio)), disp=e-base; // parcelas depois do mês atual
  if (disp<1) return toast('Não há parcelas futuras para antecipar');
  const m = modal(`<div class="row"><h1 class="sp">Antecipar parcelas</h1><button class="mbtn" data-close>✕</button></div>
    <p class="mut small">${esc(r.descricao)} · ${brl(r.valor)}/mês · hoje termina em <b>${shortIdx(e)}</b> · ${disp} parcela(s) depois de ${shortIdx(base)}</p>
    <div class="two-col"><div><label>Quantas parcelas</label><input class="inp" id="aN" type="number" min="1" max="${disp}" value="1"></div>
    <div><label>Valor pago (R$)</label><input class="inp" id="aV" inputmode="decimal" value="${String(r.valor).replace('.',',')}"></div></div>
    <p class="small mut" style="margin:6px 0 0">Se teve desconto, coloque o valor que realmente pagou.</p>
    <label>Data do pagamento</label><input class="inp" type="date" id="aD" value="${todayISO()}">
    <label style="display:flex;gap:8px;align-items:center;color:var(--txt)"><input type="checkbox" id="aL" checked> Lançar como gasto na data do pagamento</label>
    <p class="small" id="aRes" style="margin-top:12px"></p>
    <button class="btn full" style="margin-top:8px" id="aOk">Confirmar antecipação</button>`);
  const nEl=m.querySelector('#aN'), vEl=m.querySelector('#aV');
  const upd=()=>{ const n=Math.max(1,Math.min(disp,parseInt(nEl.value)||1)); m.querySelector('#aRes').innerHTML=`Depois disso a conta passa a terminar em <b class="in">${shortIdx(e-n)}</b>.`; };
  nEl.oninput=()=>{ const n=Math.max(1,Math.min(disp,parseInt(nEl.value)||1)); vEl.value=String(Math.round(n*r.valor*100)/100).replace('.',','); upd(); }; upd();
  m.querySelector('[data-close]').onclick=()=>fecharModal();
  m.querySelector('#aOk').onclick=async()=>{
    const n=Math.max(1,Math.min(disp,parseInt(nEl.value)||1)), v=num(vEl.value), d=m.querySelector('#aD').value||todayISO();
    const obs=`Antecipou ${n} parcela(s) em ${d.split('-').reverse().join('/')} (${brl(v)})`;
    try{
      Object.assign(r, N(await DB.update('recorrencias', r.id, {fim:dateOfIdx(e-n), observacao: r.observacao ? r.observacao+' · '+obs : obs})));
      if (m.querySelector('#aL').checked) S.lan.push(N(await DB.insert('lancamentos',{tipo:'despesa', descricao:`Antecipação: ${r.descricao} (${n}x)`, categoria:r.categoria, valor:v, data:d, forma:'Pix', pago:true})));
      fecharModal(); render(); toast('Antecipação registrada ✓');
    }catch(err){erro(err);}
  };
}

/* Novo valor a partir do mês aberto (o histórico anterior fica com o valor antigo) */
function formNovoValor(r){
  const M=Math.max(S.month, idxOf(r.inicio));
  const m = modal(`<div class="row"><h1 class="sp">Novo valor</h1><button class="mbtn" data-close>✕</button></div>
    <p class="mut small">${esc(r.descricao)} · valor atual ${brl(r.valor)}</p>
    <label>Novo valor por mês (R$)</label><input class="inp" id="nV" inputmode="decimal" value="${String(r.valor).replace('.',',')}">
    <label>Vale a partir de</label><input class="inp" type="month" id="nM" value="${monthInputOfIdx(M)}">
    <p class="small mut">Os meses anteriores continuam com o valor antigo.</p>
    <button class="btn full" style="margin-top:8px" id="nOk">Salvar novo valor</button>`);
  m.querySelector('[data-close]').onclick=()=>fecharModal();
  m.querySelector('#nOk').onclick=async()=>{
    const v=num(m.querySelector('#nV').value), mv=m.querySelector('#nM').value; if(!v||!mv) return toast('Preencha valor e mês');
    const A=idxOf(mv+'-01'), e=recFim(r);
    try{
      if (A<=idxOf(r.inicio)) { Object.assign(r, N(await DB.update('recorrencias', r.id, {valor:v}))); }
      else {
        if (e!==null && A>e) return toast('Essa conta já terá terminado nesse mês');
        const pi=parcInfo(r,A);
        const {id,created_at,user_id,...base}=r;
        const nova={...base, valor:v, inicio:dateOfIdx(A), parcela_inicial: pi&&pi.n ? pi.n : base.parcela_inicial, fim: e!==null ? dateOfIdx(e) : null};
        Object.assign(r, N(await DB.update('recorrencias', r.id, {fim:dateOfIdx(A-1)})));
        const nr=N(await DB.insert('recorrencias', nova)); S.rec.push(nr);
        for (const p of S.pag.filter(p=>p.recorrencia_id===r.id && idxOf(p.mes)>=A)) Object.assign(p, N(await DB.update('pagamentos', p.id, {recorrencia_id:nr.id})));
      }
      fecharModal(); render(); toast('Valor atualizado ✓');
    }catch(err){erro(err);}
  };
}

async function toggle(k,id){
  try{
    if(k==='lan'){ const l=S.lan.find(x=>x.id===id); Object.assign(l, N(await DB.update('lancamentos',id,{pago:!l.pago}))); }
    else { const M=S.month, p=S.pag.find(x=>x.recorrencia_id===id && idxOf(x.mes)===M);
      if(p){ await DB.remove('pagamentos',p.id); S.pag=S.pag.filter(x=>x.id!==p.id); }
      else { const r=S.rec.find(x=>x.id===id); S.pag.push(N(await DB.insert('pagamentos',{recorrencia_id:id, mes:dateOfIdx(M), valor:r.valor, pago_em:todayISO()}))); } }
    render();
  }catch(e){erro(e);}
}

function formMeta(mt={}){
  const novo=!mt.id;
  const m = modal(`<div class="row"><h1 class="sp">${novo?'Novo projeto':'Editar projeto'}</h1><button class="mbtn" data-close>✕</button></div>
    <label>Nome</label><input class="inp" id="mNome" value="${esc(mt.nome||'')}" placeholder="ex: Reserva de emergência">
    <div class="two-col"><div><label>Valor do objetivo (R$)</label><input class="inp" id="mAlvo" inputmode="decimal" value="${mt.valor_alvo!=null?String(mt.valor_alvo).replace('.',','):''}"></div>
    <div><label>Prazo (opcional)</label><input class="inp" type="date" id="mPrazo" value="${mt.prazo||''}"></div></div>
    <label>Cor</label><div class="row">${CORES.slice(0,8).map(c=>`<button type="button" class="chk" data-cor="${c}" style="background:${c};border-color:${(mt.cor||'#22c55e')===c?'#fff':c}"></button>`).join('')}</div>
    <div class="row" style="margin-top:16px">${novo?'':'<button class="btn red" id="mDel">Excluir</button>'}<span class="sp"></span><button class="btn" id="mSave">Salvar</button></div>`);
  let cor=mt.cor||'#22c55e';
  m.querySelector('[data-close]').onclick=()=>fecharModal();
  m.querySelectorAll('[data-cor]').forEach(b=>b.onclick=()=>{cor=b.dataset.cor; m.querySelectorAll('[data-cor]').forEach(x=>x.style.borderColor=x.dataset.cor===cor?'#fff':x.dataset.cor);});
  m.querySelector('#mSave').onclick=async()=>{ const row={nome:m.querySelector('#mNome').value.trim(), valor_alvo:num(m.querySelector('#mAlvo').value), prazo:m.querySelector('#mPrazo').value||null, cor};
    if(!row.nome||!row.valor_alvo) return toast('Preencha nome e valor');
    try{ if(novo) S.metas.push(N(await DB.insert('metas',row))); else Object.assign(mt, N(await DB.update('metas',mt.id,row))); fecharModal(); render(); }catch(e){erro(e);} };
  m.querySelector('#mDel')?.addEventListener('click',async()=>{ if(!confirm('Excluir este projeto?')) return;
    try{ await DB.remove('metas',mt.id); S.metas=S.metas.filter(x=>x.id!==mt.id); S.apo=S.apo.filter(x=>x.meta_id!==mt.id); fecharModal(); render(); }catch(e){erro(e);} });
}
function formAporte(id){
  const mt=S.metas.find(x=>x.id===id); const hist=S.apo.filter(a=>a.meta_id===id).sort((a,b)=>b.data.localeCompare(a.data)).slice(0,8);
  const m = modal(`<div class="row"><h1 class="sp">${esc(mt.nome)}</h1><button class="mbtn" data-close>✕</button></div>
    <p class="mut small">Guardado: ${brl(guardadoMeta(id))} de ${brl(mt.valor_alvo)}</p>
    <div class="two-col"><div><label>Valor (R$)</label><input class="inp" id="aVal" inputmode="decimal" placeholder="0,00"></div><div><label>Data</label><input class="inp" type="date" id="aData" value="${todayISO()}"></div></div>
    <div class="row" style="margin-top:14px"><button class="btn red" id="aOut">Retirar</button><span class="sp"></span><button class="btn" id="aIn">Guardar</button></div>
    ${hist.length?`<h2 style="margin-top:18px">Últimos movimentos</h2>${hist.map(a=>`<div class="item"><span class="sp small">${fmtDia(parseDate(a.data))}/${a.data.slice(0,4)}</span><span class="${a.valor>=0?'in':'out'}">${brl(a.valor)}</span></div>`).join('')}`:''}`);
  m.querySelector('[data-close]').onclick=()=>fecharModal();
  const go=async s=>{ const v=num(m.querySelector('#aVal').value); if(!v) return toast('Informe o valor');
    try{ S.apo.push(N(await DB.insert('aportes',{meta_id:id, valor:s*v, data:m.querySelector('#aData').value||todayISO()}))); fecharModal(); render(); toast('Registrado ✓'); }catch(e){erro(e);} };
  m.querySelector('#aIn').onclick=()=>go(1); m.querySelector('#aOut').onclick=()=>go(-1);
}

/* ---------- dados iniciais (da anotação) ---------- */
const SEED_REC = [
  {tipo:'receita',natureza:'fixo',descricao:'Salário Prefeitura',categoria:'Salário',valor:2880,regra_dia:'dia_util',dia:5,inicio:'2026-12-01'},
  {tipo:'despesa',natureza:'parcelado',descricao:'Consórcio moto',categoria:'Transporte',grupo:'Moto',valor:586.23,dia:10,inicio:'2026-12-01',parcela_inicial:6,total_parcelas:60,observacao:'Valor pode sofrer ajustes'},
  {tipo:'despesa',natureza:'parcelado',descricao:'Celular (parcelas)',categoria:'Celular',valor:225,inicio:'2026-12-01',fim:'2027-07-01',observacao:'Confirmar se termina em junho ou julho'},
  {tipo:'despesa',natureza:'parcelado',descricao:'Fatura Banco do Brasil',categoria:'Cartão',grupo:'Faturas',valor:233.37,dia:10,inicio:'2026-12-01',parcela_inicial:1,total_parcelas:12},
  {tipo:'despesa',natureza:'parcelado',descricao:'Fatura Shopee',categoria:'Cartão',grupo:'Faturas',valor:29.48,dia:10,inicio:'2026-12-01',parcela_inicial:1,total_parcelas:1},
  {tipo:'despesa',natureza:'parcelado',descricao:'Plano Vivo (cartão)',categoria:'Celular',valor:30,inicio:'2027-02-01',fim:'2027-06-01',observacao:'Faltam R$150 (30/mês até junho). Plano válido até 09/09/2027. Ajuste o início se as parcelas começarem antes.'},
  {tipo:'despesa',natureza:'fixo',descricao:'Internet',categoria:'Casa',valor:80,inicio:'2026-12-01'},
  {tipo:'despesa',natureza:'fixo',descricao:'Ajudar em casa',categoria:'Casa',valor:250,inicio:'2026-12-01'},
  {tipo:'despesa',natureza:'fixo',descricao:'Assinaturas + Apple',categoria:'Assinaturas',valor:50,inicio:'2026-12-01'},
  {tipo:'despesa',natureza:'fixo',descricao:'Academia',categoria:'Saúde',valor:60,inicio:'2026-12-01'},
  {tipo:'despesa',natureza:'fixo',descricao:'Cabelo',categoria:'Cuidados pessoais',valor:40,inicio:'2026-12-01'},
  {tipo:'despesa',natureza:'fixo',descricao:'Seguro moto',categoria:'Transporte',grupo:'Moto',valor:80,inicio:'2026-12-01'},
  {tipo:'despesa',natureza:'fixo',descricao:'Gasolina (tanque)',categoria:'Transporte',grupo:'Moto',valor:150,inicio:'2026-12-01'},
  {tipo:'despesa',natureza:'fixo',descricao:'Óleo moto',categoria:'Transporte',grupo:'Moto',valor:50,inicio:'2026-12-01'},
];
const SEED_LAN = [
  {tipo:'receita',descricao:'Skinplace (venda de skins)',categoria:'Venda de skins',valor:268.24,data:'2026-12-01',forma:'Pix',pago:false},
  {tipo:'receita',descricao:'Mercado Livre',categoria:'Mercado Livre',valor:57.70,data:'2026-12-01',forma:'Pix',pago:false},
];
async function seed(){
  if (S.rec.length && !confirm('Isso vai ADICIONAR os itens da anotação aos que já existem. Continuar?')) return;
  try{
    const recs = SEED_REC.map(r=>({regra_dia:'dia_fixo',dia:null,grupo:null,fim:null,parcela_inicial:null,total_parcelas:null,observacao:null,ativo:true,...r}));
    S.rec.push(...(await DB.insertMany('recorrencias',recs)).map(N));
    S.lan.push(...(await DB.insertMany('lancamentos',SEED_LAN)).map(N));
    S.month = idxOf('2026-12-01') > S.month ? idxOf('2026-12-01') : S.month;
    S.tab='home'; render(); toast('Dados carregados ✓');
  }catch(e){erro(e);}
}

/* ---------- Excel ---------- */
function exportar(){
  if (typeof XLSX==='undefined') return toast('Carregando... tente de novo em 2s');
  const M=S.month, wb=XLSX.utils.book_new();
  const est = i => i.tipo==='receita'?(i.pago?'Recebido':'A receber'):(i.pago?'Pago':'A pagar');
  const mes = itensMes(M).map(i=>({Data:i.data?fmtDia(i.data):'', Descrição:i.desc, Tipo:i.tipo==='receita'?'Entrada':'Saída', Categoria:i.cat,
    Parcela: i.parc&&i.parc.n&&i.parc.total?`${i.parc.n}/${i.parc.total}`:'', Valor:i.tipo==='receita'?i.valor:-i.valor, Situação:est(i)}));
  const t=totais(M); mes.push({}, {Descrição:'Entradas',Valor:t.entradas},{Descrição:'Saídas',Valor:-t.saidas},{Descrição:'Sobra prevista',Valor:t.sobra});
  XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(mes), shortIdx(M).replace('/','-'));
  XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(S.rec.map(r=>{const f=recFim(r);return {Descrição:r.descricao,Tipo:r.tipo,Natureza:r.natureza,Categoria:r.categoria,Grupo:r.grupo,Valor:r.valor,
    Vencimento:r.regra_dia==='dia_util'?`${r.dia}º dia útil`:(r.dia||''),Início:shortIdx(idxOf(r.inicio)),Fim:f!=null?shortIdx(f):'',Parcelas:r.total_parcelas||'',Observação:r.observacao||''};})), 'Contas');
  XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(S.lan.slice().sort((a,b)=>a.data.localeCompare(b.data)).map(l=>({Data:l.data,Descrição:l.descricao,Tipo:l.tipo,Categoria:l.categoria,Forma:l.forma,Valor:l.tipo==='receita'?l.valor:-l.valor,Situação:l.pago?'OK':'Pendente'}))), 'Lançamentos');
  XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet([...Array(12)].map((_,i)=>{const x=totais(M+i);return {Mês:shortIdx(M+i),Entradas:x.entradas,Saídas:x.saidas,'Fixas':x.fixas,'Parcelas':x.parcelas,'Variáveis':x.variaveis,Sobra:x.sobra};})), 'Projeção 12 meses');
  XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(S.metas.map(m=>({Projeto:m.nome,Objetivo:m.valor_alvo,Guardado:guardadoMeta(m.id),Prazo:m.prazo||''}))), 'Projetos');
  XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(S.res.map(r=>({Banco:r.banco,Reserva:r.nome,Saldo:saldoRes(r.id)}))), 'Guardado');
  XLSX.writeFile(wb, `financeiro-${monthInputOfIdx(M)}.xlsx`);
}

/* ---------- eventos ---------- */
document.addEventListener('click', async e=>{
  const dd=$('#dd'); if(dd && !e.target.closest('.menuwrap')) dd.classList.remove('open');
  const tab=e.target.closest('[data-tab]'); if(tab && !tab.closest('.modal')){ irPara(tab.dataset.tab); return; }
  const el=e.target.closest('[data-a]'); if(!el || el.closest('.modal')) return;
  const a=el.dataset.a, id=el.dataset.id, k=el.dataset.k;
  if (a==='menu'){ $('#dd').classList.toggle('open'); return; }
  if (a==='toggle'){ e.stopPropagation(); return toggle(k,id); }
  if (a==='mes-'){ S.month--; return render(); }
  if (a==='mes+'){ S.month++; return render(); }
  if (a==='novo') return S.tab==='contas'?formRec():S.tab==='metas'?formMeta():S.tab==='guardado'?formReserva():formLanc();
  if (a==='nova-res') return formReserva();
  if (a==='editar-res') return formReserva(S.res.find(x=>x.id===id));
  if (a==='mov-res') return formMovRes(id, el.dataset.t);
  if (a==='voltar') return voltar();
  if (a==='editar-item'){ e.stopPropagation(); return k==='lan'?formLanc(S.lan.find(x=>x.id===id)):formRec(S.rec.find(x=>x.id===id)); }
  if (a==='abrir') return k==='lan'?formLanc(S.lan.find(x=>x.id===id)):abrirItemRec(id);
  if (a==='editar-rec') return formRec(S.rec.find(x=>x.id===id));
  if (a==='nova-rec') return formRec();
  if (a==='nova-meta') return formMeta();
  if (a==='editar-meta') return formMeta(S.metas.find(x=>x.id===id));
  if (a==='aporte') return formAporte(id);
  if (a==='filtro'){ S.lanFiltro=el.dataset.v; return render(); }
  if (a==='seed') return seed();
  if (a==='setup-salario') return formRec({tipo:'receita',natureza:'fixo',descricao:'Salário',categoria:'Salário',regra_dia:'dia_util',dia:5});
  if (a==='setup-fixa') return formRec({tipo:'despesa',natureza:'fixo'});
  if (a==='setup-parc') return formRec({tipo:'despesa',natureza:'parcelado',dia:10});
  if (a==='setup-res') { irPara('guardado'); return formReserva(); }
  if (a==='setup-lanc') return formLanc();
  if (a==='excel') return exportar();
  if (a==='sair'){ if(Off.fila.length && !confirm('Há alterações ainda não enviadas (sem internet). Sair mesmo assim? Elas serão perdidas.')) return; localStorage.removeItem('fin_cache'); localStorage.removeItem('fin_fila'); await sb.auth.signOut(); location.reload(); }
  if (a==='sair-demo'){ localStorage.removeItem('fin_mode'); location.reload(); }
  if (a==='apagar-tudo'){ if(!confirm('Apagar TODOS os dados (contas, lançamentos, projetos e saldos)? Não dá para desfazer.')) return; if((prompt('Digite APAGAR para confirmar')||'').trim().toUpperCase()!=='APAGAR') return;
    try{ await DB.wipe(); await loadAll(); render(); toast('Dados apagados'); }catch(err){erro(err);} }
});

/* ---------- conexão / login ---------- */
function getCfg(){ const c=window.FIN_CONFIG||{}; if(c.url&&c.key) return c; try{ return JSON.parse(localStorage.getItem('fin_cfg'))||{}; }catch{ return {}; } }
function telaConfig(){
  $('#app').innerHTML = `<div class="wrap center"><div class="auth card">
    <h1>Conectar ao Supabase</h1><p class="small mut">Cole a URL e a chave pública (anon/publishable) do seu projeto. Fica salvo neste aparelho.</p>
    <label>Project URL</label><input class="inp" id="cUrl" placeholder="https://xxxx.supabase.co">
    <label>Anon / publishable key</label><input class="inp" id="cKey" placeholder="eyJ... ou sb_publishable_...">
    <button class="btn full" style="margin-top:14px" id="cOk">Conectar</button>
    <button class="btn sec full" style="margin-top:8px" id="cDemo">Só quero ver a demonstração</button></div></div>`;
  $('#cOk').onclick=()=>{ const url=$('#cUrl').value.trim(), key=$('#cKey').value.trim(); if(!url||!key) return toast('Preencha os dois campos');
    localStorage.setItem('fin_cfg', JSON.stringify({url,key})); localStorage.setItem('fin_mode','supabase'); location.reload(); };
  $('#cDemo').onclick=()=>{ localStorage.setItem('fin_mode','demo'); location.reload(); };
}
function telaLogin(){
  $('#app').innerHTML = `<div class="wrap center"><div class="auth card">
    <h1>Financeiro</h1><p class="small mut">Entre com seu e-mail e senha.</p>
    <label>E-mail</label><input class="inp" id="lEmail" type="email" autocomplete="email">
    <label>Senha</label><input class="inp" id="lPass" type="password" autocomplete="current-password">
    <button class="btn full" style="margin-top:14px" id="lIn">Entrar</button>
    <button class="btn sec full" style="margin-top:8px" id="lUp">Criar minha conta (primeira vez)</button>
    <p class="small mut" style="text-align:center"><a href="#" id="lCfg" style="color:#a78bfa">Trocar projeto Supabase</a></p></div></div>`;
  const cred=()=>({email:$('#lEmail').value.trim(), password:$('#lPass').value});
  $('#lIn').onclick=async()=>{ const {error}=await sb.auth.signInWithPassword(cred()); if(error) return toast(error.message==='Invalid login credentials'?'E-mail ou senha incorretos':error.message); };
  $('#lUp').onclick=async()=>{ const c=cred(); if(c.password.length<6) return toast('Senha com no mínimo 6 caracteres');
    const {data,error}=await sb.auth.signUp({...c, options:{emailRedirectTo: location.origin+location.pathname}}); if(error) return toast(error.message); if(!data.session) toast('Conta criada! Confirme pelo link no seu e-mail e depois entre.'); };
  $('#lCfg').onclick=e=>{ e.preventDefault(); localStorage.removeItem('fin_cfg'); localStorage.removeItem('fin_mode'); location.reload(); };
}
async function entrar(){
  try{ $('#app').innerHTML='<div class="wrap center mut">Carregando…</div>'; await loadAll(); render(); Off.sincronizar(); }catch(e){ erro(e); }
}
async function iniciar(){
  const modo = localStorage.getItem('fin_mode'); const cfg=getCfg();
  if (modo==='demo' || (!cfg.url && new URLSearchParams(location.search).has('demo'))){ S.mode='demo'; DB=Local; Local.load(); return entrar(); }
  if (!cfg.url || !cfg.key) return telaConfig();
  S.mode='supabase'; DB=Off;
  sb = window.supabase.createClient(cfg.url, cfg.key, {auth:{persistSession:true, autoRefreshToken:true}});
  let logado=false;
  sb.auth.onAuthStateChange((ev, session)=>{
    if (session && !logado){ logado=true; S.user=session.user; entrar(); }
    if (!session && ev!=='INITIAL_SESSION'){ logado=false; telaLogin(); }
  });
  const {data} = await sb.auth.getSession();
  if (!data.session) telaLogin();
}
history.replaceState({tab:S.tab}, '');
if ('serviceWorker' in navigator && location.protocol==='https:') navigator.serviceWorker.register('sw.js').catch(()=>{});
iniciar();

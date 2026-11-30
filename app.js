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
const TABLES = ['recorrencias','pagamentos','lancamentos','metas','aportes','reservas','reservas_mov','cartoes','faturas_pagas','categorias'];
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
    if(t==='cartoes'){ this.d.faturas_pagas=this.d.faturas_pagas.filter(x=>x.cartao_id!==id); ['recorrencias','lancamentos'].forEach(k=>this.d[k].forEach(x=>{ if(x.cartao_id===id) x.cartao_id=null; })); }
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
  async wipe(){ for (const t of ['pagamentos','aportes','reservas_mov','faturas_pagas','lancamentos','recorrencias','metas','reservas','cartoes','categorias']) { const {error} = await sb.from(t).delete().not('id','is',null); if(error) throw error; } }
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
function salvarCache(){ if(S.mode!=='supabase') return; try{ localStorage.setItem(C_KEY, JSON.stringify({recorrencias:S.rec,pagamentos:S.pag,lancamentos:S.lan,metas:S.metas,aportes:S.apo,reservas:S.res,reservas_mov:S.rmov,cartoes:S.cart,faturas_pagas:S.fat,categorias:S.cats})); }catch{} }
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
  rec:[], pag:[], lan:[], metas:[], apo:[], res:[], rmov:[], cart:[], fat:[], cats:[], lanFiltro:'todos', charts:{}
};
const N = r => { ['valor','valor_alvo','limite'].forEach(k=>{ if(r[k]!=null) r[k]=Number(r[k]); }); return r; };

async function loadAll(){
  const [rec,pag,lan,metas,apo,res,rmov,cart,fat,cats] = await Promise.all(TABLES.map(t=>DB.list(t)));
  S.rec=rec.map(N); S.pag=pag.map(N); S.lan=lan.map(N); S.metas=metas.map(N); S.apo=apo.map(N); S.res=res.map(N); S.rmov=rmov.map(N);
  S.cart=cart.map(N); S.fat=fat.map(N); S.cats=cats;
  const flag='fin_cats_seed_'+S.mode;
  if (false){
    try{ S.cats = await DB.insertMany('categorias', CATS_PADRAO.map(([nome,cor])=>({nome,cor}))); localStorage.setItem(flag,'1'); }catch(e){ console.error(e); }
  }
}

/* ---------- regras das contas ---------- */
const FREQ = {mensal:['Mensal',1], semanal:['Semanal',1], quinzenal:['Quinzenal (2x no mês)',1], bimestral:['A cada 2 meses',2], trimestral:['A cada 3 meses',3], semestral:['A cada 6 meses',6], anual:['Anual (1x no ano)',12]};
const passo = r => (FREQ[r.frequencia]||FREQ.mensal)[1];
const DSEM = ['domingo','segunda','terça','quarta','quinta','sexta','sábado'];
const r2 = v => Math.round(v*100)/100;
function contaDiaSemana(y,m,wd){ let c=0; const dim=new Date(y,m+1,0).getDate(); for(let d=1;d<=dim;d++) if(new Date(y,m,d).getDay()===wd) c++; return c; }
function vezesNoMes(r,M){ if(r.frequencia==='semanal') return contaDiaSemana(Math.floor(M/12),M%12, r.dia_semana??1); if(r.frequencia==='quinzenal') return 2; return 1; }
const cartao = id => S.cart.find(c=>c.id===id);
function mesFaturaDaCompra(c, iso){ const d=parseDate(iso); let f=d.getFullYear()*12+d.getMonth(); if(d.getDate()>=c.dia_fechamento) f++; return f + (c.dia_vencimento>c.dia_fechamento?0:1); }
const diaNoMes = (M,dia) => { const y=Math.floor(M/12), m=M%12; return new Date(y,m,Math.min(dia,new Date(y,m+1,0).getDate())); };
const vencFatura = (c,M) => diaNoMes(M, c.dia_vencimento);
const fechFatura = (c,M) => diaNoMes(M-(c.dia_vencimento>c.dia_fechamento?0:1), c.dia_fechamento);
function recFim(r){
  if (r.fim) return idxOf(r.fim);
  if (r.natureza==='parcelado' && r.total_parcelas) return idxOf(r.inicio) + (r.total_parcelas - (r.parcela_inicial||1))*passo(r);
  return null;
}
function ocorre(r, M){ if(!r.ativo) return false; const s=idxOf(r.inicio), e=recFim(r); if(M<s || (e!==null && M>e)) return false; return (M-s)%passo(r)===0; }
function parcInfo(r, M){
  if (r.natureza!=='parcelado') return null;
  const s=idxOf(r.inicio), e=recFim(r), st=passo(r), k=Math.floor((M-s)/st);
  const n = r.parcela_inicial ? r.parcela_inicial + k : null;
  const total = r.total_parcelas || (r.parcela_inicial && e!=null ? r.parcela_inicial + Math.floor((e-s)/st) : null);
  return { n, total, restantes: e!=null ? Math.floor((e-M)/st) : null, fim: e };
}
function vencimento(r, M){
  const y=Math.floor(M/12), m=M%12;
  if (r.cartao_id && cartao(r.cartao_id)) return vencFatura(cartao(r.cartao_id), M);
  if (r.frequencia==='semanal'){ const d=new Date(y,m,1); while(d.getDay()!==(r.dia_semana??1)) d.setDate(d.getDate()+1); return d; }
  if (r.regra_dia==='dia_util') return diaUtil(y, m, r.dia||5);
  if (r.dia) return diaNoMes(M, r.dia);
  return null;
}
const ROT = {despesa:'Saída', receita:'Entrada', reserva:'Reserva', retirada:'Retirada da reserva'};
const rotulo = (tipo, d) => (d && String(d).trim()) || ROT[tipo] || '';
const COR_T = {receita:'#22c55e', despesa:'#ef4444', reserva:'#15803d', retirada:'#f59e0b'};
const resDe = id => S.res.find(r=>r.id===id);
async function reservaDoBanco(banco){
  let r=S.res.find(x=>x.banco===banco); if(r) return r;
  r=N(await DB.insert('reservas',{nome:banco, banco, observacao:null})); S.res.push(r); return r;
}
const movDeRec = x => String(x.nota||'').startsWith('rec:');
function itensBase(M){
  const a = S.rec.filter(r=>ocorre(r,M)).map(r=>{
    const p = S.pag.find(x=>x.recorrencia_id===r.id && idxOf(x.mes)===M);
    const c = r.cartao_id && cartao(r.cartao_id);
    return {k:'rec', id:r.id, r, p, tipo:r.tipo, desc:rotulo(r.tipo,r.descricao), cat:r.categoria||'', cart: c?c.id:null, banco:r.banco,
            valor: p ? p.valor : r2(r.valor*vezesNoMes(r,M)), pago: !!p, data: vencimento(r,M), parc: parcInfo(r,M)};
  });
  const b = S.lan.filter(l=>{ const c=l.cartao_id && cartao(l.cartao_id); return c ? mesFaturaDaCompra(c,l.data)===M : idxOf(l.data)===M; })
    .map(l=>{ const c=l.cartao_id && cartao(l.cartao_id); return {k:'lan', id:l.id, l, tipo:l.tipo, desc:rotulo(l.tipo,l.descricao), cat:l.categoria||'', cart:c?c.id:null, banco:l.banco,
            valor:l.valor, pago:!!l.pago, data:parseDate(l.data)}; });
  return a.concat(b);
}
const ordData = (x,y)=>(x.data?x.data.getTime():9e15)-(y.data?y.data.getTime():9e15);
function itensMes(M){
  const base=itensBase(M), out=base.filter(i=>!i.cart), by={};
  S.rmov.filter(x=>x.tipo!=='ajuste' && !movDeRec(x) && idxOf(x.data)===M).forEach(x=>{ const rs=resDe(x.reserva_id); const tp=x.valor>=0?'reserva':'retirada';
    out.push({k:'mov', id:x.id, x, tipo:tp, desc:rotulo(tp,x.nota), cat:'', banco:rs?rs.banco:'', valor:Math.abs(x.valor), pago:true, data:parseDate(x.data)}); });
  base.filter(i=>i.cart).forEach(i=>(by[i.cart] ||= []).push(i));
  Object.entries(by).forEach(([cid,its])=>{
    const c=cartao(cid), fp=S.fat.find(f=>f.cartao_id===cid && idxOf(f.mes)===M);
    const soma=r2(its.reduce((s,i)=>s+(i.tipo==='receita'?-i.valor:i.valor),0));
    out.push({k:'fat', id:cid, c, its:its.sort(ordData), tipo:'despesa', desc:`Fatura ${c.nome}`, cat:'Cartão', valor: fp?fp.valor:soma, soma, pago:!!fp, fp, data:vencFatura(c,M)});
  });
  return out.sort(ordData);
}
function expandir(it){ return it.flatMap(i=>i.k==='fat'?i.its:[i]); }
function aportesMes(M){ return S.apo.filter(a=>idxOf(a.data)===M).reduce((s,a)=>s+a.valor,0)
  + S.rmov.filter(x=>x.tipo!=='ajuste' && idxOf(x.data)===M).reduce((s,x)=>s+x.valor,0); }
const saldoRes = id => Math.round(S.rmov.filter(x=>x.reserva_id===id).reduce((s,x)=>s+x.valor,0)*100)/100;
const BANCOS = {'Banco do Brasil':'#facc15','Mercado Pago':'#00b1ea','Nubank':'#a855f7','Neon':'#22d3ee'};
const CATS_PADRAO = [['Salário','#22c55e'],['Renda extra','#10b981'],['Vendas','#14b8a6'],['Casa','#f59e0b'],['Moto','#ef4444'],['Transporte','#f97316'],['Celular','#3b82f6'],['Assinaturas','#ec4899'],['Cuidados pessoais','#a855f7'],['Saúde','#06b6d4'],['Alimentação','#eab308'],['Lazer','#8b5cf6'],['Educação','#6366f1'],['Compras','#f43f5e'],['Outros','#94a3b8']];
function listaCats(){ const s=new Set(S.cats.map(c=>c.nome)); S.rec.forEach(r=>r.categoria&&s.add(r.categoria)); S.lan.forEach(l=>l.categoria&&s.add(l.categoria)); return [...s].sort((a,b)=>a.localeCompare(b,'pt-BR')); }
function corCat(n){ const c=S.cats.find(x=>x.nome===n); if(c) return c.cor; let h=0; for(const ch of String(n)) h=(h*31+ch.charCodeAt(0))>>>0; return CORES[h%CORES.length]; }
const corBanco = b => BANCOS[b] || '#94a3b8';
function guardadoAte(M){ return r2(S.rmov.filter(x=>idxOf(x.data)<=M && resDe(x.reserva_id)).reduce((s,x)=>s+x.valor,0)); }
function totalGuardado(){ return Math.round(S.res.reduce((s,r)=>s+saldoRes(r.id),0)*100)/100; }
function porBanco(){ const m={}; S.res.forEach(r=>{ m[r.banco]=(m[r.banco]||0)+saldoRes(r.id); }); return Object.entries(m).sort((a,b)=>b[1]-a[1]); }
function totais(M){
  const it = itensMes(M); const t = {entradas:0,saidas:0,reserva:0,guardadoFeito:0,recebido:0,pago:0,fixas:0,parcelas:0,variaveis:0,extras:0};
  const classe = i => { const v=i.tipo==='receita'?-i.valor:i.valor; if (i.k==='lan') t.variaveis+=v; else if (i.r.natureza==='parcelado') t.parcelas+=v; else t.fixas+=v; };
  it.forEach(i=>{
    if (i.k==='fat'){ t.saidas+=i.valor; if(i.pago) t.pago+=i.valor; i.its.forEach(classe); return; }
    if (i.k==='mov'){ const v=i.tipo==='reserva'?i.valor:-i.valor; t.reserva+=v; t.guardadoFeito+=v; return; }
    if (i.tipo==='reserva'){ t.reserva+=i.valor; if(i.pago) t.guardadoFeito+=i.valor; return; }
    if (i.tipo==='receita'){ t.entradas+=i.valor; if(i.pago) t.recebido+=i.valor; if(i.k==='lan') t.extras+=i.valor; }
    else { t.saidas+=i.valor; if(i.pago) t.pago+=i.valor; classe(i); }
  });
  const ap=S.apo.filter(x=>idxOf(x.data)===M).reduce((s,x)=>s+x.valor,0); t.reserva+=ap; t.guardadoFeito+=ap;
  t.sobra = t.entradas - t.saidas - t.reserva; t.guardado=t.reserva; t.livre=t.sobra; t.aPagar = t.saidas - t.pago;
  t.aGuardar = t.reserva - t.guardadoFeito;
  t.disponivel = t.recebido - t.pago - t.guardadoFeito;   // só o que foi concluído: recebido − pago − guardado
  t.aReceber = t.entradas - t.recebido;
  Object.keys(t).forEach(k=>t[k]=r2(t[k]));
  return t;
}
const guardadoMeta = id => S.apo.filter(a=>a.meta_id===id).reduce((s,a)=>s+a.valor,0);

/* ---------- interface ---------- */
let toastT;
function toast(msg){ clearTimeout(toastT); let el=$('#toast'); if(!el){el=document.createElement('div');el.id='toast';el.className='toast';document.body.appendChild(el);} el.textContent=msg; el.style.display='block'; toastT=setTimeout(()=>el.style.display='none',2600); }
function erro(e){ console.error(e); toast('Erro: '+(e.message||e)); }

function render(){
  Object.values(S.charts).forEach(c=>c.destroy()); S.charts={};
  const views = {home:vHome, contas:vContas, lanc:vLanc, cartoes:vCartoes, guardado:vGuardado, metas:vMetas, mais:vMais};
  const ABAS=[['home','◎','Início'],['contas','▤','Contas'],['lanc','⇅','Lançamentos'],['cartoes','▭','Cartões'],['guardado','◈','Guardado'],['metas','◆','Projetos'],['mais','⚙','Mais']];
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
    ${!['mais'].includes(S.tab)?'<button class="fab" data-a="novo" aria-label="Adicionar">+</button>':''}
    `;
  if (S.tab==='home') desenharGraficos();
  salvarCache(); atualizarSync();
}
const mesAtualIdx = () => { const d=new Date(); return d.getFullYear()*12+d.getMonth(); };
const seletorMes = () => `<div class="top"><button class="mbtn" data-a="mes-" aria-label="Mês anterior">‹</button>
  <button class="mname mpick" data-a="mes-pick">${labelIdx(S.month)} <span class="mut">▾</span></button>
  <button class="mbtn" data-a="mes+" aria-label="Próximo mês">›</button></div>
  ${S.month!==mesAtualIdx()?`<div style="text-align:center;margin:-6px 0 12px"><button class="hoje" data-a="mes-hoje">↺ Voltar para ${labelIdx(mesAtualIdx())}</button></div>`:''}`;
function escolherMes(){
  let ano=Math.floor(S.month/12);
  const m = modal(`<div class="row"><h1 class="sp">Escolher mês</h1><button class="mbtn" data-close>✕</button></div>
    <div class="top" style="margin-top:12px"><button class="mbtn" id="anoM">‹</button><div class="mname" id="anoL"></div><button class="mbtn" id="anoP">›</button></div>
    <div class="mgrid" id="mg"></div>
    <button class="btn sec full" style="margin-top:12px" id="mHoje">Mês atual (${labelIdx(mesAtualIdx())})</button>`);
  const desenha=()=>{ m.querySelector('#anoL').textContent=ano;
    m.querySelector('#mg').innerHTML=MES.map((nm,i)=>{ const idx=ano*12+i;
      return `<button class="${idx===S.month?'on':''} ${idx===mesAtualIdx()?'cur':''}" data-i="${idx}">${nm}</button>`; }).join(''); };
  desenha();
  m.querySelector('#anoM').onclick=()=>{ano--;desenha();}; m.querySelector('#anoP').onclick=()=>{ano++;desenha();};
  m.querySelector('#mg').onclick=e=>{ const b=e.target.closest('[data-i]'); if(!b) return; S.month=+b.dataset.i; fecharModal(); render(); };
  m.querySelector('#mHoje').onclick=()=>{ S.month=mesAtualIdx(); fecharModal(); render(); };
  m.querySelector('[data-close]').onclick=()=>fecharModal();
}

function linhaItem(i, comCheck=true){
  const tags = [];
  if (i.k==='fat'){
    const quando=`vence ${fmtDia(i.data)}`, estado=i.pago?'paga':'a pagar';
    return `<div class="item ${i.pago?'done':''}" data-a="abrir" data-k="fat" data-id="${i.id}">
      <button class="chk ${i.pago?'on':''}" data-a="toggle" data-k="fat" data-id="${i.id}" aria-label="Marcar fatura como paga">${i.pago?'✓':''}</button>
      <div class="sp"><div class="t"><span class="dot" style="background:${esc(i.c.cor)}"></span>${esc(i.desc)}</div><div class="meta"><span>${fmtDia(i.data)} · ${estado}</span><span class="tag">${i.its.length} ${i.its.length>1?'compras':'compra'}</span></div></div>
      <div class="v out">− ${brl(i.valor)}</div>
      <button class="ed" data-a="abrir" data-k="fat" data-id="${i.id}" aria-label="Ver fatura">›</button></div>`;
  }
  if (i.parc){ if(i.parc.n && i.parc.total) tags.push(`<span class="tag p">${i.parc.n}/${i.parc.total}</span>`);
               else if(i.parc.restantes!=null) tags.push(`<span class="tag p">${i.parc.restantes===0?'última':'até '+shortIdx(i.parc.fim)}</span>`); }
  if (i.k==='rec' && i.r.frequencia && i.r.frequencia!=='mensal') tags.push(`<span class="tag">${FREQ[i.r.frequencia][0]}</span>`);
  const fo = i.k==='lan' ? i.l.forma : i.k==='rec' ? i.r.forma : null;
  if (i.tipo==='reserva'||i.tipo==='retirada') { if(i.banco) tags.push(`<span class="tag" style="background:#0f2a1a;color:#86efac">${esc(i.banco==='Banco do Brasil'?'BB':i.banco)}</span>`); }
  else if (fo && fo!=='Crédito') tags.push(`<span class="tag">${(FORMAS.find(f=>f[0]===fo)||['',''])[1]} ${esc(fo)}</span>`);
  if (i.cart) { const c=cartao(i.cart); tags.push(`<span class="tag">💳 ${esc(c.nome)}</span>`); comCheck=false; }
  if (tags.length>1) tags.length=1;
  if (i.k==='mov') comCheck=false;
  const quando = i.data ? fmtDia(i.data) : 'sem dia';
  const estado = i.cart ? 'na fatura' : i.k==='mov' ? (i.tipo==='reserva'?'guardado':'retirado') : i.tipo==='reserva' ? (i.pago?'guardado':'a guardar') : i.tipo==='receita' ? (i.pago?'recebido':'a receber') : (i.pago?'pago':'a pagar');
  const cls = i.tipo==='receita'?'in':i.tipo==='reserva'?'res':i.tipo==='retirada'?'warn':'out';
  const sinal = i.tipo==='receita'?'+':i.tipo==='reserva'?'→':i.tipo==='retirada'?'←':'−';
  return `<div class="item ${i.pago&&!i.cart&&i.k!=='mov'?'done':''}" data-a="abrir" data-k="${i.k}" data-id="${i.id}">
    ${comCheck?`<button class="chk ${i.pago?'on':''}" data-a="toggle" data-k="${i.k}" data-id="${i.id}" aria-label="Marcar como feito">${i.pago?'✓':''}</button>`:'<span class="chk ghost"></span>'}
    <div class="sp"><div class="t"><span class="dot" style="background:${COR_T[i.tipo]||'#94a3b8'}"></span>${esc(i.desc)}</div><div class="meta"><span>${quando} · ${estado}</span>${tags.join('')}</div></div>
    <div class="v ${cls}">${sinal} ${brl(i.valor)}</div>
    <button class="ed" data-a="editar-item" data-k="${i.k}" data-id="${i.id}" aria-label="Editar ou excluir">✎</button></div>`;
}

function vHome(){
  const M=S.month, t=totais(M), it=itensMes(M);
  if (!S.rec.length && !S.lan.length && !S.res.length && !S.cart.length) return seletorMes() + `
    <div class="card banner"><h1>Vamos configurar 👋</h1><p class="mut">Siga os passos. Você pode voltar e mudar tudo depois.</p>
    ${[['1','Seu salário','Receita fixa, no 5º dia útil','setup-salario'],
       ['2','Contas fixas','Internet, academia, gasolina…','setup-fixa'],
       ['3','Parcelas fora do cartão','Consórcio, carnês, empréstimos…','setup-parc'],
       ['4','Cartões de crédito','BB, Nubank, Neon, Mercado Pago: fechamento e vencimento','setup-cart'],
       ['5','Dinheiro guardado','Saldos no BB, Mercado Pago, Nubank, Neon','setup-res'],
       ['6','Renda extra e gastos do dia','Use o botão + quando acontecer','setup-lanc']]
      .map(([n,t,d,ac])=>`<div class="item" data-a="${ac}"><span class="chk" style="font-weight:800">${n}</span><div class="sp"><div class="t">${t}</div><div class="small mut">${d}</div></div><span class="mut">›</span></div>`).join('')}
    </div>`;
  const uso = t.entradas>0 ? Math.min(100, Math.round(t.saidas/t.entradas*100)) : 0;
  const ehSalario = i => i.k==='rec' && i.r.tipo==='receita' && (/sal[aá]rio/i.test(i.r.descricao||'') || i.r.categoria==='Salário' || i.r.regra_dia==='dia_util');
  const salarioPrimeiro = l => l.filter(ehSalario).concat(l.filter(i=>!ehSalario(i)));
  const pend = salarioPrimeiro(it.filter(i=>!i.pago)), feitos = salarioPrimeiro(it.filter(i=>i.pago));
  const parcelados = S.rec.filter(r=>r.ativo && r.natureza==='parcelado' && (recFim(r)===null || recFim(r)>=M) && idxOf(r.inicio)<=M+12)
    .map(r=>({r, pi:parcInfo(r, Math.max(M, idxOf(r.inicio)))})).sort((a,b)=>(a.pi.fim??1e9)-(b.pi.fim??1e9));
  return seletorMes() + `
  <div class="grid two">
    <div class="card hero">
      <div class="mut small">Disponível agora</div>
      <div class="big ${t.disponivel>=0?'in':'out'}">${brl(t.disponivel)}</div>
      <div class="kpis">
        <div class="kpi"><span class="small mut">Recebido</span><b class="in">${brl(t.recebido)}</b></div>
        <div class="kpi"><span class="small mut">Pago</span><b class="out">${brl(t.pago)}</b></div>
        <div class="kpi" data-tab="guardado" style="cursor:pointer"><span class="small mut">Guardado${t.guardadoFeito>0?` <span class="res">+${brl(t.guardadoFeito)} no mês</span>`:''}</span><b class="res">${brl(guardadoAte(M))}</b></div>
        <div class="kpi"><span class="small mut">A receber</span><b class="mut">${brl(t.aReceber)}</b></div>
      </div>
      <div class="small mut" style="margin-top:10px">Ainda falta pagar <b class="warn">${brl(t.aPagar)}</b></div>
    </div>
    <div class="card">
      <h2>Como está o mês</h2>
      <div class="chartbox"><canvas id="cDonut"></canvas></div>
      <div class="small mut" style="text-align:center;margin-top:8px">Do que já foi recebido: <b class="in">${brl(t.recebido)}</b></div>
      <div class="legend" style="justify-content:center"><span><i style="background:#ef4444"></i>Pago ${brl(t.pago)}</span><span><i style="background:#15803d"></i>Guardado no mês ${brl(t.guardadoFeito)}</span><span><i style="background:#22c55e"></i>Disponível ${brl(Math.max(0,t.disponivel))}</span></div>
    </div>
  </div>
  <div class="grid two">
    <div class="card">
      ${cabecalhoSec('pend', `Pendentes (${pend.length})`, pend.length?brl(r2(pend.reduce((s,i)=>s+(i.tipo==='receita'?0:i.valor),0)))+' a pagar/guardar':'')}
      ${secAberta('pend') ? (pend.length ? pend.map(i=>linhaItem(i)).join('') : '<div class="empty">Tudo pago, recebido e guardado neste mês ✓</div>') : ''}
    </div>
    <div class="card">
      <h2>Parcelas em andamento</h2>
      ${parcelados.length ? parcelados.map(({r,pi})=>{
        const pct = pi.n && pi.total ? Math.round(pi.n/pi.total*100) : null;
        const restVal = pi.restantes!=null ? (pi.restantes+1)*r.valor : null;
        return `<div class="item" data-a="editar-rec" data-id="${r.id}"><div class="sp">
          <div class="row"><span class="t sp">${esc(rotulo(r.tipo,r.descricao))}${r.cartao_id&&cartao(r.cartao_id)?` <span class="tag">💳 ${esc(cartao(r.cartao_id).nome)}</span>`:''}</span><span class="sp"></span><span class="small" style="flex:none;font-weight:600">${brl(r.valor)}</span></div>
          <div class="meta"><span>${pi.n&&pi.total?`${pi.n}/${pi.total} · faltam ${pi.restantes} · `:''}${pi.fim!=null?`até ${shortIdx(pi.fim)}`:'sem fim definido'}${restVal!=null?` · resta ${brl(restVal)}`:''}</span></div>
          ${pct!=null?`<div class="pbar"><i style="width:${pct}%"></i></div>`:''}</div></div>`;}).join('')
        : '<div class="empty">Nenhum parcelamento.</div>'}
    </div>
  </div>
  ${S.res.length?`<div class="card" data-tab="guardado" style="cursor:pointer"><div class="row"><h2 class="sp" style="margin:0">Dinheiro guardado</h2><b class="in">${brl(totalGuardado())}</b></div>
    <div class="legend">${porBanco().map(([b,v])=>`<span><i style="background:${corBanco(b)}"></i>${esc(b)} ${brl(v)}</span>`).join('')}</div></div>`:''}
  ${S.metas.length?`<div class="card"><h2>Projetos</h2>${S.metas.map(cardMetaMini).join('')}</div>`:''}
  <div class="card concl">
    ${cabecalhoSec('conc', `Concluídos (${feitos.length})`, feitos.length?'pagos, recebidos e guardados':'')}
    ${secAberta('conc') ? (feitos.length ? feitos.map(i=>linhaItem(i)).join('') : '<div class="empty">Nada concluído ainda neste mês.</div>') : ''}
  </div>`;
}
const SEC_PADRAO = {pend:true, conc:false};
function secAberta(k){ try{ const v=JSON.parse(localStorage.getItem('fin_secoes')||'{}'); return k in v ? v[k] : SEC_PADRAO[k]; }catch{ return SEC_PADRAO[k]; } }
function alternarSec(k){ let v={}; try{ v=JSON.parse(localStorage.getItem('fin_secoes')||'{}'); }catch{} v[k]=!secAberta(k); try{ localStorage.setItem('fin_secoes',JSON.stringify(v)); }catch{} render(); }
const cabecalhoSec = (k, titulo, sub) => `<button class="sechd" data-a="sec" data-v="${k}" aria-expanded="${secAberta(k)}">
  <span class="sp"><span class="sectit">${titulo}</span>${sub?`<span class="small mut secsub">${sub}</span>`:''}</span>
  <span class="seta ${secAberta(k)?'on':''}">⌄</span></button>`;
function cardMetaMini(m){ const g=guardadoMeta(m.id), p=Math.min(100,Math.round(g/m.valor_alvo*100));
  return `<div class="item" data-a="aporte" data-id="${m.id}"><div class="sp"><div class="row"><span class="t">${esc(m.nome)}</span><span class="sp"></span><span class="small">${brl(g)} / ${brl(m.valor_alvo)}</span></div>
  <div class="pbar"><i style="width:${p}%;background:${esc(m.cor||'#22c55e')}"></i></div></div></div>`; }

function desenharGraficos(){
  if (typeof Chart==='undefined') return;
  Chart.defaults.color='#9a9aab'; Chart.defaults.borderColor='#2a2a36'; Chart.defaults.font.family='-apple-system,Segoe UI,Roboto,sans-serif';
  const M=S.month, t0=totais(M);
  const d = $('#cDonut');
  if (d){
    const fatias=[['Já pago',t0.pago,'#ef4444'],['Guardado no mês',Math.max(0,t0.guardadoFeito),'#15803d'],['Disponível',Math.max(0,t0.disponivel),'#22c55e']].filter(f=>f[1]>0);
    if (!fatias.length){ d.parentElement.innerHTML='<div class="empty">Nada concluído ainda neste mês.<br>Marque o salário como recebido para começar.</div>'; }
    else S.charts.d = new Chart(d,{type:'pie',data:{labels:fatias.map(f=>f[0]),datasets:[{data:fatias.map(f=>f[1]),backgroundColor:fatias.map(f=>f[2]),borderColor:'#15151c',borderWidth:fatias.length>1?2:0}]},
      options:{maintainAspectRatio:false,plugins:{legend:{display:false},tooltip:{callbacks:{label:c=>{ const tot=fatias.reduce((s,f)=>s+f[1],0); return `${c.label}: ${brl(c.raw)} (${Math.round(c.raw/tot*100)}%)`; }}}}}});
  }
  const p = $('#cProj');
  if (p){
    const ms=[...Array(12)].map((_,i)=>M+i), ts=ms.map(totais);
    S.charts.p = new Chart(p,{data:{labels:ms.map(shortIdx),datasets:[
      {type:'line',label:'Sobra livre',data:ts.map(t=>t.sobra),borderColor:'#a78bfa',backgroundColor:'#a78bfa',tension:.3,pointRadius:3,order:0},
      {type:'bar',label:'Entrada',data:ts.map(t=>t.entradas),backgroundColor:'#22c55e',borderRadius:4,order:1},
      {type:'bar',label:'Saída',data:ts.map(t=>t.saidas),backgroundColor:'#ef4444',borderRadius:4,order:1},
      {type:'bar',label:'Reserva',data:ts.map(t=>t.reserva),backgroundColor:'#15803d',borderRadius:4,order:1}]},
      options:{maintainAspectRatio:false,interaction:{mode:'index',intersect:false},
        plugins:{legend:{labels:{boxWidth:10,boxHeight:10}},tooltip:{callbacks:{label:c=>`${c.dataset.label}: ${brl(c.raw)}`}}},
        scales:{y:{ticks:{callback:v=>'R$ '+Number(v).toLocaleString('pt-BR')}},x:{grid:{display:false}}}}});
  }
}

function vContas(){
  const grupos = [
    ['Entradas', r=>r.tipo==='receita'],
    ['Gastos fixos', r=>r.tipo==='despesa' && r.natureza==='fixo'],
    ['Parcelamentos', r=>r.tipo==='despesa' && r.natureza==='parcelado'],
    ['Reservas', r=>r.tipo==='reserva']];
  const M=S.month;
  const linha = r => { const fim=recFim(r), pi=parcInfo(r,Math.max(M,idxOf(r.inicio))); const acabou = fim!=null && fim<M;
    const c = r.cartao_id && cartao(r.cartao_id);
    const dia = c ? `fatura ${esc(c.nome)} (dia ${c.dia_vencimento})` : r.frequencia==='semanal' ? `toda ${DSEM[r.dia_semana??1]}` : r.regra_dia==='dia_util' ? `${r.dia||5}º dia útil` : (r.dia?`dia ${r.dia}`:'sem dia');
    return `<div class="item" data-a="editar-rec" data-id="${r.id}" style="${!r.ativo||acabou?'opacity:.45':''}"><div class="sp">
      <div class="t"><span class="dot" style="background:${COR_T[r.tipo]}"></span>${esc(rotulo(r.tipo,r.descricao))}</div>
      <div class="meta"><span>${dia}</span>${pi&&pi.n&&pi.total?`<span class="tag p">${pi.n}/${pi.total} · faltam ${pi.restantes}</span>`:''}${r.tipo==='reserva'&&r.banco?`<span class="tag" style="background:#0f2a1a;color:#86efac">→ ${esc(r.banco)}</span>`:r.forma?`<span class="tag">${esc(r.forma)}${r.banco?' · '+esc(r.banco):''}</span>`:''}
      ${r.frequencia&&r.frequencia!=='mensal'?` <span class="tag">${FREQ[r.frequencia][0]}</span>`:''}
      ${fim!=null&&!(pi&&pi.n&&pi.total)?`<span class="tag">até ${shortIdx(fim)}</span>`:''}${acabou?' <span class="tag w">encerrada</span>':''}${!r.ativo?' <span class="tag w">pausada</span>':''}</div>
      ${r.observacao?`<div class="small warn ell">${esc(r.observacao)}</div>`:''}</div>
      <div class="v ${r.tipo==='receita'?'in':r.tipo==='reserva'?'res':'out'}">${brl(r.valor)}</div><button class="ed" data-a="editar-rec" data-id="${r.id}" aria-label="Editar ou excluir">✎</button></div>`; };
  return `<div class="top"><h1 class="sp">Contas</h1><button class="btn" data-a="nova-rec">+ Conta</button></div>
    <p class="small mut" style="margin-top:-6px">Tudo que se repete ou é parcelado. Aparece sozinho nos meses certos.</p>
    ${grupos.map(([t,f])=>{ const l=S.rec.filter(f); const tot=r2(l.filter(r=>ocorre(r,M)).reduce((s,r)=>s+r.valor*vezesNoMes(r,M),0));
      return `<div class="card"><div class="row sec"><h2 class="sp">${t}</h2><span class="small mut">${shortIdx(M)} · <b>${brl(tot)}</b></span></div>${l.length?l.map(linha).join(''):'<div class="empty">Nada aqui ainda.</div>'}</div>`;}).join('')}`;
}

function vLanc(){
  const M=S.month; let l=S.lan.filter(x=>idxOf(x.data)===M).map(x=>{ const c=x.cartao_id&&cartao(x.cartao_id);
    return {k:'lan', id:x.id, l:x, tipo:x.tipo, desc:rotulo(x.tipo,x.descricao), cat:'', banco:x.banco, cart:c?c.id:null, valor:x.valor, pago:!!x.pago, data:parseDate(x.data)}; }).sort(ordData);
  if (S.lanFiltro!=='todos') l=l.filter(i=>i.tipo===S.lanFiltro);
  const ent=l.filter(i=>i.tipo==='receita').reduce((s,i)=>s+i.valor,0), sai=l.filter(i=>i.tipo==='despesa').reduce((s,i)=>s+i.valor,0);
  return seletorMes() + `
    <div class="seg" style="margin-bottom:12px">${[['todos','Todos'],['despesa','Gastos'],['receita','Extras / vendas']].map(([k,t])=>`<button class="${S.lanFiltro===k?'on':''}" data-a="filtro" data-v="${k}">${t}</button>`).join('')}</div>
    <div class="card"><div class="row"><span class="small mut sp">Avulsos do mês</span><span class="in small">+ ${brl(ent)}</span><span class="out small">− ${brl(sai)}</span></div>
    ${l.length? l.map(i=>linhaItem(i)).join('') : '<div class="empty">Nenhum lançamento avulso neste mês.<br>Use o + para registrar um gasto do dia a dia, uma venda ou um serviço extra.</div>'}</div>`;
}

function vCartoes(){
  const M=S.month;
  return seletorMes() + `<div class="top"><h1 class="sp">Cartões</h1><button class="btn" data-a="novo-cartao">+ Cartão</button></div>
  ${S.cart.length ? S.cart.map(c=>{
    const fat=itensMes(M).find(i=>i.k==='fat'&&i.id===c.id);
    const prox=[1,2,3].map(k=>{ const f=itensMes(M+k).find(i=>i.k==='fat'&&i.id===c.id); return `<div class="kpi"><span class="small mut">${shortIdx(M+k)}</span><b>${brl(f?f.valor:0)}</b></div>`; }).join('');
    const pagaM = k => S.fat.some(f=>f.cartao_id===c.id && idxOf(f.mes)===M+k);
    let compromisso=0;
    S.rec.filter(r=>r.cartao_id===c.id && r.natureza==='parcelado' && r.ativo).forEach(r=>{ for(let k=0;k<240;k++) if(ocorre(r,M+k) && !pagaM(k)) compromisso+=r.valor; });
    S.lan.filter(l=>l.cartao_id===c.id && l.tipo==='despesa').forEach(l=>{ const k=mesFaturaDaCompra(c,l.data)-M; if(k>=0 && !pagaM(k)) compromisso+=l.valor; });
    compromisso=r2(compromisso);
    return `<div class="card" style="border-left:4px solid ${esc(c.cor)};${c.ativo?'':'opacity:.5'}">
      <div class="row"><div class="sp"><h1 style="font-size:17px">${esc(c.nome)}</h1><div class="small mut">fecha dia ${c.dia_fechamento} · vence dia ${c.dia_vencimento}${c.limite?` · limite ${brl(c.limite)}`:''}</div></div>
        <button class="ed" data-a="editar-cartao" data-id="${c.id}" aria-label="Editar cartão">✎</button></div>
      <div class="item" data-a="abrir" data-k="fat" data-id="${c.id}" style="margin-top:6px">
        <div class="sp"><div class="small mut">Fatura de ${labelIdx(M)} · fecha ${fmtDia(fechFatura(c,M))} · vence ${fmtDia(vencFatura(c,M))}</div>
        <div style="font-size:22px;font-weight:800">${brl(fat?fat.valor:0)} ${fat&&fat.pago?'<span class="tag" style="background:#0f2a1a;color:#86efac">paga</span>':''}</div></div><span class="mut">›</span></div>
      <div class="kpis k3" style="margin-top:8px">${prox}</div>
      <div class="small mut" style="margin-top:8px">Parcelas e compras ainda a pagar: <b>${brl(compromisso)}</b>${c.limite?` · limite livre aprox.: <b class="${c.limite-compromisso>=0?'in':'out'}">${brl(c.limite-compromisso)}</b>`:''}</div>
      <button class="btn sec full" style="margin-top:10px" data-a="compra-cartao" data-id="${c.id}">+ Compra neste cartão</button>
    </div>`; }).join('')
  : '<div class="card empty">Cadastre seus cartões (Banco do Brasil, Nubank, Neon, Mercado Pago…) com o dia de fechamento e de vencimento. As compras e parcelas caem sozinhas na fatura certa.</div>'}`;
}

function abrirFatura(cid, M=S.month){
  const c=cartao(cid); if(!c) return;
  const f=itensMes(M).find(i=>i.k==='fat'&&i.id===cid) || {its:[],valor:0,soma:0,pago:false};
  const m = modal(`<div class="row"><h1 class="sp"><span class="dot" style="background:${esc(c.cor)}"></span>Fatura ${esc(c.nome)}</h1><button class="mbtn" data-close>✕</button></div>
    <div class="top" style="margin-top:10px"><button class="mbtn" id="fM">‹</button><div class="mname">${labelIdx(M)}</div><button class="mbtn" id="fP">›</button></div>
    <p class="small mut" style="margin-top:-6px">Fecha ${fmtDia(fechFatura(c,M))} · vence ${fmtDia(vencFatura(c,M))} ${f.pago?'· <b class="in">paga</b>':''}</p>
    <div class="fatbox"><span class="small mut">Valor da fatura de ${labelIdx(M)}</span><b>${brl(f.pago?f.valor:f.soma)}</b>
      ${f.pago?`<span class="tag" style="background:#0f2a1a;color:#86efac">paga${f.valor!==f.soma?` · total das parcelas ${brl(f.soma)}`:''}</span>`:'<span class="small mut">soma só das parcelas e compras deste mês</span>'}</div>
    ${f.its.length ? f.its.map(i=>`<div class="item" data-ed="${i.k}:${i.id}"><div class="sp"><div class="t">${esc(i.desc)}</div>
      <div class="meta">${i.parc&&i.parc.n&&i.parc.total?`<span>parcela ${i.parc.n} de ${i.parc.total}${i.parc.restantes?` · faltam ${i.parc.restantes}`:' · última'}</span>`:i.k==='rec'?'<span>todo mês</span>':`<span>compra em ${fmtDia(i.data)}</span>`}</div></div>
      <div class="v ${i.tipo==='receita'?'in':'out'}">${i.tipo==='receita'?'+':''}${brl(i.valor)}</div><button class="ed" aria-label="Editar">✎</button></div>`).join('')
      : '<div class="empty">Nenhuma compra nesta fatura.</div>'}
    ${f.its.length?(f.pago
      ? `<button class="btn red full" style="margin-top:12px" id="fUn">Desmarcar fatura paga</button>`
      : `<button class="btn full" style="margin-top:12px" id="fOk">Pagar fatura de ${MESL[M%12].toLowerCase()} · ${brl(f.soma)}</button>`):''}
    ${f.its.length?`<details class="dif" style="margin-top:10px"><summary class="small mut">Paguei um valor diferente</summary>
      <div class="row" style="margin-top:8px"><input class="inp" id="fV" inputmode="decimal" value="${String(f.pago?f.valor:f.soma).replace('.',',')}"><button class="btn sec" id="fOk2">Salvar</button></div></details>`:''}
    <div class="row" style="margin-top:10px"><button class="btn sec" style="flex:1" id="fAdd">+ Compra</button><button class="btn sec" style="flex:1" id="fEdC">✎ Cartão</button></div>`);
  m.querySelector('[data-close]').onclick=()=>fecharModal();
  m.querySelector('#fM').onclick=()=>{ m.remove(); abrirFatura(cid,M-1); };
  m.querySelector('#fP').onclick=()=>{ m.remove(); abrirFatura(cid,M+1); };
  m.querySelectorAll('[data-ed]').forEach(el=>el.onclick=()=>{ const [k,id]=el.dataset.ed.split(':'); m.remove(); k==='lan'?formLanc(S.lan.find(x=>x.id===id)):formRec(S.rec.find(x=>x.id===id)); });
  m.querySelector('#fAdd').onclick=()=>{ m.remove(); formLanc({forma:'Crédito', cartao_id:cid}); };
  m.querySelector('#fEdC').onclick=()=>{ m.remove(); formCartao(c); };
  const pagar=async v=>{
    try{ if(f.fp) Object.assign(f.fp, N(await DB.update('faturas_pagas',f.fp.id,{valor:v})));
         else S.fat.push(N(await DB.insert('faturas_pagas',{cartao_id:cid, mes:dateOfIdx(M), valor:v, pago_em:todayISO()})));
         fecharModal(); render(); toast('Fatura atualizada ✓'); }catch(e){erro(e);} };
  m.querySelector('#fOk')?.addEventListener('click',()=>pagar(f.soma));
  m.querySelector('#fOk2')?.addEventListener('click',()=>pagar(num(m.querySelector('#fV').value)));
  m.querySelector('#fUn')?.addEventListener('click',async()=>{ try{ await DB.remove('faturas_pagas',f.fp.id); S.fat=S.fat.filter(x=>x.id!==f.fp.id); fecharModal(); render(); }catch(e){erro(e);} });
}

const CART_PRESETS = {'Banco do Brasil':'#facc15','Nubank':'#a855f7','Neon':'#22d3ee','Mercado Pago':'#3b82f6'};
function formCartao(c={}){
  const novo=!c.id;
  const m = modal(`<div class="row"><h1 class="sp">${novo?'Novo cartão':'Editar cartão'}</h1><button class="mbtn" data-close>✕</button></div>
    ${novo?`<label>Escolha rápida</label><div class="cats" id="cPre">${Object.entries(CART_PRESETS).map(([n,cor])=>`<button type="button" class="cat" data-v="${n}"><i style="background:${cor}"></i>${n}</button>`).join('')}</div>`:''}
    <label>Nome</label><input class="inp" id="cN" value="${esc(c.nome||'')}" placeholder="ex: Nubank">
    <div class="two-col"><div><label>Dia de fechamento</label><input class="inp" id="cF" type="number" min="1" max="31" value="${c.dia_fechamento??''}" placeholder="ex: 3"></div>
    <div><label>Dia de vencimento</label><input class="inp" id="cV" type="number" min="1" max="31" value="${c.dia_vencimento??''}" placeholder="ex: 10"></div></div>
    <p class="small mut" style="margin:6px 0 0">Compras feitas a partir do dia do fechamento entram na fatura seguinte.</p>
    <label>Limite (opcional)</label><input class="inp" id="cL" inputmode="decimal" value="${c.limite!=null?String(c.limite).replace('.',','):''}" placeholder="0,00">
    <label>Cor</label><div class="row" id="cCor" style="flex-wrap:wrap">${[...new Set([...Object.values(CART_PRESETS),...CORES.slice(0,8)])].map(cor=>`<button type="button" class="chk" data-cor="${cor}" style="background:${cor};border-color:${(c.cor||'#7c5cff')===cor?'#fff':cor}"></button>`).join('')}</div>
    <label style="display:flex;gap:8px;align-items:center;color:var(--txt)"><input type="checkbox" id="cA" ${c.ativo!==false?'checked':''}> Cartão ativo</label>
    <div class="row" style="margin-top:16px">${novo?'':'<button class="btn red" id="cDel">Excluir</button>'}<span class="sp"></span><button class="btn" id="cOk">Salvar</button></div>`);
  let cor=c.cor||'#7c5cff';
  const marcaCor=()=>m.querySelectorAll('[data-cor]').forEach(x=>x.style.borderColor=x.dataset.cor===cor?'#fff':x.dataset.cor);
  m.querySelector('[data-close]').onclick=()=>fecharModal();
  m.querySelectorAll('[data-cor]').forEach(b=>b.onclick=()=>{cor=b.dataset.cor;marcaCor();});
  m.querySelector('#cPre')?.addEventListener('click',e=>{ const b=e.target.closest('[data-v]'); if(!b) return; m.querySelector('#cN').value=b.dataset.v; cor=CART_PRESETS[b.dataset.v]; marcaCor(); m.querySelector('#cF').focus(); });
  m.querySelector('#cOk').onclick=async()=>{
    const row={nome:m.querySelector('#cN').value.trim(), dia_fechamento:parseInt(m.querySelector('#cF').value), dia_vencimento:parseInt(m.querySelector('#cV').value),
      limite:m.querySelector('#cL').value.trim()?num(m.querySelector('#cL').value):null, cor, ativo:m.querySelector('#cA').checked};
    if(!row.nome) return toast('Informe o nome');
    if(!(row.dia_fechamento>=1&&row.dia_fechamento<=31&&row.dia_vencimento>=1&&row.dia_vencimento<=31)) return toast('Informe os dias de fechamento e vencimento (1 a 31)');
    try{ if(novo) S.cart.push(N(await DB.insert('cartoes',row))); else Object.assign(c, N(await DB.update('cartoes',c.id,row)));
      fecharModal(); render(); toast('Cartão salvo ✓'); }catch(e){erro(e);} };
  m.querySelector('#cDel')?.addEventListener('click',async()=>{ if(!confirm(`Excluir o cartão ${c.nome}? As compras e parcelas ligadas a ele continuam, mas sem cartão.`)) return;
    try{ await DB.remove('cartoes',c.id); S.cart=S.cart.filter(x=>x.id!==c.id); S.fat=S.fat.filter(x=>x.cartao_id!==c.id);
      S.rec.forEach(x=>{ if(x.cartao_id===c.id) x.cartao_id=null; }); S.lan.forEach(x=>{ if(x.cartao_id===c.id) x.cartao_id=null; });
      fecharModal(); render(); }catch(e){erro(e);} });
}

/* ---------- categorias ---------- */
function catPicker(id, atual){
  return `<div class="cats" id="${id}">${listaCats().map(n=>`<button type="button" class="cat ${n===atual?'on':''}" data-v="${esc(n)}"><i style="background:${corCat(n)}"></i>${esc(n)}</button>`).join('')}<button type="button" class="cat add" data-v="__nova">+ Nova</button></div>
    <div id="${id}N" style="display:none;margin-top:8px"><div class="row"><input class="inp" placeholder="Nome da nova categoria"><button type="button" class="btn">Criar</button></div>
    <div class="row" style="flex-wrap:wrap;margin-top:8px">${CORES.map((c,i)=>`<button type="button" class="chk" data-cor="${c}" style="background:${c};border-color:${i===0?'#fff':c};width:24px;height:24px"></button>`).join('')}</div></div>`;
}
function ligarCatPicker(m, id, inicial){
  let val=inicial||null, cor=CORES[0];
  const box=m.querySelector('#'+id), nova=m.querySelector('#'+id+'N');
  box.onclick=e=>{ const b=e.target.closest('[data-v]'); if(!b) return;
    if(b.dataset.v==='__nova'){ nova.style.display=nova.style.display==='none'?'block':'none'; nova.querySelector('input').focus(); return; }
    val = val===b.dataset.v ? null : b.dataset.v; box.querySelectorAll('.cat').forEach(x=>x.classList.toggle('on', x.dataset.v===val)); };
  nova.querySelectorAll('[data-cor]').forEach(b=>b.onclick=()=>{ cor=b.dataset.cor; nova.querySelectorAll('[data-cor]').forEach(x=>x.style.borderColor=x.dataset.cor===cor?'#fff':x.dataset.cor); });
  nova.querySelector('.btn').onclick=async()=>{ const nome=nova.querySelector('input').value.trim(); if(!nome) return;
    if(!S.cats.find(c=>c.nome.toLowerCase()===nome.toLowerCase())){ try{ S.cats.push(await DB.insert('categorias',{nome,cor})); }catch(e){ return erro(e); } }
    val=nome; const b=document.createElement('button'); b.type='button'; b.className='cat on'; b.dataset.v=nome; b.innerHTML=`<i style="background:${corCat(nome)}"></i>${esc(nome)}`;
    box.querySelectorAll('.cat').forEach(x=>x.classList.remove('on')); box.insertBefore(b, box.querySelector('.add')); nova.style.display='none'; nova.querySelector('input').value=''; };
  return ()=>val;
}
function vCategorias(){
  const uso=n=>S.rec.filter(r=>r.categoria===n).length+S.lan.filter(l=>l.categoria===n).length;
  return `<div class="card"><div class="row"><h2 class="sp" style="margin:0">Categorias (legendas)</h2><button class="btn sec" data-a="nova-cat">+ Nova</button></div>
    ${listaCats().map(n=>`<div class="item" data-a="editar-cat" data-v="${esc(n)}"><span class="dot" style="background:${corCat(n)};width:14px;height:14px"></span><div class="sp">${esc(n)}</div><span class="small mut">${uso(n)} itens</span><button class="ed" data-a="editar-cat" data-v="${esc(n)}">✎</button></div>`).join('')}</div>`;
}
function formCategoria(nome){
  const c=S.cats.find(x=>x.nome===nome), novo=!nome;
  const m = modal(`<div class="row"><h1 class="sp">${novo?'Nova categoria':'Editar categoria'}</h1><button class="mbtn" data-close>✕</button></div>
    <label>Nome</label><input class="inp" id="kN" value="${esc(nome||'')}">
    <label>Cor</label><div class="row" style="flex-wrap:wrap">${CORES.map(cr=>`<button type="button" class="chk" data-cor="${cr}" style="background:${cr};border-color:${(nome?corCat(nome):CORES[0])===cr?'#fff':cr}"></button>`).join('')}</div>
    ${novo?'':'<p class="small mut">Renomear muda o nome em todos os itens dessa categoria.</p>'}
    <div class="row" style="margin-top:16px">${novo?'':'<button class="btn red" id="kDel">Excluir</button>'}<span class="sp"></span><button class="btn" id="kOk">Salvar</button></div>`);
  let cor=nome?corCat(nome):CORES[0];
  m.querySelector('[data-close]').onclick=()=>fecharModal();
  m.querySelectorAll('[data-cor]').forEach(b=>b.onclick=()=>{ cor=b.dataset.cor; m.querySelectorAll('[data-cor]').forEach(x=>x.style.borderColor=x.dataset.cor===cor?'#fff':x.dataset.cor); });
  m.querySelector('#kOk').onclick=async()=>{ const nn=m.querySelector('#kN').value.trim(); if(!nn) return toast('Informe o nome');
    try{
      if(c) Object.assign(c, await DB.update('categorias',c.id,{nome:nn,cor})); else S.cats.push(await DB.insert('categorias',{nome:nn,cor}));
      if(nome && nn!==nome){
        for(const r of S.rec.filter(r=>r.categoria===nome)){ await DB.update('recorrencias',r.id,{categoria:nn}); r.categoria=nn; }
        for(const l of S.lan.filter(l=>l.categoria===nome)){ await DB.update('lancamentos',l.id,{categoria:nn}); l.categoria=nn; }
      }
      fecharModal(); render(); toast('Salvo ✓'); }catch(e){erro(e);} };
  m.querySelector('#kDel')?.addEventListener('click',async()=>{ if(!confirm(`Excluir a categoria "${nome}"? Os itens dela ficam como "Outros".`)) return;
    try{ if(c){ await DB.remove('categorias',c.id); S.cats=S.cats.filter(x=>x.id!==c.id); }
      for(const r of S.rec.filter(r=>r.categoria===nome)){ await DB.update('recorrencias',r.id,{categoria:null}); r.categoria=null; }
      for(const l of S.lan.filter(l=>l.categoria===nome)){ await DB.update('lancamentos',l.id,{categoria:null}); l.categoria=null; }
      fecharModal(); render(); }catch(e){erro(e);} });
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
  <p class="small mut" style="text-align:center">"Guardar" desconta do disponível do mês e "Retirar" devolve. "Ajustar" só corrige o saldo do banco.</p>`;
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
    ${hist.length?`<h2 style="margin-top:18px">Movimentações</h2>${hist.map(x=>`<div class="item"><div class="sp"><div class="small">${nomeTipo[x.tipo]}${movDeRec(x)?' · reserva programada':x.nota?' · '+esc(x.nota):''}</div><div class="small mut">${x.data.split('-').reverse().join('/')}</div></div><span class="${x.valor>=0?'in':'out'}">${x.valor>=0?'+':'−'} ${brl(Math.abs(x.valor))}</span><button class="chk" data-delmov="${x.id}" title="Apagar">✕</button></div>`).join('')}`:''}`);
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
function irPara(tab){ if(tab===S.tab){ render(); return; } S.tab=tab; history.pushState({tab}, ''); render(); scrollTo(0,0); }
function voltar(){ if (history.state && history.state.tab && history.length>1 && S.tab!=='home') history.back(); else { S.tab='home'; history.replaceState({tab:'home'},''); render(); } }
addEventListener('popstate', e=>{
  if (ignorarPop){ ignorarPop=false; return; }
  if (document.querySelector('.modal')){ fecharModal(true); return; }
  const st=e.state||{}; S.tab=st.tab||'home'; render(); scrollTo(0,0);
});
const dl = `<datalist id="cats">${CATEGORIAS.map(c=>`<option value="${c}">`).join('')}</datalist>`;

const FORMAS = [['Pix','⚡'],['Débito','▭'],['Dinheiro','💵'],['Boleto','▤'],['Crédito','💳'],['Outro','…']];
const BANCOS_PAG = ['Banco do Brasil','Nubank','Neon','Mercado Pago'];
function formaPicker(p, forma, banco){
  return `<label>Como paga / recebe?</label>
    <input type="hidden" id="${p}Forma" value="${esc(forma||'Pix')}"><input type="hidden" id="${p}Banco" value="${esc(banco||'')}">
    <div class="cats" id="${p}FormaC">${FORMAS.map(([f,ic])=>`<button type="button" class="cat ${ (forma||'Pix')===f?'on':''}" data-v="${f}">${ic} ${f}</button>`).join('')}</div>
    <div id="${p}BancoBox" style="margin-top:8px"><div class="small mut" style="margin-bottom:6px">De qual conta? (opcional)</div>
    <div class="cats" id="${p}BancoC">${BANCOS_PAG.map(b=>`<button type="button" class="cat ${banco===b?'on':''}" data-v="${b}"><i style="background:${corBanco(b)}"></i>${b}</button>`).join('')}</div></div>`;
}
function ligarFormaPicker(m, p, aoMudar){
  const fi=m.querySelector('#'+p+'Forma'), bi=m.querySelector('#'+p+'Banco'), bb=m.querySelector('#'+p+'BancoBox');
  const vis=()=>{ bb.style.display=['Pix','Débito'].includes(fi.value)?'block':'none'; };
  m.querySelector('#'+p+'FormaC').onclick=e=>{ const b=e.target.closest('[data-v]'); if(!b) return; fi.value=b.dataset.v;
    m.querySelectorAll('#'+p+'FormaC .cat').forEach(x=>x.classList.toggle('on',x===b)); vis(); aoMudar&&aoMudar(); };
  m.querySelector('#'+p+'BancoC').onclick=e=>{ const b=e.target.closest('[data-v]'); if(!b) return; bi.value = bi.value===b.dataset.v ? '' : b.dataset.v;
    m.querySelectorAll('#'+p+'BancoC .cat').forEach(x=>x.classList.toggle('on',x.dataset.v===bi.value)); };
  vis();
  return ()=>({forma:fi.value, banco:['Pix','Débito'].includes(fi.value)?(bi.value||null):null});
}
function opcoesCartao(sel){ return S.cart.filter(c=>c.ativo||c.id===sel).map(c=>`<option value="${c.id}" ${sel===c.id?'selected':''}>${esc(c.nome)} (fecha ${c.dia_fechamento} · vence ${c.dia_vencimento})</option>`).join(''); }

const VMODOS=[['parcela','Valor da parcela'],['total','Total da compra'],['falta','O que falta pagar']];
const segValor = id => `<label>O valor que você digitou é…</label><div class="seg" id="${id}">${VMODOS.map(([k,t],i)=>`<button type="button" data-v="${k}" class="${i===0?'on':''}">${t}</button>`).join('')}</div>`;
function valorParcela(modo, v, pi, tot){ if(!tot) return v; if(modo==='total') return r2(v/tot); if(modo==='falta') return r2(v/Math.max(1,tot-pi+1)); return v; }
function bancosReserva(){ return [...new Set([...BANCOS_PAG, ...S.res.map(r=>r.banco)])]; }
function bancoPicker(id, sel){ return `<div class="cats" id="${id}">${bancosReserva().map(b=>`<button type="button" class="cat ${sel===b?'on':''}" data-v="${esc(b)}"><i style="background:${corBanco(b)}"></i>${esc(b)}</button>`).join('')}</div>`; }
function ligarBancoPicker(m,id,sel){ let v=sel||null; m.querySelector('#'+id).onclick=e=>{ const b=e.target.closest('[data-v]'); if(!b) return; v=b.dataset.v; m.querySelectorAll('#'+id+' .cat').forEach(x=>x.classList.toggle('on',x===b)); }; return ()=>v; }

function formLanc(l={}){
  const novo=!l.id; let t=l.tipo||'despesa';
  const forma0 = l.forma || (l.cartao_id?'Crédito':'Pix');
  const m = modal(`<div class="row"><h1 class="sp">${novo?'Adicionar':'Editar'}</h1><button class="mbtn" data-close>✕</button></div>
    <div class="seg tipo3" style="margin-top:12px" id="fTipo">
      <button type="button" data-v="despesa" class="${t==='despesa'?'on':''}">− Saída</button>
      <button type="button" data-v="receita" class="${t==='receita'?'on':''}">+ Entrada</button>
      ${novo?`<button type="button" data-v="reserva" class="${t==='reserva'?'on':''}">→ Reserva</button>`:''}</div>
    <div class="two-col"><div><label id="fValL">Valor (R$)</label><input class="inp" id="fVal" inputmode="decimal" value="${l.valor!=null?String(l.valor).replace('.',','):''}" placeholder="0,00"></div>
    <div><label id="fDataL">Data</label><input class="inp" type="date" id="fData" value="${l.data||(idxOf(todayISO())===S.month?todayISO():dateOfIdx(S.month))}"></div></div>
    <label>Descrição <span class="small">(opcional)</span></label><input class="inp" id="fDesc" value="${esc(l.descricao||'')}" placeholder="ex: lanche, iFood, corte de cabelo">
    <div id="fResBox" style="display:none"><label>Guardar em qual banco?</label>${bancoPicker('fResB', null)}</div>
    <div id="fFormaBox">${formaPicker('f', forma0, l.banco)}
      <div id="fCartBox" style="display:none">
        ${S.cart.length?`<label>Cartão</label><select class="inp" id="fCart">${opcoesCartao(l.cartao_id)}</select>`:'<p class="small warn" style="margin-top:10px">Nenhum cartão cadastrado. Cadastre em Menu → Cartões.</p>'}
      </div></div>
    ${novo?`<label>Acontece</label>
    <div class="seg" id="fModo"><button type="button" data-v="uma" class="on">Uma vez</button><button type="button" data-v="repete">Repete</button><button type="button" data-v="parc" id="fModoParc">Parcelado</button></div>
    <div id="fRepBox" style="display:none"><label>Frequência</label><select class="inp" id="fRep">${Object.entries(FREQ).map(([k,[tt]])=>`<option value="${k}">${tt}</option>`).join('')}</select>
      <label>Até quando? <span class="small">(opcional)</span></label><input class="inp" type="month" id="fAte"></div>
    <div id="fParcBox" style="display:none"><div class="two-col"><div><label>Estou na parcela</label><input class="inp" id="fPI" type="number" min="1" value="1"></div>
      <div><label>Total de parcelas</label><input class="inp" id="fTot" type="number" min="1" placeholder="ex: 60"></div></div>
      ${segValor('fVM')}</div>`:''}
    <p class="small mut" id="fInfo" style="margin:10px 0 0"></p>
    <label style="display:flex;gap:8px;align-items:center;color:var(--txt)" id="fPagoBox"><input type="checkbox" id="fPago" ${l.pago!==false?'checked':''}> <span id="fPagoT">Já paguei</span></label>
    <div class="row" style="margin-top:16px">${novo?'':'<button class="btn red" id="fDel">Excluir</button>'}<span class="sp"></span><button class="btn" id="fSave">Salvar</button></div>`);
  const $m=s=>m.querySelector(s); let modo='uma';
  const getResB=ligarBancoPicker(m,'fResB',null);
  const getForma=ligarFormaPicker(m,'f',()=>atualiza());
  const atualiza=()=>{
    const res=t==='reserva', cred=!res && $m('#fForma').value==='Crédito', c=cred && $m('#fCart') && cartao($m('#fCart').value);
    $m('#fResBox').style.display=res?'block':'none'; $m('#fFormaBox').style.display=res?'none':'block';
    $m('#fCartBox').style.display=cred?'block':'none';
    if($m('#fModoParc')) $m('#fModoParc').style.display=res?'none':''; if(res&&modo==='parc'){ modo='uma'; marcaModo(); }
    $m('#fRepBox') && ($m('#fRepBox').style.display=modo==='repete'?'block':'none');
    $m('#fParcBox') && ($m('#fParcBox').style.display=modo==='parc'?'block':'none');

    $m('#fPagoBox').style.display=(cred||res||modo!=='uma')?'none':'flex';
    $m('#fPagoT').textContent=t==='receita'?'Já recebi':'Já paguei';
    const vm=vmodo, pi=parseInt($m('#fPI')?.value)||1, tot=parseInt($m('#fTot')?.value)||0, v=num($m('#fVal').value);
    $m('#fValL').textContent = modo==='parc' ? {parcela:'Valor da parcela (R$)',total:'Total da compra (R$)',falta:'Quanto falta pagar (R$)'}[vm] : modo==='repete' ? 'Valor por vez (R$)' : 'Valor (R$)';
    $m('#fDataL').textContent = modo==='parc' ? (cred?'Data da compra':'Vencimento desta parcela') : modo==='repete' ? 'Primeira data' : 'Data';
    const data=$m('#fData').value; let info='';
    if (modo==='parc' && tot){ const base = c&&data ? mesFaturaDaCompra(c,data) : data ? idxOf(data) : S.month; const fim = base + (tot-pi);
      const vp=valorParcela(vm,v,pi,tot);
      info = `<b>${brl(vp)} por mês</b> · parcela ${pi} de ${tot} · ${tot-pi>0?`faltam ${tot-pi} depois desta`:'é a última'} · última em <b>${labelIdx(fim)}</b> · total restante ${brl(vp*(tot-pi+1))}${c?` · nas faturas do ${esc(c.nome)}`:''}.`; }
    else if (c && data) info = `Cai na fatura de <b>${labelIdx(mesFaturaDaCompra(c,data))}</b> (vence ${fmtDia(vencFatura(c,mesFaturaDaCompra(c,data)))}).`;
    else if (res) info = 'O valor vai para o saldo do banco escolhido (aba Guardado) e conta como reserva no mês.';
    $m('#fInfo').innerHTML=info;
  };
  let vmodo='parcela';
  $m('#fVM')?.addEventListener('click',e=>{ const b=e.target.closest('button'); if(!b) return; vmodo=b.dataset.v; m.querySelectorAll('#fVM button').forEach(x=>x.classList.toggle('on',x===b)); atualiza(); });
  const marcaModo=()=>m.querySelectorAll('#fModo button').forEach(x=>x.classList.toggle('on',x.dataset.v===modo));
  $m('#fModo')?.addEventListener('click',e=>{ const b=e.target.closest('button'); if(!b) return; modo=b.dataset.v; marcaModo(); atualiza(); });
  $m('#fTipo').onclick=e=>{ const b=e.target.closest('button'); if(!b) return; t=b.dataset.v; m.querySelectorAll('#fTipo button').forEach(x=>x.classList.toggle('on',x===b)); atualiza(); };
  ['#fVal','#fData','#fCart','#fPI','#fTot','#fRep'].forEach(s=>{ const el=$m(s); if(el){ el.addEventListener('input',atualiza); el.addEventListener('change',atualiza); } });
  atualiza();
  $m('[data-close]').onclick=()=>fecharModal();
  $m('#fSave').onclick=async()=>{
    const data=$m('#fData').value, descricao=$m('#fDesc').value.trim()||null, valor=num($m('#fVal').value);
    if(!valor) return toast('Informe o valor'); if(!data) return toast('Informe a data');
    const d=parseDate(data);
    try{
      if (t==='reserva'){
        const banco=getResB(); if(!banco) return toast('Escolha o banco da reserva');
        if (modo==='repete'){
          const ate=$m('#fAte').value;
          S.rec.push(N(await DB.insert('recorrencias',{tipo:'reserva', natureza:'fixo', frequencia:$m('#fRep').value, descricao, valor, regra_dia:'dia_fixo', dia:d.getDate(), dia_semana:d.getDay(),
            inicio:dateOfIdx(idxOf(data)), fim:ate?ate+'-01':null, banco, forma:null, cartao_id:null, ativo:true})));
        } else {
          const rs=await reservaDoBanco(banco);
          S.rmov.push(N(await DB.insert('reservas_mov',{reserva_id:rs.id, tipo:'deposito', valor, data, nota:descricao})));
        }
      } else {
        const {forma, banco}=getForma(), cred=forma==='Crédito', cid=cred&&$m('#fCart')?$m('#fCart').value:null, c=cid&&cartao(cid);
        if (novo && modo==='parc'){
          const pi=Math.max(1,parseInt($m('#fPI').value)||1), tot=parseInt($m('#fTot').value);
          if(!tot || tot<pi) return toast('Informe o total de parcelas');
          const vp = valorParcela(vmodo, valor, pi, tot);
          S.rec.push(N(await DB.insert('recorrencias',{tipo:t, natureza:'parcelado', frequencia:'mensal', descricao, valor:vp, regra_dia:'dia_fixo', dia:c?null:d.getDate(),
            inicio:dateOfIdx(c?mesFaturaDaCompra(c,data):idxOf(data)), fim:null, parcela_inicial:pi, total_parcelas:tot, cartao_id:cid, forma, banco, ativo:true})));
        } else if (novo && modo==='repete'){
          const ate=$m('#fAte').value;
          S.rec.push(N(await DB.insert('recorrencias',{tipo:t, natureza:'fixo', frequencia:$m('#fRep').value, descricao, valor, regra_dia:'dia_fixo', dia:d.getDate(), dia_semana:d.getDay(),
            inicio:dateOfIdx(c?mesFaturaDaCompra(c,data):idxOf(data)), fim:ate?ate+'-01':null, cartao_id:cid, forma, banco, ativo:true})));
        } else {
          const row={tipo:t, descricao, valor, data, forma, banco, cartao_id:cid, pago: c ? true : $m('#fPago').checked};
          if(novo) S.lan.push(N(await DB.insert('lancamentos',row))); else Object.assign(l, N(await DB.update('lancamentos',l.id,row)));
        }
      }
      fecharModal(); render(); toast('Salvo ✓');
    }catch(e){erro(e);}
  };
  $m('#fDel')?.addEventListener('click',async()=>{ if(!confirm('Excluir este lançamento?')) return;
    try{ await DB.remove('lancamentos',l.id); S.lan=S.lan.filter(x=>x.id!==l.id); fecharModal(); render(); }catch(e){erro(e);} });
  if(novo) setTimeout(()=>$m('#fVal').focus(),50);
}

function formMovEdit(x){
  const rs=resDe(x.reserva_id);
  const m = modal(`<div class="row"><h1 class="sp">${x.valor>=0?'Reserva':'Retirada'} · ${esc(rs?rs.banco:'')}</h1><button class="mbtn" data-close>✕</button></div>
    <div class="two-col"><div><label>Valor (R$)</label><input class="inp" id="xV" inputmode="decimal" value="${String(Math.abs(x.valor)).replace('.',',')}"></div>
    <div><label>Data</label><input class="inp" type="date" id="xD" value="${x.data}"></div></div>
    <label>Descrição (opcional)</label><input class="inp" id="xN" value="${esc(x.nota||'')}">
    <div class="row" style="margin-top:16px"><button class="btn red" id="xDel">Excluir</button><span class="sp"></span><button class="btn" id="xOk">Salvar</button></div>`);
  m.querySelector('[data-close]').onclick=()=>fecharModal();
  m.querySelector('#xOk').onclick=async()=>{ const v=num(m.querySelector('#xV').value); if(!v) return toast('Informe o valor');
    try{ Object.assign(x, N(await DB.update('reservas_mov',x.id,{valor:x.valor>=0?v:-v, data:m.querySelector('#xD').value, nota:m.querySelector('#xN').value.trim()||null}))); fecharModal(); render(); }catch(e){erro(e);} };
  m.querySelector('#xDel').onclick=async()=>{ if(!confirm('Excluir esta movimentação? O saldo do banco volta ao que era.')) return;
    try{ await DB.remove('reservas_mov',x.id); S.rmov=S.rmov.filter(y=>y.id!==x.id); fecharModal(); render(); }catch(e){erro(e);} };
}

function formRec(r={}){
  const novo=!r.id; const tipo=r.tipo||'despesa', nat=r.natureza||'fixo', freq=r.frequencia||'mensal';
  const m = modal(`<div class="row"><h1 class="sp">${novo?'Nova conta':'Editar conta'}</h1><button class="mbtn" data-close>✕</button></div>
    <div class="seg tipo3" style="margin-top:12px" id="rTipo"><button type="button" data-v="despesa" class="${tipo==='despesa'?'on':''}">− Saída</button><button type="button" data-v="receita" class="${tipo==='receita'?'on':''}">+ Entrada</button><button type="button" data-v="reserva" class="${tipo==='reserva'?'on':''}">→ Reserva</button></div>
    <div class="seg" style="margin-top:8px" id="rNat"><button type="button" data-v="fixo" class="${nat==='fixo'?'on':''}">Recorrente</button><button type="button" data-v="parcelado" class="${nat==='parcelado'?'on':''}">Parcelada</button></div>
    <label>Descrição <span class="small">(opcional)</span></label><input class="inp" id="rDesc" value="${esc(r.descricao||'')}" placeholder="ex: consórcio moto, salário, internet">
    <div class="two-col"><div><label id="rValL">Valor (R$)</label><input class="inp" id="rVal" inputmode="decimal" value="${r.valor!=null?String(r.valor).replace('.',','):''}" placeholder="0,00"></div>
    <div><label>Frequência</label><select class="inp" id="rFreq">${Object.entries(FREQ).map(([k,[t]])=>`<option value="${k}" ${freq===k?'selected':''}>${t}</option>`).join('')}</select></div></div>
    <div id="rResBox" style="display:none"><label>Guardar em qual banco?</label>${bancoPicker('rResB', r.banco)}</div>
    <div id="rFormaBox">${formaPicker('r', r.forma || (r.cartao_id?'Crédito':(tipo==='receita'?'Pix':'Pix')), r.banco)}
    <div id="rCartBox" style="display:none">${S.cart.length?`<label>Qual cartão?</label><select class="inp" id="rCart">${opcoesCartao(r.cartao_id)}</select>`:'<p class="small warn" style="margin-top:8px">Nenhum cartão cadastrado (Menu → Cartões).</p><input type="hidden" id="rCart" value="">'}</div></div>
    <div id="rVencBox"><div class="two-col"><div><label>Vencimento</label><select class="inp" id="rRegra"><option value="dia_fixo" ${r.regra_dia!=='dia_util'?'selected':''}>Dia do mês</option><option value="dia_util" ${r.regra_dia==='dia_util'?'selected':''}>Nº dia útil</option></select></div>
    <div id="rDiaBox"><label>Dia</label><input class="inp" id="rDia" type="number" min="1" max="31" value="${r.dia??''}" placeholder="ex: 10"></div>
    <div id="rSemBox" style="display:none"><label>Dia da semana</label><select class="inp" id="rSem">${DSEM.map((d,i)=>`<option value="${i}" ${(r.dia_semana??1)===i?'selected':''}>${d}</option>`).join('')}</select></div></div></div>
    <p class="small mut" id="rCartInfo" style="margin:8px 0 0"></p>
    <label id="rIniL">Começa em (mês)</label><input class="inp" type="month" id="rIni" value="${r.inicio?r.inicio.slice(0,7):monthInputOfIdx(S.month)}">
    <div id="rParc" style="display:${nat==='parcelado'?'block':'none'}">
      <div class="two-col"><div><label>Nº da parcela nesse mês</label><input class="inp" id="rPI" type="number" min="1" value="${r.parcela_inicial??''}" placeholder="ex: 6"></div>
      <div><label>Total de parcelas</label><input class="inp" id="rTot" type="number" min="1" value="${r.total_parcelas??''}" placeholder="ex: 60"></div></div>
      ${segValor('rVM')}
      <p class="small mut" id="rParcInfo" style="margin:6px 0 0"></p></div>
    <label>Termina em <span class="small">(opcional)</span></label><input class="inp" type="month" id="rFim" value="${r.fim?r.fim.slice(0,7):''}">
    <label>Observação</label><input class="inp" id="rObs" value="${esc(r.observacao||'')}">
    <label style="display:flex;gap:8px;align-items:center;color:var(--txt)"><input type="checkbox" id="rAtivo" ${r.ativo!==false?'checked':''}> Ativa</label>
    <div class="row" style="margin-top:16px">${novo?'':'<button class="btn red" id="rDel">Excluir</button>'}<span class="sp"></span><button class="btn" id="rSave">Salvar</button></div>
    ${novo?'':`<div class="row" style="margin-top:10px">${nat==='parcelado'?'<button class="btn sec" style="flex:1" id="rAnt">Antecipar parcelas</button>':''}<button class="btn sec" style="flex:1" id="rNV">Novo valor a partir de ${shortIdx(S.month)}</button></div>`}`);
  let t=tipo, n=nat; const $m=s=>m.querySelector(s); const getResB=ligarBancoPicker(m,'rResB',r.banco);
  const atualiza=()=>{
    const res=t==='reserva'; $m('#rResBox').style.display=res?'block':'none'; $m('#rFormaBox').style.display=res?'none':'block';
    if(res && n==='parcelado'){ n='fixo'; m.querySelectorAll('#rNat button').forEach(x=>x.classList.toggle('on',x.dataset.v==='fixo')); $m('#rParc').style.display='none'; }
    const cred=!res && $m('#rForma').value==='Crédito'; $m('#rCartBox').style.display=cred?'block':'none';
    const fr=$m('#rFreq').value, cid=cred?$m('#rCart').value:'', c=cid&&cartao(cid);
    $m('#rVencBox').style.display = c ? 'none' : 'block';
    $m('#rDiaBox').style.display = fr==='semanal'?'none':'block'; $m('#rSemBox').style.display = fr==='semanal'?'block':'none';
    $m('#rRegra').parentElement.style.display = fr==='semanal'?'none':'block';
    $m('#rCartInfo').innerHTML = c ? `Entra na fatura do ${esc(c.nome)} (vence dia ${c.dia_vencimento}). "Começa em" = mês da primeira fatura.` : fr==='quinzenal' ? 'Conta 2 vezes no mês (no dia informado e 15 dias depois).' : fr==='semanal' ? 'Conta toda semana: o valor do mês = valor × nº de semanas.' : '';
    $m('#rValL').textContent = n==='parcelado' ? 'Valor da parcela (R$)' : fr==='mensal' ? 'Valor por mês (R$)' : 'Valor por vez (R$)';
    const pi=parseInt($m('#rPI').value), tot=parseInt($m('#rTot').value), ini=$m('#rIni').value;
    const vp=valorParcela(rvmodo, num($m('#rVal').value), pi||1, tot);
    if(n==='parcelado') $m('#rValL').textContent={parcela:'Valor da parcela (R$)',total:'Total da compra (R$)',falta:'Quanto falta pagar (R$)'}[rvmodo];
    $m('#rParcInfo').innerHTML = n==='parcelado' && tot && ini ? `<b>${brl(vp)} por mês</b> · última parcela em <b>${labelIdx(idxOf(ini+'-01')+(tot-(pi||1))*(FREQ[fr]||FREQ.mensal)[1])}</b> · faltam ${tot-(pi||1)} depois desta · total restante ${brl(vp*(tot-(pi||1)+1))}.` : 'Não sabe o total? Deixe em branco e preencha "Termina em".';
  };
  const getForma=ligarFormaPicker(m,'r',()=>atualiza());
  let rvmodo='parcela';
  $m('#rVM').addEventListener('click',e=>{ const b=e.target.closest('button'); if(!b) return; rvmodo=b.dataset.v; m.querySelectorAll('#rVM button').forEach(x=>x.classList.toggle('on',x===b)); atualiza(); });
  ['#rFreq','#rCart','#rPI','#rTot','#rIni','#rVal'].forEach(s=>{ $m(s)?.addEventListener('input',atualiza); $m(s)?.addEventListener('change',atualiza); });
  $m('[data-close]').onclick=()=>fecharModal();
  $m('#rAnt')?.addEventListener('click',()=>{fecharModal();formAntecipar(r);});
  $m('#rNV')?.addEventListener('click',()=>{fecharModal();formNovoValor(r);});
  const seg=(id,cb)=>$m(id).onclick=e=>{const b=e.target.closest('button'); if(!b) return; m.querySelectorAll(id+' button').forEach(x=>x.classList.toggle('on',x===b)); cb(b.dataset.v);};
  seg('#rTipo',v=>{t=v; atualiza();}); seg('#rNat',v=>{n=v; $m('#rParc').style.display=v==='parcelado'?'block':'none'; atualiza();});
  atualiza();
  $m('#rSave').onclick=async()=>{
    const ini=$m('#rIni').value, fim=$m('#rFim').value, pi=parseInt($m('#rPI').value), tot=parseInt($m('#rTot').value), dia=parseInt($m('#rDia').value); let {forma, banco}=getForma(); let cid=forma==='Crédito'?($m('#rCart').value||null):null;
    if (t==='reserva'){ banco=getResB(); forma=null; cid=null; if(!banco) return toast('Escolha o banco da reserva'); }
    const row={tipo:t, natureza:n, frequencia:$m('#rFreq').value, descricao:$m('#rDesc').value.trim()||null, valor: n==='parcelado' ? valorParcela(rvmodo, num($m('#rVal').value), isNaN(pi)?1:pi, isNaN(tot)?0:tot) : num($m('#rVal').value),
      regra_dia:$m('#rRegra').value, dia:isNaN(dia)?null:dia, dia_semana:parseInt($m('#rSem').value), cartao_id:cid, forma, banco, inicio:ini?ini+'-01':null,
      fim:fim?fim+'-01':null, parcela_inicial:n==='parcelado'&&!isNaN(pi)?pi:null, total_parcelas:n==='parcelado'&&!isNaN(tot)?tot:null,
      observacao:$m('#rObs').value.trim()||null, ativo:$m('#rAtivo').checked};
    if(!row.inicio) return toast('Preencha o mês de início');
    if(!row.valor) return toast('Informe o valor');
    if(row.total_parcelas && !row.fim) row.parcela_inicial ||= 1;
    try{ if(novo) S.rec.push(N(await DB.insert('recorrencias',row))); else Object.assign(r, N(await DB.update('recorrencias',r.id,row)));
      fecharModal(); render(); toast('Salvo ✓'); }catch(e){erro(e);} };
  $m('#rDel')?.addEventListener('click',async()=>{ if(!confirm('Excluir esta conta e o histórico de pagamentos dela?')) return;
    try{ await DB.remove('recorrencias',r.id); S.rec=S.rec.filter(x=>x.id!==r.id); S.pag=S.pag.filter(x=>x.recorrencia_id!==r.id); fecharModal(); render(); }catch(e){erro(e);} });
}

function abrirItemRec(id){
  const r=S.rec.find(x=>x.id===id), M=S.month, i=itensBase(M).find(x=>x.k==='rec'&&x.id===id); if(!i || i.cart) return formRec(r);
  const ver = r.tipo==='receita'?'recebido':r.tipo==='reserva'?'guardado':'pago';
  const m = modal(`<div class="row"><h1 class="sp">${esc(rotulo(r.tipo,r.descricao))}</h1><button class="mbtn" data-close>✕</button></div>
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
  m.querySelector('#pDel').onclick=async()=>{ if(!confirm(`Excluir "${rotulo(r.tipo,r.descricao)}" de todos os meses?`)) return;
    try{ await DB.remove('recorrencias',r.id); S.rec=S.rec.filter(x=>x.id!==r.id); S.pag=S.pag.filter(x=>x.recorrencia_id!==r.id); fecharModal(); render(); toast('Excluída'); }catch(e){erro(e);} };
  m.querySelector('#pOk').onclick=async()=>{ const v=num(m.querySelector('#pVal').value);
    if (r.tipo==='reserva' && !i.p){ fecharModal(); return toggle('rec', r.id); }
    try{ if(i.p) Object.assign(i.p, N(await DB.update('pagamentos',i.p.id,{valor:v})));
         else S.pag.push(N(await DB.insert('pagamentos',{recorrencia_id:r.id, mes:dateOfIdx(M), valor:v, pago_em:todayISO()})));
         fecharModal(); render(); }catch(e){erro(e);} };
  m.querySelector('#pUn')?.addEventListener('click',async()=>{ try{ await DB.remove('pagamentos',i.p.id); S.pag=S.pag.filter(x=>x.id!==i.p.id); fecharModal(); render(); }catch(e){erro(e);} });
}

/* Antecipar: paga N parcelas do fim agora; a conta passa a terminar N meses antes */
function formAntecipar(r){
  const M=S.month, e=recFim(r);
  if (e===null) return toast('Informe o total de parcelas ou o mês final da conta primeiro');
  const st=passo(r), base=Math.max(M, idxOf(r.inicio)), disp=Math.floor((e-base)/st); // parcelas depois do mês atual
  if (disp<1) return toast('Não há parcelas futuras para antecipar');
  const m = modal(`<div class="row"><h1 class="sp">Antecipar parcelas</h1><button class="mbtn" data-close>✕</button></div>
    <p class="mut small">${esc(rotulo(r.tipo,r.descricao))} · ${brl(r.valor)}/mês · hoje termina em <b>${shortIdx(e)}</b> · ${disp} parcela(s) depois de ${shortIdx(base)}</p>
    <div class="two-col"><div><label>Quantas parcelas</label><input class="inp" id="aN" type="number" min="1" max="${disp}" value="1"></div>
    <div><label>Valor pago (R$)</label><input class="inp" id="aV" inputmode="decimal" value="${String(r.valor).replace('.',',')}"></div></div>
    <p class="small mut" style="margin:6px 0 0">Se teve desconto, coloque o valor que realmente pagou.</p>
    <label>Data do pagamento</label><input class="inp" type="date" id="aD" value="${todayISO()}">
    <label style="display:flex;gap:8px;align-items:center;color:var(--txt)"><input type="checkbox" id="aL" checked> Lançar como gasto na data do pagamento</label>
    <p class="small" id="aRes" style="margin-top:12px"></p>
    <button class="btn full" style="margin-top:8px" id="aOk">Confirmar antecipação</button>`);
  const nEl=m.querySelector('#aN'), vEl=m.querySelector('#aV');
  const upd=()=>{ const n=Math.max(1,Math.min(disp,parseInt(nEl.value)||1)); m.querySelector('#aRes').innerHTML=`Depois disso a conta passa a terminar em <b class="in">${shortIdx(e-n*st)}</b>.`; };
  nEl.oninput=()=>{ const n=Math.max(1,Math.min(disp,parseInt(nEl.value)||1)); vEl.value=String(Math.round(n*r.valor*100)/100).replace('.',','); upd(); }; upd();
  m.querySelector('[data-close]').onclick=()=>fecharModal();
  m.querySelector('#aOk').onclick=async()=>{
    const n=Math.max(1,Math.min(disp,parseInt(nEl.value)||1)), v=num(vEl.value), d=m.querySelector('#aD').value||todayISO();
    const obs=`Antecipou ${n} parcela(s) em ${d.split('-').reverse().join('/')} (${brl(v)})`;
    try{
      Object.assign(r, N(await DB.update('recorrencias', r.id, {fim:dateOfIdx(e-n*st), observacao: r.observacao ? r.observacao+' · '+obs : obs})));
      if (m.querySelector('#aL').checked) S.lan.push(N(await DB.insert('lancamentos',{tipo:'despesa', descricao:`Antecipação: ${rotulo(r.tipo,r.descricao)} (${n}x)`, categoria:r.categoria, valor:v, data:d, forma:'Pix', pago:true})));
      fecharModal(); render(); toast('Antecipação registrada ✓');
    }catch(err){erro(err);}
  };
}

/* Novo valor a partir do mês aberto (o histórico anterior fica com o valor antigo) */
function formNovoValor(r){
  const M=Math.max(S.month, idxOf(r.inicio));
  const m = modal(`<div class="row"><h1 class="sp">Novo valor</h1><button class="mbtn" data-close>✕</button></div>
    <p class="mut small">${esc(rotulo(r.tipo,r.descricao))} · valor atual ${brl(r.valor)}</p>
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
    const M=S.month;
    if(k==='lan'){ const l=S.lan.find(x=>x.id===id); Object.assign(l, N(await DB.update('lancamentos',id,{pago:!l.pago}))); }
    else if(k==='fat'){ const f=itensMes(M).find(i=>i.k==='fat'&&i.id===id);
      if(f.fp){ await DB.remove('faturas_pagas',f.fp.id); S.fat=S.fat.filter(x=>x.id!==f.fp.id); }
      else S.fat.push(N(await DB.insert('faturas_pagas',{cartao_id:id, mes:dateOfIdx(M), valor:f.soma, pago_em:todayISO()}))); }
    else { const p=S.pag.find(x=>x.recorrencia_id===id && idxOf(x.mes)===M), rr=S.rec.find(x=>x.id===id), nota=`rec:${id}:${monthInputOfIdx(M)}`;
      if (rr.tipo==='reserva'){
        if(p){ await DB.remove('pagamentos',p.id); S.pag=S.pag.filter(x=>x.id!==p.id);
          for(const mv of S.rmov.filter(x=>x.nota===nota)){ await DB.remove('reservas_mov',mv.id); S.rmov=S.rmov.filter(x=>x.id!==mv.id); } }
        else { const i=itensBase(M).find(x=>x.k==='rec'&&x.id===id), v=i?i.valor:rr.valor, rs=await reservaDoBanco(rr.banco||'Reserva');
          S.pag.push(N(await DB.insert('pagamentos',{recorrencia_id:id, mes:dateOfIdx(M), valor:v, pago_em:todayISO()})));
          S.rmov.push(N(await DB.insert('reservas_mov',{reserva_id:rs.id, tipo:'deposito', valor:v, data:todayISO(), nota}))); }
        return render();
      }
      if(p){ await DB.remove('pagamentos',p.id); S.pag=S.pag.filter(x=>x.id!==p.id); }
      else { const i=itensBase(M).find(x=>x.k==='rec'&&x.id===id); S.pag.push(N(await DB.insert('pagamentos',{recorrencia_id:id, mes:dateOfIdx(M), valor:i?i.valor:S.rec.find(x=>x.id===id).valor, pago_em:todayISO()}))); } }
    render();
  }catch(e){erro(e);}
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
  const mes = itensMes(M).map(i=>i.k==='fat'?{...i,cat:'Cartão',parc:null}:i).map(i=>({Data:i.data?fmtDia(i.data):'', Descrição:i.desc, Tipo:i.tipo==='receita'?'Entrada':'Saída', Categoria:i.cat,
    Parcela: i.parc&&i.parc.n&&i.parc.total?`${i.parc.n}/${i.parc.total}`:'', Valor:i.tipo==='receita'?i.valor:-i.valor, Situação:est(i)}));
  const t=totais(M); mes.push({}, {Descrição:'Entradas',Valor:t.entradas},{Descrição:'Saídas',Valor:-t.saidas},{Descrição:'Sobra prevista',Valor:t.sobra});
  XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(mes), shortIdx(M).replace('/','-'));
  XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(S.rec.map(r=>{const f=recFim(r);return {Descrição:r.descricao,Tipo:r.tipo,Natureza:r.natureza,Categoria:r.categoria,Grupo:r.grupo,Valor:r.valor,
    Vencimento:r.regra_dia==='dia_util'?`${r.dia}º dia útil`:(r.dia||''),Início:shortIdx(idxOf(r.inicio)),Fim:f!=null?shortIdx(f):'',Parcelas:r.total_parcelas||'',Observação:r.observacao||''};})), 'Contas');
  XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(S.lan.slice().sort((a,b)=>a.data.localeCompare(b.data)).map(l=>({Data:l.data,Descrição:l.descricao,Tipo:l.tipo,Categoria:l.categoria,Forma:l.forma,Valor:l.tipo==='receita'?l.valor:-l.valor,Situação:l.pago?'OK':'Pendente'}))), 'Lançamentos');
  XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet([...Array(12)].map((_,i)=>{const x=totais(M+i);return {Mês:shortIdx(M+i),Entradas:x.entradas,Saídas:x.saidas,'Fixas':x.fixas,'Parcelas':x.parcelas,'Variáveis':x.variaveis,Sobra:x.sobra};})), 'Projeção 12 meses');
  XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(S.metas.map(m=>({Projeto:m.nome,Objetivo:m.valor_alvo,Guardado:guardadoMeta(m.id),Prazo:m.prazo||''}))), 'Projetos');
  XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(S.cart.flatMap(c=>[...Array(12)].map((_,k)=>{ const f=itensMes(M+k).find(i=>i.k==='fat'&&i.id===c.id); return {Cartão:c.nome, Mês:shortIdx(M+k), Vencimento:fmtDia(vencFatura(c,M+k)), Valor:f?f.valor:0, Situação:f&&f.pago?'Paga':'Aberta'}; }))), 'Faturas');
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
  if (a==='sec') return alternarSec(el.dataset.v);
  if (a==='mes-pick') return escolherMes();
  if (a==='mes-hoje'){ S.month=mesAtualIdx(); return render(); }
  if (a==='mes-'){ S.month--; return render(); }
  if (a==='mes+'){ S.month++; return render(); }
  if (a==='novo') return S.tab==='contas'?formRec():S.tab==='metas'?formMeta():S.tab==='guardado'?formReserva():S.tab==='cartoes'?formLanc({forma:'Crédito',cartao_id:S.cart[0]?.id}):formLanc();
  if (a==='novo-cartao') return formCartao();
  if (a==='editar-cartao') return formCartao(cartao(id));
  if (a==='compra-cartao') return formLanc({forma:'Crédito', cartao_id:id});
  if (a==='nova-cat') return formCategoria();
  if (a==='editar-cat'){ e.stopPropagation(); return formCategoria(el.dataset.v); }
  if (a==='nova-res') return formReserva();
  if (a==='editar-res') return formReserva(S.res.find(x=>x.id===id));
  if (a==='mov-res') return formMovRes(id, el.dataset.t);
  if (a==='voltar') return voltar();
  if (a==='editar-item'){ e.stopPropagation(); return k==='lan'?formLanc(S.lan.find(x=>x.id===id)):k==='fat'?abrirFatura(id):k==='mov'?formMovEdit(S.rmov.find(x=>x.id===id)):formRec(S.rec.find(x=>x.id===id)); }
  if (a==='abrir') return k==='lan'?formLanc(S.lan.find(x=>x.id===id)):k==='fat'?abrirFatura(id):k==='mov'?formMovEdit(S.rmov.find(x=>x.id===id)):abrirItemRec(id);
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
  if (a==='setup-cart') { irPara('cartoes'); return formCartao(); }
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
if ('serviceWorker' in navigator && location.protocol==='https:') {
  navigator.serviceWorker.register('sw.js', {updateViaCache:'none'}).then(reg=>{
    reg.update().catch(()=>{});
    document.addEventListener('visibilitychange', ()=>{ if(document.visibilityState==='visible') reg.update().catch(()=>{}); });
  }).catch(()=>{});
  // quando sai versão nova, recarrega sozinho (uma vez)
  let recarregou=false;
  navigator.serviceWorker.addEventListener('controllerchange', ()=>{ if(recarregou) return; recarregou=true; if(!document.querySelector('.modal') && !Off.fila.length) location.reload(); });
}
iniciar();

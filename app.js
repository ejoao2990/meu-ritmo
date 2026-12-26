const CATEGORIES=['Trabalho','Conhecimento','Lazer','Hobbie','Alimentação','Transporte','Saúde','Amigo','Seguro','Igreja','Financiamento','Presente','Pessoal','Dízimo'];
const HABITS={corrida:'#f26a21',leitura:'#6e7fdb','português':'#3ea47b','bíblia':'#d89b35','banho gelado':'#3c9ed8',filme:'#af67ce',anime:'#ef6c92',dopamina:'#8a7568',olhos:'#49b7a8',treino:'#d94f0d'};
const COLORS=['#f26a21','#ff9a5f','#d94f0d','#6e7fdb','#3ea47b','#d89b35','#af67ce','#49b7a8'];
const $=s=>document.querySelector(s), $$=s=>[...document.querySelectorAll(s)];
const load=(k,f=[])=>JSON.parse(localStorage.getItem(k)||JSON.stringify(f));
const save=(k,v)=>{localStorage.setItem(k,JSON.stringify(v));scheduleCloudSync()};
let transactions=load('mr_transactions'),activities=load('mr_activities'),fixed=load('mr_fixed');
const defaults=[{name:'Inter',best:1,due:7},{name:'Itaú',best:21,due:28}];
let settings=load('mr_settings',{});
function configure(){
  settings.cards??=defaults;
  settings.payments??=[];
  settings.tasks??=['banho gelado','manual'];
  if(!CATEGORIES.includes('Trabalho'))return;
  for(const category of settings.categories||[])if(!CATEGORIES.includes(category))CATEGORIES.push(category);
  for(const name of [...settings.tasks,...(settings.habits||[])])HABITS[name]??=COLORS[Object.keys(HABITS).length%COLORS.length];
}
configure();
function persist(){save('mr_settings',settings);renderAll()}
const escapeText=s=>String(s).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;');
const options=items=>items.map(x=>`<option value="${escapeText(x)}">${escapeText(cap(x))}</option>`).join('');
const todayLocal=()=>new Date().toLocaleDateString('sv-SE');
let cloudSyncTimer=null;
function scheduleCloudSync(){clearTimeout(cloudSyncTimer);cloudSyncTimer=setTimeout(()=>window.meuRitmoCloud?.save({transactions,activities,fixed,settings}),350)}
window.applyCloudState=state=>{
  settings=state.settings||{};
  configure();
  localStorage.setItem('mr_settings',JSON.stringify(settings));
  transactions=Array.isArray(state.transactions)?state.transactions:[];
  activities=Array.isArray(state.activities)?state.activities:[];
  fixed=Array.isArray(state.fixed)?state.fixed:[];
  for(const item of fixed)item.start??=currentKey;
  localStorage.setItem('mr_transactions',JSON.stringify(transactions));
  localStorage.setItem('mr_activities',JSON.stringify(activities));
  localStorage.setItem('mr_fixed',JSON.stringify(fixed));
  renderAll();
};
let calendarDate=new Date(); let installPrompt;
const money=v=>new Intl.NumberFormat('pt-BR',{style:'currency',currency:'BRL'}).format(Number(v)||0);
const parseMoney=value=>{
  const raw=String(value||'').trim().replace(/\s/g,'').replace(/^R\$/i,'');
  if(!raw)return NaN;
  if(raw.includes(','))return Number(raw.replace(/\./g,'').replace(',','.'));
  const dots=(raw.match(/\./g)||[]).length;
  if(dots>1||(/^\d{1,3}\.\d{3}$/.test(raw)))return Number(raw.replace(/\./g,''));
  return Number(raw);
};
function prepareMoneyField(form){
  const input=form.elements.value;
  if(!input)return;
  input.addEventListener('blur',()=>{
    const value=parseMoney(input.value);
    if(Number.isFinite(value)&&value>0)input.value=value.toLocaleString('pt-BR',{minimumFractionDigits:2,maximumFractionDigits:2});
  });
}
const dateBR=d=>new Date(d+'T12:00:00').toLocaleDateString('pt-BR');
const monthKey=d=>{const x=new Date(d+'T12:00:00');return `${x.getFullYear()}-${String(x.getMonth()+1).padStart(2,'0')}`};
const currentKey=monthKey(todayLocal());
const cap=s=>s.charAt(0).toUpperCase()+s.slice(1);
function toast(msg){const el=$('#toast');el.textContent=msg;el.classList.add('show');setTimeout(()=>el.classList.remove('show'),2400)}
window.meuRitmoToast=toast;
function shiftMonth(key,n){
  const [year,month]=key.split('-').map(Number);
  return monthKey(new Date(year,month-1+n,1).toLocaleDateString('sv-SE'));
}
function cardMonth(t){
  const card=settings.cards.find(c=>c.name===t.bank);
  const key=monthKey(t.date);
  if(!card)return key;
  const day=Number(t.date.slice(-2));
  const last=new Date(...[Number(key.slice(0,4)),Number(key.slice(5)),0]).getDate();
  return shiftMonth(key,day>=Math.min(last,card.best)?1:0);
}
function installmentsFor(t){
  if(t.type!=='gasto')return [];
  const count=Number(t.installments)||1;
  const cents=Math.round(t.value*100);
  const first=cardMonth(t);
  return Array.from({length:count},(_,i)=>({
    month:shiftMonth(first,i),
    value:(Math.floor(cents/count)+(i<cents%count?1:0))/100,
    bank:t.bank,origin:t.origin,category:t.category,date:t.date,
    label:count>1?'Parcela '+(i+1)+'/'+count:'Compra'
  }));
}
function chargesFor(key){
  const items=transactions.flatMap(installmentsFor).filter(i=>i.month===key);
  for(const month of [shiftMonth(key,-1),key]){
    const last=new Date(Number(month.slice(0,4)),Number(month.slice(5)),0).getDate();
    for(const x of fixed){
      if(month<(x.start||currentKey))continue;
      const date=month+'-'+String(Math.min(last,Number(x.day))).padStart(2,'0');
      if(cardMonth({date,bank:x.bank})===key){
        items.push({month:key,date,bank:x.bank,origin:x.name,category:x.category||'Sem categoria',value:Number(x.value),label:'Gasto fixo'});
      }
    }
  }
  return items.sort((a,b)=>a.date.localeCompare(b.date));
}
function valuesFor(key=currentKey){const income=transactions.filter(t=>t.type==='renda'&&monthKey(t.date)===key).reduce((a,t)=>a+Number(t.value),0);const expenses=chargesFor(key).reduce((a,i)=>a+i.value,0);return{income,expenses,balance:income-settings.payments.filter(p=>p.date.startsWith(key)).reduce((sum,p)=>sum+p.value,0)}}
function navigate(id){$$('.page').forEach(p=>p.classList.toggle('active',p.id===id));$$('.nav-link').forEach(a=>a.classList.toggle('active',a.dataset.page===id));const names={inicio:'Olá, João! 👋',cartoes:'Cartões',financeiro:'Financeiro',fixos:'Gastos fixos',anual:'Visão anual',rotina:'Atividades',calendario:'Calendário',insights:'Insights'};$('#page-title').textContent=names[id]||'Meu Ritmo';location.hash=id;$('.sidebar').classList.remove('open');renderAll()}
function renderHome(){const v=valuesFor();$('#stat-income').textContent=$('#fin-income').textContent=money(v.income);$('#stat-expense').textContent=$('#fin-expense').textContent=money(v.expenses);$('#stat-balance').textContent=$('#fin-balance').textContent=money(v.balance);const acts=activities.filter(a=>monthKey(a.date)===currentKey);$('#stat-activities').textContent=acts.length;const now=new Date(),start=new Date(now);start.setDate(now.getDate()-((now.getDay()+6)%7));let active=0;$('#week-strip').innerHTML=Array.from({length:7},(_,i)=>{const d=new Date(start);d.setDate(start.getDate()+i);const key=d.toISOString().slice(0,10),has=activities.some(a=>a.date===key);if(has)active++;return `<div class="day ${has?'active':''}"><span>${['SEG','TER','QUA','QUI','SEX','SÁB','DOM'][i]}</span><strong>${d.getDate()}</strong></div>`}).join('');$('#week-count').textContent=`${active} de 7 dias ativos`;renderAlerts()}
let selectedMonth=currentKey;
function invoice(bank,month){
  const items=chargesFor(month).filter(i=>i.bank===bank);
  const total=items.reduce((sum,i)=>sum+Math.round(i.value*100),0)/100;
  const paid=settings.payments.filter(p=>p.bank===bank&&p.month===month)
    .reduce((sum,p)=>sum+p.value,0);
  return {items,total,paid,open:Math.max(0,Math.round((total-paid)*100)/100)};
}
function renderAlerts(){
  const next=shiftMonth(selectedMonth,1);
  $('#card-month').value=selectedMonth;
  $('#card-list').innerHTML=settings.cards.map((card,index)=>{
    const {total,paid,open}=invoice(card.name,selectedMonth);
    return `<article class="panel"><h3>${escapeText(card.name)}</h3>
      <p>Melhor dia de compra ${card.best} · Vence dia ${card.due}</p>
      <h2>${money(total)}</h2>
      <p>${open?'Em aberto '+money(open):paid?'✓ Pago':'Sem compras'} ${paid?' · Pago '+money(paid):''}</p>
      <p>Próximo mês (${next.slice(5)}/${next.slice(0,4)}) · ${money(invoice(card.name,next).total)}</p>
      <button class="btn ghost" data-details="${index}">Detalhes</button>
      ${open?`<button class="btn primary" data-pay="${index}">Pagar</button>`:''}
      ${paid?`<button class="btn ghost" data-undo="${index}">Desfazer pagamento</button>`:''}</article>`;
  }).join('');
  $('#alerts-list').innerHTML=settings.cards.map(c=>{
    const bill=invoice(c.name,currentKey);
    return `<p>${escapeText(c.name)} · Dia ${c.due} · ${bill.paid&&!bill.open?'Pago':money(bill.open)}</p>`;
  }).join('');
}
$('#card-month').onchange=e=>{
  selectedMonth=e.target.value||currentKey;
  renderAlerts();
};
document.addEventListener('click',e=>{
  if(e.target.dataset.details!==undefined){
    const bank=settings.cards[e.target.dataset.details].name;
    const {items,total,paid,open}=invoice(bank,selectedMonth);
    $('#modal-title').textContent=bank+' · '+selectedMonth.split('-').reverse().join('/');
    $('#modal-form').innerHTML=`<div style="max-height:45vh;overflow:auto">${items.map(i=>`
      <p><strong>${escapeText(i.origin)} · ${money(i.value)}</strong><br>
      ${dateBR(i.date)} · ${escapeText(i.category)} · ${i.label}</p>`).join('')||'Sem cobranças'}</div>
      <p>Total ${money(total)} · Pago ${money(paid)} · Em aberto ${money(open)}</p>`;
    $('#modal-backdrop').hidden=false;
    return;
  }
  const {pay,undo}=e.target.dataset;
  if(pay===undefined&&undo===undefined)return;
  const bank=settings.cards[pay??undo].name;
  const {open}=invoice(bank,selectedMonth);
  if(pay!==undefined){
    if(!open||!confirm(`Registrar pagamento de ${money(open)} para ${bank} hoje?`))return;
    settings.payments.push({bank,month:selectedMonth,value:open,date:todayLocal()});
  }else{
    if(!confirm('Desfazer os pagamentos desta fatura?'))return;
    settings.payments=settings.payments.filter(p=>p.bank!==bank||p.month!==selectedMonth);
  }
  persist();
});
function renderFinance(){const parts=chargesFor(currentKey);const next=settings.cards.reduce((sum,c)=>sum+invoice(c.name,currentKey).open,0);
  $('#next-invoice').textContent=money(next);
  const byCat=Object.create(null);
  parts.forEach(i=>byCat[i.category]=(byCat[i.category]||0)+i.value);
  drawDonut(byCat);
  $('#invoice-list').innerHTML=settings.cards.map(c=>`<p>${escapeText(c.name)} · Dia ${c.due} · ${money(invoice(c.name,currentKey).open)}</p>`).join('');
  renderTransactions()
}
function drawDonut(data){const c=$('#category-chart'),ctx=c.getContext('2d'),entries=Object.entries(data).sort((a,b)=>b[1]-a[1]).slice(0,5),total=entries.reduce((a,e)=>a+e[1],0);ctx.clearRect(0,0,c.width,c.height);if(!total){ctx.strokeStyle='#eee8e4';ctx.lineWidth=32;ctx.beginPath();ctx.arc(120,120,75,0,Math.PI*2);ctx.stroke();$('#category-legend').innerHTML='<small>Nenhum gasto neste mês.</small>';return}let start=-Math.PI/2;entries.forEach(([_,v],i)=>{const end=start+(v/total)*Math.PI*2;ctx.strokeStyle=COLORS[i];ctx.lineWidth=34;ctx.beginPath();ctx.arc(120,120,75,start,end);ctx.stroke();start=end});ctx.fillStyle='#211d1a';ctx.textAlign='center';ctx.font='700 19px system-ui';ctx.fillText(money(total),120,116);ctx.fillStyle='#8b817b';ctx.font='10px system-ui';ctx.fillText('TOTAL',120,135);$('#category-legend').innerHTML=entries.map(([k,v],i)=>`<div><span><i style="background:${COLORS[i]}"></i>${escapeText(k)}</span><strong>${money(v)}</strong></div>`).join('')}
function renderTransactions(){const f=$('#transaction-filter').value||'all',list=transactions.filter(t=>f==='all'||t.type===f).sort((a,b)=>b.date.localeCompare(a.date));$('#transaction-table').innerHTML=list.length?list.map(t=>`<tr><td><span class="type-pill ${t.type}">${cap(t.type)}</span></td><td><strong>${t.origin}</strong>${t.type==='pix'?`<small> · ${t.direction==='recebido'?'Recebido':'Enviado'}</small>`:''}</td><td>${escapeText(t.category||t.bank)||'—'}${t.installments>1?` · ${t.installments}x`:''}</td><td>${dateBR(t.date)}</td><td class="value"><strong>${t.type==='gasto'||(t.type==='pix'&&t.direction==='enviado')?'-':'+'} ${money(t.value)}</strong></td><td><button class="delete" data-delete-transaction="${t.id}">×</button></td></tr>`).join(''):'<tr><td colspan="6">Nenhum lançamento registrado.</td></tr>'}
$('#fixed-grid').onchange=e=>{
  const item=fixed.find(x=>x.id===e.target.dataset.fixedCategory);
  if(item){
    item.category=e.target.value;
    save('mr_fixed',fixed);
    renderAll();
  }
};
function renderFixed(){const el=$('#fixed-grid');el.innerHTML=fixed.length?fixed.map(x=>`<article class="fixed-card"><div class="top"><span class="bank ${escapeText(x.bank.toLowerCase())}">${escapeText(x.bank)}</span><button class="delete" data-delete-fixed="${x.id}">×</button></div><strong>${money(x.value)}</strong><small>${escapeText(x.name)} · dia ${x.day}</small><label>Categoria <select data-fixed-category="${x.id}"><option value="">Sem categoria</option>${options(CATEGORIES)}</select></label></article>`).join(''):'<div class="empty-state"><strong>Nenhum gasto fixo ainda.</strong><br><small>Cadastre assinaturas, seguros e outras cobranças recorrentes.</small></div>';
  for(const field of el.querySelectorAll('[data-fixed-category]'))field.value=fixed.find(x=>x.id===field.dataset.fixedCategory).category||'';
}
function renderActivities(){const counts={};activities.filter(a=>monthKey(a.date)===currentKey).forEach(a=>counts[a.category]=(counts[a.category]||0)+1);$('#habit-summary').innerHTML=Object.entries(HABITS).map(([h,color])=>`<article class="habit-card" style="--habit-color:${color}"><div class="top"><span>${escapeText(cap(h))}</span><small>este mês</small></div><strong>${counts[h]||0}</strong><small>registros concluídos</small></article>`).join('');$('#activity-table').innerHTML=activities.length?activities.slice().sort((a,b)=>b.date.localeCompare(a.date)).map(a=>{const mins=!a.start?0:(new Date(`2000-01-01T${a.end}`)-new Date(`2000-01-01T${a.start}`))/60000;return `<tr><td><span class="dot" style="background:${HABITS[a.category]}"></span><strong>${escapeText(cap(a.category))}</strong></td><td>${escapeText(a.description||"✓ Feito")}</td><td>${dateBR(a.date)}</td><td>${a.start?`${a.start}–${a.end}`:'✓ Feito'}</td><td>${mins>0?`${mins} min`:'—'}</td><td><button class="delete" data-delete-activity="${a.id}">×</button></td></tr>`}).join(''):'<tr><td colspan="6">Nenhuma atividade registrada.</td></tr>'}
function renderCalendar(){const y=calendarDate.getFullYear(),m=calendarDate.getMonth(),first=new Date(y,m,1),last=new Date(y,m+1,0),offset=(first.getDay()+6)%7;$('#calendar-label').textContent=first.toLocaleDateString('pt-BR',{month:'long',year:'numeric'});let html=['SEG','TER','QUA','QUI','SEX','SÁB','DOM'].map(d=>`<div class="weekday">${d}</div>`).join('');for(let i=0;i<42;i++){const d=new Date(y,m,1-offset+i),key=d.toISOString().slice(0,10),acts=activities.filter(a=>a.date===key);html+=`<div class="calendar-day ${d.getMonth()!==m?'muted':''}">${d.getDate()}<div class="calendar-dots">${acts.slice(0,10).map(a=>`<i title="${escapeText(a.category)}: ${escapeText(a.description)}" style="background:${HABITS[a.category]}"></i>`).join('')}</div></div>`}$('#calendar').innerHTML=html;$('#activity-legend').innerHTML=Object.entries(HABITS).map(([h,c])=>`<span><i style="background:${c}"></i>${escapeText(cap(h))}</span>`).join('')}
function renderInsights(){const weekdays=['Dom','Seg','Ter','Qua','Qui','Sex','Sáb'],counts=Array(7).fill(0);activities.forEach(a=>counts[new Date(a.date+'T12:00:00').getDay()]++);const max=Math.max(...counts,1);$('#weekday-bars').innerHTML=counts.map((n,i)=>`<div class="bar-row"><span>${weekdays[i]}</span><div class="bar-track"><div class="bar-fill" style="width:${n/max*100}%"></div></div><strong>${n}</strong></div>`).join('');$('#time-insights').innerHTML=Object.keys(HABITS).map(h=>{const list=activities.filter(a=>a.category===h);const avg=list.length&&list.every(a=>a.start)?Math.round(list.reduce((s,a)=>s+Number(a.start.split(':')[0]),0)/list.length):null;return `<div class="insight-item"><span><i class="dot" style="background:${HABITS[h]}"></i>${escapeText(cap(h))}</span><strong>${avg===null?'Sem dados':avg<12?`Manhã · ${avg}h`:avg<18?`Tarde · ${avg}h`:`Noite · ${avg}h`}</strong></div>`}).join('')}
function topCategories(key){
  const totals=new Map();
  for(const item of chargesFor(key)){
    if(item.month===key)totals.set(item.category,(totals.get(item.category)||0)+item.value);
  }
  return [...totals].map(([category,value])=>({category,value})).sort((a,b)=>b.value-a.value).slice(0,3);
}
function renderAnnual(){const year=new Date().getFullYear(),data=Array.from({length:12},(_,m)=>valuesFor(`${year}-${String(m+1).padStart(2,'0')}`));const c=$('#annual-chart'),ctx=c.getContext('2d'),w=c.width=c.clientWidth*devicePixelRatio,h=c.height=260*devicePixelRatio;ctx.scale(devicePixelRatio,devicePixelRatio);const W=c.clientWidth,H=260,max=Math.max(...data.flatMap(x=>[x.income,x.expenses]),1),bar=W/12*.28;ctx.clearRect(0,0,W,H);data.forEach((x,i)=>{const cx=(i+.5)*W/12,ih=x.income/max*180,eh=x.expenses/max*180;ctx.fillStyle='#f26a21';ctx.fillRect(cx-bar-2,H-35-ih,bar,ih);ctx.fillStyle='#2d2926';ctx.fillRect(cx+2,H-35-eh,bar,eh);ctx.fillStyle='#8c837d';ctx.font='9px system-ui';ctx.textAlign='center';ctx.fillText(['J','F','M','A','M','J','J','A','S','O','N','D'][i],cx,H-15)});$('#annual-top').innerHTML=Array.from({length:12},(_,m)=>{const key=`${year}-${String(m+1).padStart(2,'0')}`,top=topCategories(key);return `<div class="annual-row"><strong>${new Date(year,m,1).toLocaleDateString('pt-BR',{month:'short'})}</strong><div class="annual-items">${top.length?top.map(x=>`<span>${escapeText(x.category)} · ${money(x.value)}</span>`).join(''):'<span>Sem gastos</span>'}</div></div>`}).join('')}
function renderAll(){renderHome();renderFinance();renderFixed();renderActivities();renderCalendar();renderInsights();if($('#anual').classList.contains('active'))renderAnnual()}
function openModal(type){const form=$('#modal-form');$('#modal-backdrop').hidden=false;form.onchange=null;if(type==='transaction'){const today=todayLocal();$('#modal-title').textContent='Novo lançamento';form.innerHTML=`<div class="segmented"><label><input type="radio" name="type" value="renda" checked><span>Renda</span></label><label><input type="radio" name="type" value="gasto"><span>Gasto</span></label><label><input type="radio" name="type" value="pix"><span>PIX</span></label></div><div class="form-grid"><div class="field full"><label>Origem</label><input name="origin" required placeholder="De onde veio ou onde gastou"></div><div class="field"><label>Valor</label><input name="value" type="text" inputmode="decimal" required placeholder="0,00"></div><div class="field"><label>Data</label><input name="date" type="date" value="${today}" required></div><div class="field gasto-field"><label>Parcelas</label><input name="installments" type="number" min="1" max="60" value="1"></div><div class="field gasto-field"><label>Banco</label><select name="bank">${options(settings.cards.map(c=>c.name))}</select></div><div class="field full gasto-field"><label>Categoria</label><select name="category">${options(CATEGORIES)}</select></div><div class="field full pix-field" hidden><label>Movimento</label><select name="direction"><option value="recebido">Recebi este PIX</option><option value="enviado">Enviei este PIX</option></select></div></div><div class="form-actions"><button type="button" class="btn ghost modal-cancel">Cancelar</button><button class="btn primary">Salvar lançamento</button></div>`;prepareMoneyField(form);const sync=()=>{const t=form.elements.type.value;$$('.gasto-field').forEach(e=>e.hidden=t!=='gasto');$$('.pix-field').forEach(e=>e.hidden=t!=='pix')};form.onchange=sync;sync();form.onsubmit=e=>{e.preventDefault();const fd=new FormData(form),obj=Object.fromEntries(fd);obj.id=crypto.randomUUID();obj.value=parseMoney(obj.value);if(!Number.isFinite(obj.value)||obj.value<=0){toast('Informe um valor válido, como 2.912,76.');form.elements.value.focus();return}obj.installments=Number(obj.installments||1);transactions.push(obj);save('mr_transactions',transactions);closeModal();renderAll();toast('Lançamento salvo com sucesso.')}}
  if(['card','category','habit'].includes(type)){
    $('#modal-title').textContent={card:'Novo cartão',category:'Nova categoria',habit:'Nova atividade ou tarefa'}[type];
    form.innerHTML='<div class="field"><label>Nome</label><input required name="name" maxlength="40"></div>';
    if(type==='card')form.innerHTML+='<div class="field"><label>Melhor dia de compra</label><input required type="number" name="best" min="1" max="31"></div><div class="field"><label>Dia de vencimento</label><input required type="number" name="due" min="1" max="31"></div>';
    if(type==='habit')form.innerHTML+='<div class="field"><label>Tipo</label><select name="kind"><option>Atividade</option><option>Tarefa</option></select></div>';
    form.innerHTML+='<button class="btn primary">Salvar</button>';
    form.onsubmit=e=>{
      e.preventDefault();
      const data=Object.fromEntries(new FormData(form));
      const name=data.name.trim();
      const existing=type==='card'?settings.cards.map(c=>c.name):type==='category'?CATEGORIES:Object.keys(HABITS);
      if(!name||existing.some(x=>x.toLowerCase()===name.toLowerCase())||['__proto__','constructor','prototype'].includes(name.toLowerCase())){
        toast('Escolha um nome novo.');
        return;
      }
      if(type==='card')settings.cards.push({name,best:Number(data.best),due:Number(data.due)});
      if(type==='category'){
        (settings.categories??=[]).push(name);
        CATEGORIES.push(name);
      }
      if(type==='habit'){
        const key=name.toLowerCase();
        const list=data.kind==='Tarefa'?settings.tasks:(settings.habits??=[]);
        list.push(key);
        HABITS[key]=COLORS[Object.keys(HABITS).length%COLORS.length];
      }
      closeModal();
      persist();
    };
    return;
  }
  if(type==='activity'){const today=todayLocal();$('#modal-title').textContent='Registrar atividade';form.innerHTML=`<div class="form-grid"><div class="field full"><label>O que você fez?</label><input name="description" required placeholder="Ex.: corri 5 km no parque"></div><div class="field"><label>Categoria</label><select name="category">${options(Object.keys(HABITS))}</select></div><div class="field"><label>Data</label><input name="date" type="date" value="${today}" required></div><div class="field"><label>Hora de início</label><input name="start" type="time" required></div><div class="field"><label>Hora de término</label><input name="end" type="time" required></div></div><div class="form-actions"><button type="button" class="btn ghost modal-cancel">Cancelar</button><button class="btn primary">Registrar atividade</button></div>`;form.querySelector('.form-grid').insertAdjacentHTML('beforeend','<label id="task-check"><input type="checkbox" name="done"> Feito</label>');
    const toggleTask=()=>{
      const task=settings.tasks.includes(form.elements.category.value);
      for(const key of ['description','start','end']){
        const field=form.elements[key];
        field.closest('.field').hidden=task;
        field.disabled=task;
      }
      $('#task-check').hidden=!task;
      form.elements.done.required=task;
      form.elements.done.disabled=!task;
    };
    form.elements.category.onchange=toggleTask;
    toggleTask();
    form.onsubmit=e=>{
      e.preventDefault();
      const obj=Object.fromEntries(new FormData(form));
      if(obj.done)obj.description='✓ Feito';
      if(obj.start&&obj.end<=obj.start){toast('O término precisa ser depois do início.');return}obj.id=crypto.randomUUID();activities.push(obj);save('mr_activities',activities);closeModal();renderAll();toast('Atividade registrada.')}}
  if(type==='fixed'){const today=new Date().getDate();$('#modal-title').textContent='Novo gasto fixo';form.innerHTML=`<div class="form-grid"><div class="field full"><label>Nome da cobrança</label><input name="name" required placeholder="Ex.: Academia"></div><div class="field full"><label>Categoria</label><select name="category">${options(CATEGORIES)}</select></div><div class="field"><label>Valor</label><input name="value" type="text" inputmode="decimal" required placeholder="0,00"></div><div class="field"><label>Dia da cobrança</label><input name="day" type="number" min="1" max="31" value="${today}" required></div><div class="field full"><label>Cartão</label><select name="bank">${options(settings.cards.map(c=>c.name))}</select></div></div><div class="form-actions"><button type="button" class="btn ghost modal-cancel">Cancelar</button><button class="btn primary">Salvar gasto fixo</button></div>`;prepareMoneyField(form);form.onsubmit=e=>{e.preventDefault();const obj=Object.fromEntries(new FormData(form));obj.id=crypto.randomUUID();obj.value=parseMoney(obj.value);if(!Number.isFinite(obj.value)||obj.value<=0){toast('Informe um valor válido, como 2.912,76.');form.elements.value.focus();return}obj.start=currentKey;fixed.push(obj);save('mr_fixed',fixed);closeModal();renderAll();toast('Gasto fixo salvo.')}}
  $('.modal-cancel').onclick=closeModal}
function closeModal(){$('#modal-backdrop').hidden=true}
document.addEventListener('click',e=>{const go=e.target.closest('[data-go]'),open=e.target.closest('[data-open]'),nav=e.target.closest('.nav-link');if(go)navigate(go.dataset.go);if(open)openModal(open.dataset.open);if(nav){e.preventDefault();navigate(nav.dataset.page)}if(e.target.matches('.modal-close'))closeModal();if(e.target.dataset.deleteTransaction){transactions=transactions.filter(x=>x.id!==e.target.dataset.deleteTransaction);save('mr_transactions',transactions);renderAll();toast('Lançamento removido.')}if(e.target.dataset.deleteActivity){activities=activities.filter(x=>x.id!==e.target.dataset.deleteActivity);save('mr_activities',activities);renderAll();toast('Atividade removida.')}if(e.target.dataset.deleteFixed){fixed=fixed.filter(x=>x.id!==e.target.dataset.deleteFixed);save('mr_fixed',fixed);renderAll();toast('Gasto fixo removido.')}});
$('.mobile-menu').onclick=()=>$('.sidebar').classList.toggle('open');$('#transaction-filter').onchange=renderTransactions;$('#prev-month').onclick=()=>{calendarDate.setMonth(calendarDate.getMonth()-1);renderCalendar()};$('#next-month').onclick=()=>{calendarDate.setMonth(calendarDate.getMonth()+1);renderCalendar()};$('#privacy-btn').onclick=()=>document.body.classList.toggle('privacy');
window.addEventListener('beforeinstallprompt',e=>{e.preventDefault();installPrompt=e;$('#install-btn').hidden=false});$('#install-btn').onclick=async()=>{if(installPrompt){installPrompt.prompt();await installPrompt.userChoice;installPrompt=null;$('#install-btn').hidden=true}};
if('serviceWorker'in navigator)window.addEventListener('load',()=>navigator.serviceWorker.register('./sw.js'));
$('#today').textContent=new Date().toLocaleDateString('pt-BR',{weekday:'long',day:'2-digit',month:'long'});navigate(location.hash.slice(1)||'inicio');

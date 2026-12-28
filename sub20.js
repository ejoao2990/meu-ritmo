import {collection,doc,setDoc,onSnapshot,serverTimestamp} from 'https://www.gstatic.com/firebasejs/12.6.0/firebase-firestore.js';
const byId=id=>document.getElementById(id);
const month=byId('sMonth'), report=byId('sReport'), form=byId('sForm'), dialog=byId('sDialog');
const esc=x=>String(x??'').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;');
const date=x=>x.split('-').reverse().join('/');
const today=()=>new Date().toLocaleDateString('sv-SE');
const day=(d,n)=>new Date(Date.parse(d+'T12:00Z')+n*86400000).toISOString().slice(0,10);
const button=(key,label)=>'<button type="button" class="btn primary" data-key="'+key+'">'+label+'</button>';
const exercises=[
 ['Agachamento','6–8','bodyweight-squat','A'],['Concha com faixa','8 por lado','mini-band-clamshell','B'],
 ['Ponte de glúteos','10–12','glute-bridge'],['Panturrilha em pé','12–15','https://www.nhs.uk/live-well/exercise/strength-exercises/'],
 ['Flexão de braços','6–12','push-up'],['Rosca de bíceps','10–15','band-curl'],['Remada com faixa','10–12','band-bent-over-row'],
 ['Dead bug','6 por lado','dead-bug','A'],['Prancha frontal','20–30 s','forearm-plank','B'],
 ['Flexão na parede','Alternativa à flexão','bodyweight-wall-pushup'],['Rosca com miniband','Alternativa · 10–15 por lado','https://www.fittr.com/exercise-video/bicep-curl-mini-band-5150/']
];
function january(){
 const plan=[];
 for(let d=1;d<=31;d++){
  const week=Math.floor((d-4)/7), weekday=(d+3)%7;
  const item={date:day('2027-01-01',d-1),name:'Folga',type:'Folga'};
  if(d===2)Object.assign(item,{name:'Caminhada · 30 min em terreno plano',type:'Caminhada'});
  if(d>=4){
   if([0,5].includes(weekday)){
    const block=['10 × (1 min trote + 1 min andando)','7 × (2 min trote + 1 min andando)','5 × (3 min trote + 1 min andando)','4 × (4 min trote + 1 min andando)'][week];
    Object.assign(item,{name:'Trote · 5h30 · '+(week===1?31:30)+' min',type:'Corrida',notes:'Caminhe 5 min antes e depois. '+block+'. Esforço 3–4/10. Avance só após as duas sessões sem sintomas, inclusive na manhã seguinte.'});
   }
   if([1,4].includes(weekday)){
    const group=weekday===1?'A':'B', short=week===0||week===3;
    Object.assign(item,{name:'Força '+group+' · 5h30 · '+(short?25:35)+' min',type:'Força',group,notes:(short?'1 série':'Até 2 séries se estiver bem')+' · Descanso de 45–75 s entre séries · 2 repetições de reserva. Caminhe 5 min se confortável.'});
   }
   if(weekday===2)Object.assign(item,{name:'Vôlei · 10h–12h',type:'Vôlei'});
   if(weekday===3)Object.assign(item,{name:'Caminhada opcional · 15 min',type:'Caminhada'});
  }
  plan.push(item);
 }
 return plan;
}
let records={}, cloud, sessions=[];
const run=x=>['Corrida','Tiro'].includes(x.type);
const seconds=t=>t.split(':').reduce((n,v)=>n*60+Number(v),0);
const duration=n=>Math.floor(n/60)+':'+String(Math.round(n)%60).padStart(2,'0');
const stamp=x=>new Date(x).toLocaleString('pt-BR',{timeZone:'America/Sao_Paulo'});
function stats(title,rows){
 const sum=k=>rows.reduce((n,r)=>n+Number(r[k]||0),0);
 const km=sum('km'),time=rows.reduce((n,r)=>n+seconds(r.time),0);
 const heart=rows.filter(r=>r.avg);
 const avg=heart.reduce((n,r)=>n+r.avg*seconds(r.time),0)/heart.reduce((n,r)=>n+seconds(r.time),0);
 return '<article class="panel"><h3>'+title+'</h3><p>'+rows.length+' corridas · '+km.toFixed(2)+' km · '+duration(time)+'</p><p>Ritmo '+(km?duration(Math.round(time/km))+'/km':'—')+' · '+sum('cal')+' kcal</p><p>FC média '+(Math.round(avg)||'—')+' · Pico '+(Math.max(0,...rows.map(r=>+r.max))||'—')+' bpm</p></article>';
}
const fields={km:'Km',time:'Duração',pace:'Ritmo',cal:'kcal',avg:'FC média',max:'FC máx.',peak:'Zona máxima %',ana:'Anaeróbica %',aero:'Aeróbica %',effort:'Esforço /10',during:'Durante',after:'Depois',knee:'Joelho em 24 h',jog:'Trote em min'};
const columns={laps:['Km','Ritmo/km','FC','Tempo'],intervals:['Número','Categoria','Distância','Ritmo/km','Tempo']};
function render(){
 const m=month.value;
 const all=Object.values(records);
 const runs=all.filter(r=>r.done&&run(r));
 const monthly=key=>runs.filter(r=>r.date.startsWith(key));
 const previous=day(m+'-01',-1).slice(0,7);
 const first=m+'-01',start=day(first,-((new Date(first).getUTCDay()+6)%7));
 let dashboard=stats(m,monthly(m))+stats(previous,monthly(previous));
 for(let d=start;d.startsWith(m)||d<first;d=day(d,7)){
  dashboard+=stats(date(d)+' a '+date(day(d,6)),runs.filter(r=>r.date>=d&&r.date<=day(d,6)));
 }
 sessions=[...(m==='2027-01'?january():[]),...all.filter(x=>x.plan&&x.date.startsWith(m))].sort((a,b)=>a.date.localeCompare(b.date));
 const body=all.filter(x=>x.body).sort((a,b)=>b.date.localeCompare(a.date));
 const photo=body.find(x=>x.photo);
 report.innerHTML='<h2>Resumo · '+m+'</h2><div class="sCards sStats">'+dashboard+'</div><p>Semanas de segunda a domingo · FC média ponderada pela duração</p>'+
 '<h2>Medidas e fotos</h2>'+button('body','Registrar evolução')+'<p>Próxima foto: '+(photo?date(day(photo.date,15)):'registre a primeira')+'</p>'+
 body.map(x=>'<article class="panel'+(x.date.startsWith(m)?'':' sOnly')+'"><p>'+date(x.date)+' · '+esc(x.weight||'—')+' kg · '+esc(x.waist||'—')+' cm</p>'+(x.photo?'<img alt="Evolução corporal" src="'+x.photo+'">':'')+'</article>').join('')+
 '<h2>Treinos</h2>'+button('plan','Adicionar treino')+'<div class="sCards sTraining">'+sessions.map((x,i)=>{
  const r=records[x.id||x.date]||{};
  const guide=x.group?exercises.filter(e=>!e[3]||e[3]===x.group).map(([name,reps,url])=>'<p><a target="_blank" rel="noopener" href="'+(url.startsWith('https:')?url:'https://musclewiki.com/pt-br/exercise/'+url)+'">'+name+'</a> · '+reps+'</p>').join(''):'';
  const info='<p>'+esc(x.notes)+'</p>'+guide+
  (r.done?'<p>✓ Feito em '+stamp(r.done)+'</p>'+Object.entries(fields).filter(([k])=>r[k]).map(([k,label])=>'<p>'+label+' · '+esc(r[k])+'</p>').join('')+
  Object.keys(columns).map(k=>(r[k]||[]).map(row=>'<p>'+row.map((v,j)=>columns[k][j]+' '+esc(v)).join(' · ')+'</p>').join('')).join(''):'')+
  '';
  const title='<span class="sDate">'+date(x.date)+'</span><h3>'+esc(x.name)+'</h3>';
  const details=x.notes||r.done||guide?'<details><summary>'+ (r.done?'✓ Feito · Ver registro':'Ver detalhes')+'</summary>'+info+'</details>':'';
  return '<article class="panel'+(r.done?' sDone':'')+'">'+title+details+
  (x.type==='Folga'?'':button(i,r.done?'Editar registro':'Marcar como feito'))+'</article>';
 }).join('')+'</div>';
}

window.addEventListener('sub20-ready',({detail:{db,uid}})=>{
 cloud=collection(db,'users',uid,'sub20');
 onSnapshot(cloud,snapshot=>{
  records=Object.fromEntries(snapshot.docs.map(d=>[d.id,d.data()]));
  byId('sStatus').textContent=snapshot.metadata.hasPendingWrites?'Sincronizando…':'Histórico sincronizado';
  render();
 },()=>byId('sStatus').textContent='Erro ao carregar histórico');
});
month.onchange=()=>{if(month.value)render()};
let closedDetails=[];
window.addEventListener('beforeprint',()=>{
 closedDetails=[...report.querySelectorAll('details:not([open])')];
 closedDetails.forEach(el=>el.open=true);
});
window.addEventListener('afterprint',()=>closedDetails.forEach(el=>el.open=false));
byId('sPdf').onclick=()=>{
 document.querySelectorAll('#sub20 img').forEach(img=>img.loading='eager');
 window.print();
};
const input=(name,label,attr='')=>'<label>'+label+'<input name="'+name+'" '+attr+'></label>';
const number='type="number" min="0" step="any"';
async function photoData(file){
 const bitmap=await createImageBitmap(file);
 const canvas=document.createElement('canvas');
 const ratio=Math.min(1,1000/Math.max(bitmap.width,bitmap.height));
 canvas.width=Math.max(1,Math.round(bitmap.width*ratio));
 canvas.height=Math.max(1,Math.round(bitmap.height*ratio));
 canvas.getContext('2d').drawImage(bitmap,0,0,canvas.width,canvas.height);
 bitmap.close();
 const data=canvas.toDataURL('image/jpeg',.78);
 if(data.length>850000)throw Error('Foto muito grande');
 return data;
}
report.onclick=e=>{
 const key=e.target.dataset.key;
 if(key===undefined||!cloud)return;
 const item=sessions[key],id=item?.id||item?.date||crypto.randomUUID();
 const old=records[id]||{};
 const markedAt=old.done||new Date().toISOString();
 const initial=today().startsWith(month.value)?today():month.value+'-01';
 const dayField=input('date','Data','type="date" required value="'+initial+'"');
 let html='';
 if(key==='body')html=dayField+input('weight','Peso (kg)',number)+input('waist','Cintura (cm)',number)+input('photo','Foto','type="file" accept="image/*"');
 else if(key==='plan')html=dayField+input('name','Treino','required')+'<label>Tipo<select name="type"><option>Corrida</option><option>Tiro</option><option>Força</option><option>Caminhada</option><option>Vôlei</option><option>Folga</option></select></label><label>Planejamento, exercício e descanso<textarea name="notes"></textarea></label>';
 else{
  html='<h3>'+esc(item.name)+'</h3><p>'+date(item.date)+'</p>';
  if(run(item)){
   html+='<div class="sGrid">'+input('km','Distância (km)',number+' required min="0.01"')+input('time','Duração','required placeholder="33:14" pattern="[0-9]+:[0-5][0-9]"')+input('pace','Ritmo médio','placeholder="6\'20"');
   for(const k of ['cal','avg','max','peak','ana','aero','jog'])html+=input(k,fields[k],number+(k==='peak'||k==='ana'||k==='aero'?' max="100"':''));
   html+='</div>';
   for(const k of run(item)&&item.type==='Tiro'?['laps','intervals']:['laps']){
    html+='<h3>'+ (k==='laps'?'Detalhes por km':'Intervalos')+'</h3><div id="'+k+'"></div><button type="button" class="btn ghost" data-add="'+k+'">+ Adicionar linha</button>';
   }
  }
  html+=input('effort','Esforço de 0 a 10','type="number" min="0" max="10"');
  for(const k of ['during','after','knee'])html+='<label>'+fields[k]+'<textarea name="'+k+'"></textarea></label>';
 }
 form.innerHTML=html+'<p role="alert"></p><button class="btn primary">Salvar</button><button type="button" class="btn ghost" data-close>Cancelar</button>';
 function add(k,values=[]){
  const row=document.createElement('div');
  row.className='sGrid';
  row.innerHTML=columns[k].map((label,i)=>input('',label,'value="'+esc(values[i])+'"')).join('')+'<button type="button" data-remove>Remover</button>';
  byId(k).append(row);
 }
 for(const k of Object.keys(columns))for(const row of old[k]||[])add(k,row);
 for(const field of form.elements)if(field.name&&old[field.name]!=null)field.value=old[field.name];
 form.onclick=event=>{
  const target=event.target;
  if(target.dataset.add)add(target.dataset.add);
  if(target.hasAttribute('data-remove'))target.parentElement.remove();
  if(target.hasAttribute('data-close'))dialog.close();
 };
 form.onsubmit=async event=>{
  event.preventDefault();
  const save=form.querySelector('[type=submit],button:not([type])');
  save.disabled=true;
  try{
   const data=Object.fromEntries(new FormData(form));
   if(key==='body'){
    data.body=true;
    data.photo=data.photo.size?await photoData(data.photo):'';
    if(!data.photo&&!data.weight&&!data.waist)throw Error('Preencha uma medida ou escolha uma foto.');
   }else if(key==='plan'){
    data.plan=true;
    data.id=id;
   }else{
    Object.assign(data,item,{done:markedAt});
    if(data.time&&!seconds(data.time))throw Error('Informe uma duração positiva.');
    if(+data.peak + +data.ana + +data.aero>100)throw Error('As zonas devem somar até 100%.');
    for(const k of Object.keys(columns))if(byId(k))data[k]=[...byId(k).children].map(row=>[...row.querySelectorAll('input')].map(f=>f.value));
   }
   await setDoc(doc(cloud,id),{...data,updated:serverTimestamp()});
   month.value=data.date.slice(0,7);
   render();
   dialog.close();
  }catch(err){form.querySelector('[role=alert]').textContent=err.message}
  finally{save.disabled=false}
 };
 dialog.showModal();
};


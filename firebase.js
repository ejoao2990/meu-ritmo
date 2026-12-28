import {initializeApp} from 'https://www.gstatic.com/firebasejs/12.6.0/firebase-app.js';
import {getAuth,GoogleAuthProvider,signInWithPopup,signOut,onAuthStateChanged} from 'https://www.gstatic.com/firebasejs/12.6.0/firebase-auth.js';
import {getFirestore,doc,getDoc,setDoc,serverTimestamp} from 'https://www.gstatic.com/firebasejs/12.6.0/firebase-firestore.js';
import {getMessaging,getToken,onMessage,isSupported} from 'https://www.gstatic.com/firebasejs/12.6.0/firebase-messaging.js';

const firebaseConfig={
  apiKey:'AIzaSyDLnc-5yu9EGhcXxfbxVsYpyraAt0Mwdik',
  authDomain:'meu-ritmo-208f3.firebaseapp.com',
  projectId:'meu-ritmo-208f3',
  storageBucket:'meu-ritmo-208f3.firebasestorage.app',
  messagingSenderId:'621542352630',
  appId:'1:621542352630:web:5f56a8c3698346f85c6ed7'
};

const app=initializeApp(firebaseConfig);
const auth=getAuth(app);
const db=getFirestore(app);
const provider=new GoogleAuthProvider();
const ALLOWED_UID='UllytW5ElySXkunQDYWOeRJCbr22';
const VAPID_KEY='BEgfSq2T0CnHv78rPTV10AAAkkim5vQKuny-vKUgVTWONp1ZrbCHwrVEOxifCB8of9pFkZ1vL05TBgUP-jDl-Sk';
const gate=document.querySelector('#auth-gate');
const loginButton=document.querySelector('#google-login');
const userButton=document.querySelector('#user-btn');
const authStatus=document.querySelector('#auth-status');
const syncStatus=document.querySelector('#sync-status');
const notificationButton=document.querySelector('#notification-btn');
let activeUser=null;
let messaging=null;
let notificationToken='';

function stateRef(uid){return doc(db,'users',uid,'app','state')}
function setSync(text,ok=true){syncStatus.textContent=text;syncStatus.classList.toggle('ok',ok)}

async function saveState(state){
  if(!activeUser)return;
  setSync('Sincronizando…',false);
  try{
    await setDoc(stateRef(activeUser.uid),{...state,updatedAt:serverTimestamp()},{merge:true});
    setSync('Sincronizado');
  }catch(error){
    console.error('Falha ao sincronizar:',error);
    setSync('Falha ao sincronizar',false);
  }
}

window.meuRitmoCloud={save:saveState};

function deviceId(){
  let id=localStorage.getItem('mr_device_id');
  if(!id){id=crypto.randomUUID();localStorage.setItem('mr_device_id',id)}
  return id;
}

async function enableNotifications(){
  if(!activeUser){window.meuRitmoToast?.('Entre na conta antes de ativar as notificações.');return}
  notificationButton.disabled=true;
  try{
    if(!await isSupported())throw new Error('messaging/unsupported-browser');
    const permission=await Notification.requestPermission();
    if(permission!=='granted')throw new Error('messaging/permission-blocked');
    const registration=await navigator.serviceWorker.ready;
    messaging=messaging||getMessaging(app);
    notificationToken=await getToken(messaging,{vapidKey:VAPID_KEY,serviceWorkerRegistration:registration});
    if(!notificationToken)throw new Error('messaging/token-unavailable');
    await setDoc(doc(db,'users',activeUser.uid,'devices',deviceId()),{
      token:notificationToken,
      platform:navigator.userAgent,
      enabled:true,
      updatedAt:serverTimestamp()
    },{merge:true});
    notificationButton.textContent='🔔';
    notificationButton.title='Notificações ativadas — toque para copiar o código de teste';
    try{await navigator.clipboard.writeText(notificationToken)}catch(_error){}
    window.meuRitmoToast?.('Notificações ativadas. Código de teste copiado.');
  }catch(error){
    console.error('Falha ao ativar notificações:',error);
    const blocked=Notification.permission==='denied'||error.message==='messaging/permission-blocked';
    window.meuRitmoToast?.(blocked?'Notificações bloqueadas. Libere a permissão nas configurações do Android.':'Não foi possível ativar as notificações.');
  }finally{notificationButton.disabled=false}
}

notificationButton.addEventListener('click',async()=>{
  if(notificationToken){
    try{await navigator.clipboard.writeText(notificationToken);window.meuRitmoToast?.('Código de teste copiado.')}catch(_error){window.meuRitmoToast?.('Não foi possível copiar o código.')}
    return;
  }
  await enableNotifications();
});

loginButton.addEventListener('click',async()=>{
  authStatus.textContent='Abrindo o Google…';
  loginButton.disabled=true;
  try{await signInWithPopup(auth,provider)}catch(error){
    console.error('Falha ao iniciar login:',error);
    authStatus.textContent=error.code==='auth/popup-closed-by-user'
      ?'A janela de login foi fechada antes de concluir.'
      :`Não foi possível entrar (${error.code||'erro desconhecido'}).`;
    loginButton.disabled=false;
  }
});

userButton.addEventListener('click',async()=>{
  if(activeUser&&confirm(`Sair da conta ${activeUser.email}?`))await signOut(auth);
});

onAuthStateChanged(auth,async user=>{
  activeUser=user;
  if(!user){gate.hidden=false;userButton.textContent='J';setSync('Offline',false);authStatus.textContent='Entre para continuar.';return}
  if(user.uid!==ALLOWED_UID){
    activeUser=null;
    await signOut(auth);
    gate.hidden=false;
    authStatus.textContent='Esta conta não tem autorização para acessar o Meu Ritmo.';
    return;
  }
  authStatus.textContent='Carregando seus dados…';
  userButton.textContent=(user.displayName||'J').charAt(0).toUpperCase();
  userButton.title=user.email||'Conta Google';
  try{
    const snapshot=await getDoc(stateRef(user.uid));
    if(snapshot.exists())window.applyCloudState(snapshot.data());
    else await saveState({
      transactions:JSON.parse(localStorage.getItem('mr_transactions')||'[]'),
      activities:JSON.parse(localStorage.getItem('mr_activities')||'[]'),
      settings:JSON.parse(localStorage.getItem('mr_settings')||'{}'),
      fixed:JSON.parse(localStorage.getItem('mr_fixed')||'[]')
    });
    window.dispatchEvent(new CustomEvent('sub20-ready',{detail:{db,uid:user.uid}}));
    gate.hidden=true;
    setSync('Sincronizado');
    if(await isSupported()){
      messaging=messaging||getMessaging(app);
      onMessage(messaging,payload=>window.meuRitmoToast?.(payload.notification?.title||'Nova notificação do Meu Ritmo'));
      if(Notification.permission==='granted')enableNotifications();
    }
  }catch(error){
    console.error('Falha ao carregar:',error);
    authStatus.textContent='Acesso ao banco bloqueado. Confira as regras do Firestore.';
    setSync('Banco bloqueado',false);
  }
});

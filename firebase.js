import {initializeApp} from 'https://www.gstatic.com/firebasejs/12.6.0/firebase-app.js';
import {getAuth,GoogleAuthProvider,signInWithRedirect,getRedirectResult,signOut,onAuthStateChanged} from 'https://www.gstatic.com/firebasejs/12.6.0/firebase-auth.js';
import {getFirestore,doc,getDoc,setDoc,serverTimestamp} from 'https://www.gstatic.com/firebasejs/12.6.0/firebase-firestore.js';

const firebaseConfig={
  apiKey:'AIzaSyDLnc-5yu9EGhcXxfbXVsYpyraAt0Mwdik',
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
const gate=document.querySelector('#auth-gate');
const loginButton=document.querySelector('#google-login');
const userButton=document.querySelector('#user-btn');
const authStatus=document.querySelector('#auth-status');
const syncStatus=document.querySelector('#sync-status');
let activeUser=null;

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

loginButton.addEventListener('click',async()=>{
  authStatus.textContent='Redirecionando para o Google…';
  loginButton.disabled=true;
  try{await signInWithRedirect(auth,provider)}catch(error){
    console.error('Falha ao iniciar login:',error);
    authStatus.textContent=`Não foi possível entrar (${error.code||'erro desconhecido'}).`;
    loginButton.disabled=false;
  }
});

getRedirectResult(auth).catch(error=>{
  console.error('Falha no retorno do login:',error);
  authStatus.textContent=`O Google não concluiu o acesso (${error.code||'erro desconhecido'}).`;
  loginButton.disabled=false;
});

userButton.addEventListener('click',async()=>{
  if(activeUser&&confirm(`Sair da conta ${activeUser.email}?`))await signOut(auth);
});

onAuthStateChanged(auth,async user=>{
  activeUser=user;
  if(!user){gate.hidden=false;userButton.textContent='J';setSync('Offline',false);authStatus.textContent='Entre para continuar.';return}
  authStatus.textContent='Carregando seus dados…';
  userButton.textContent=(user.displayName||'J').charAt(0).toUpperCase();
  userButton.title=user.email||'Conta Google';
  try{
    const snapshot=await getDoc(stateRef(user.uid));
    if(snapshot.exists())window.applyCloudState(snapshot.data());
    else await saveState({
      transactions:JSON.parse(localStorage.getItem('mr_transactions')||'[]'),
      activities:JSON.parse(localStorage.getItem('mr_activities')||'[]'),
      fixed:JSON.parse(localStorage.getItem('mr_fixed')||'[]')
    });
    gate.hidden=true;
    setSync('Sincronizado');
  }catch(error){
    console.error('Falha ao carregar:',error);
    authStatus.textContent='Acesso ao banco bloqueado. Confira as regras do Firestore.';
    setSync('Banco bloqueado',false);
  }
});

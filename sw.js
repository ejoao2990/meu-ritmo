importScripts('https://www.gstatic.com/firebasejs/12.6.0/firebase-app-compat.js');
importScripts('https://www.gstatic.com/firebasejs/12.6.0/firebase-messaging-compat.js');

firebase.initializeApp({
  apiKey:'AIzaSyDLnc-5yu9EGhcXxfbxVsYpyraAt0Mwdik',
  authDomain:'meu-ritmo-208f3.firebaseapp.com',
  projectId:'meu-ritmo-208f3',
  storageBucket:'meu-ritmo-208f3.firebasestorage.app',
  messagingSenderId:'621542352630',
  appId:'1:621542352630:web:5f56a8c3698346f85c6ed7'
});
firebase.messaging();

const CACHE='meu-ritmo-v13';
const ASSETS=['./index.html','./styles.css','./app.js','./firebase.js','./sub20.js','./manifest.webmanifest','./icon.svg'];

self.addEventListener('install',event=>{
  self.skipWaiting();
  event.waitUntil(caches.open(CACHE).then(cache=>cache.addAll(ASSETS)));
});

self.addEventListener('activate',event=>{
  event.waitUntil(
    caches.keys()
      .then(keys=>Promise.all(keys.filter(key=>key!==CACHE).map(key=>caches.delete(key))))
      .then(()=>self.clients.claim())
  );
});

self.addEventListener('fetch',event=>{
  if(event.request.method!=='GET')return;
  if(event.request.mode==='navigate'){
    event.respondWith(
      fetch('./index.html')
        .then(response=>{
          const copy=response.clone();
          caches.open(CACHE).then(cache=>cache.put('./index.html',copy));
          return response;
        })
        .catch(()=>caches.match('./index.html'))
    );
    return;
  }
  event.respondWith(
    fetch(event.request)
      .then(response=>{
        const copy=response.clone();
        caches.open(CACHE).then(cache=>cache.put(event.request,copy));
        return response;
      })
      .catch(()=>caches.match(event.request))
  );
});

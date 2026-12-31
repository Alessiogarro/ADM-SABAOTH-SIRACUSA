// Area membri: accesso, richieste di preghiera, pannello responsabili
(function(){
var root=document.getElementById("membri-app");if(!root)return;
var cfg=window.MEMBRI_CONFIG||{};
function msg(t){root.innerHTML='<p class="msg">'+t+'</p>';}
if(typeof window.MEMBRI_CONFIG==="undefined"){msg("Il file js/config.js non si carica o contiene un errore di scrittura. Controlla che la riga inizi con window.MEMBRI_CONFIG e finisca con };");return;}
if(!window.supabase){msg("La libreria di accesso (Supabase) non si carica. Controlla la connessione o disattiva il blocco pubblicità, poi ricarica con Ctrl+F5.");return;}
if(!cfg.url||!cfg.anonKey){msg("In js/config.js mancano l’indirizzo o la chiave: devono essere tra virgolette, scritti dopo url: e anonKey:.");return;}
if(!/^https:\/\/[a-z0-9-]+\.supabase\.co\/?$/i.test(cfg.url)){msg("L’indirizzo scritto in js/config.js non sembra corretto: deve avere la forma https://xxxx.supabase.co, senza altro dopo.");return;}
var sb=window.supabase.createClient(cfg.url,cfg.anonKey);
var user=null,profile=null,allPrayers=[],meeting=false,q="";
function esc(s){return String(s==null?"":s).replace(/[&<>"']/g,function(c){return{"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c];});}
function fmt(d){try{return new Date(d).toLocaleDateString("it-IT",{day:"numeric",month:"short",year:"numeric"});}catch(e){return"";}}


async function load() {
  var r = await sb.auth.getSession();

  if (r.error) {
    msg("Errore sessione: " + r.error.message);
    return;
  }

  user = r.data.session ? r.data.session.user : null;

  if (!user) {
    showAuth();
    return;
  }

  console.log("UTENTE AUTENTICATO:", user.email);
  console.log("ID UTENTE:", user.id);

  var p = await sb
    .from("profiles")
    .select("*")
    .eq("id", user.id)
    .maybeSingle();

  console.log("RISULTATO PROFILO:", p.data);
  console.log("ERRORE PROFILO:", p.error);

  if (p.error) {
    msg("Errore lettura profilo: " + p.error.message);
    return;
  }

  profile = p.data;

  if (!profile) {
    msg("Profilo non trovato per l'account: " + user.email);
    return;
  }

  if (!profile.approved) {
    showPending();
    return;
  }

  showApp();
}


function showAuth(){
  root.innerHTML='<div class="tabs"><button type="button" class="alt on" data-t="in">Accedi</button><button type="button" class="alt" data-t="up">Registrati</button></div>'+
  '<form id="f-in" class="f"><div><label for="li-e">Email</label><input id="li-e" name="email" type="email" autocomplete="email" required></div>'+
  '<div><label for="li-p">Password</label><input id="li-p" name="password" type="password" autocomplete="current-password" required></div>'+
  '<button type="submit">Accedi</button><p class="msg" role="status"></p></form>'+
  '<form id="f-up" class="f" hidden><div><label for="su-n">Nome e cognome</label><input id="su-n" name="nome" autocomplete="name" required></div>'+
  '<div><label for="su-e">Email</label><input id="su-e" name="email" type="email" autocomplete="email" required></div>'+
  '<div><label for="su-p">Password (almeno 8 caratteri)</label><input id="su-p" name="password" type="password" minlength="8" autocomplete="new-password" required></div>'+
  '<div><label for="su-t">Cellulare (facoltativo)</label><input id="su-t" name="tel" type="tel" autocomplete="tel"></div>'+
  '<div><label for="su-b">Data di nascita (facoltativa)</label><input id="su-b" name="birth" type="date"></div>'+
  '<label class="chk"><input type="checkbox" name="bday"><span>Voglio ricevere gli auguri di compleanno via email.</span></label>'+
  '<label class="chk"><input type="checkbox" name="privacy" required><span>Acconsento al trattamento dei miei dati (nome, email, cellulare, data di nascita) da parte della chiesa per la gestione dell’area membri e, se richiesto, per gli auguri di compleanno.</span></label>'+
  '<button type="submit">Registrati</button><p class="msg" role="status"></p></form>';
  var fin=root.querySelector("#f-in"),fup=root.querySelector("#f-up");
  root.querySelectorAll("[data-t]").forEach(function(b){b.addEventListener("click",function(){
    var up=b.getAttribute("data-t")==="up";fin.hidden=up;fup.hidden=!up;
    root.querySelectorAll("[data-t]").forEach(function(x){x.classList.toggle("on",x===b);});});});
  fin.addEventListener("submit",async function(e){
    e.preventDefault();var s=fin.querySelector(".msg");s.textContent="Accesso in corso…";
    var r=await sb.auth.signInWithPassword({email:fin.email.value.trim(),password:fin.password.value});
    if(r.error){s.textContent="Accesso non riuscito: controlla email e password e di aver confermato l’email.";return;}
    load();
  });
  fup.addEventListener("submit",async function(e){
    e.preventDefault();var s=fup.querySelector(".msg");s.textContent="Invio in corso…";
    var birth=fup.birth.value||"";
    var r=await sb.auth.signUp({email:fup.email.value.trim(),password:fup.password.value,options:{
      emailRedirectTo:location.href.split("#")[0]+"#area",
      data:{full_name:fup.nome.value.trim(),phone:fup.tel.value.trim(),birth_date:birth,birthday_consent:!!(fup.bday.checked&&birth),privacy_consent:true}}});
    if(r.error){s.textContent="Registrazione non riuscita: "+r.error.message;return;}
    s.textContent="Registrazione inviata! Controlla la tua email per confermare l’indirizzo: poi un responsabile approverà il tuo accesso.";
    fup.reset();
  });
}

function showPending(){
  var n=profile&&profile.full_name?esc(profile.full_name.split(" ")[0]):"";
  root.innerHTML='<p class="msg">Ciao '+n+', la tua registrazione è in attesa di approvazione da parte di un responsabile. Appena sarà approvata potrai leggere e aggiungere le richieste di preghiera.</p><p><button type="button" class="alt" id="out">Esci</button></p>';
  root.querySelector("#out").addEventListener("click",function(){sb.auth.signOut().then(load);});
}

function showApp(){
  allPrayers=[];meeting=false;q="";
  var n=esc((profile.full_name||"").split(" ")[0]);
  root.innerHTML='<div class="bar"><b>Ciao '+n+'!</b><button type="button" class="alt" id="out">Esci</button></div>'+
  '<div class="tabs" id="tabs"><button type="button" class="alt on" data-tab="p">Preghiere</button><button type="button" class="alt" data-tab="c">Canti della domenica</button>'+(profile.is_admin?'<button type="button" class="alt" data-tab="a">Responsabili</button>':'')+'</div>'+
  '<div id="tab-p" class="tabp">'+
  '<form id="f-p" class="f"><div><label for="p-t">Aggiungi una richiesta di preghiera</label><textarea id="p-t" name="testo" maxlength="1000" required></textarea></div>'+
  '<label class="chk"><input type="checkbox" name="anon"><span>Pubblica in forma anonima</span></label>'+
  '<button type="submit">Aggiungi</button><p class="msg" role="status"></p></form>'+
  '<h3>Richieste di preghiera</h3><div class="ptools"><span class="chip" id="pcount"></span><input id="psearch" type="search" placeholder="Cerca nelle richieste…" aria-label="Cerca nelle richieste"><button type="button" class="alt" id="meet">Vista riunione</button></div><div id="plist"></div></div>'+
  '<div id="tab-c" class="tabp" hidden></div>'+
  (profile.is_admin?'<div id="tab-a" class="tabp" hidden><h3>Pannello responsabili</h3><div id="admin"></div></div>':'');
  root.querySelector("#out").addEventListener("click",function(){sb.auth.signOut().then(load);});
  root.querySelector("#tabs").addEventListener("click",function(e){
    var b=e.target.closest("[data-tab]");if(!b)return;var t=b.getAttribute("data-tab");
    root.querySelectorAll("#tabs [data-tab]").forEach(function(x){x.classList.toggle("on",x===b);});
    root.querySelectorAll(".tabp").forEach(function(p){p.hidden=p.id!=="tab-"+t;});
    if(t==="c")loadSongs();if(t==="a"&&profile.is_admin)loadAdmin();
  });
  root.querySelector("#tab-c").addEventListener("click",songClick);
  var f=root.querySelector("#f-p");
  f.addEventListener("submit",async function(e){
    e.preventDefault();var s=f.querySelector(".msg"),t=f.testo.value.trim();
    if(t.length<3){s.textContent="Scrivi almeno qualche parola.";return;}
    s.textContent="Invio in corso…";
    var r=await sb.from("prayers").insert({content:t,anonymous:f.anon.checked});
    if(r.error){s.textContent="Non è stato possibile aggiungere la richiesta.";return;}
    f.reset();s.textContent="Richiesta aggiunta.";loadPrayers();
  });
  root.querySelector("#plist").addEventListener("click",async function(e){
    var b=e.target.closest("[data-del]");if(!b||!confirm("Eliminare questa richiesta?"))return;
    await sb.from("prayers").delete().eq("id",b.getAttribute("data-del"));loadPrayers();
  });
  root.querySelector("#psearch").addEventListener("input",function(e){q=e.target.value.trim().toLowerCase();renderPrayers();});
  root.querySelector("#meet").addEventListener("click",function(e){meeting=!meeting;root.classList.toggle("meeting",meeting);e.target.textContent=meeting?"Esci dalla vista riunione":"Vista riunione";renderPrayers();if(meeting)window.scrollTo(0,0);});
  root.classList.remove("meeting");
  loadPrayers();if(profile.is_admin)loadAdmin();
}

function ago(d){var s=(Date.now()-new Date(d).getTime())/1000;if(s<3600)return"poco fa";if(s<86400)return Math.floor(s/3600)+" ore fa";var g=Math.floor(s/86400);if(g===1)return"ieri";if(g<30)return g+" giorni fa";return fmt(d);}
function ini(n){return n==="Anonimo"?"🕊":esc((n||"?").trim().charAt(0).toUpperCase());}

async function loadPrayers(){
  var r=await sb.from("prayers").select("id,user_id,author_name,content,created_at").order("created_at",{ascending:false}).limit(300);
  if(r.error){root.querySelector("#plist").textContent="Impossibile caricare le richieste.";return;}
  allPrayers=r.data||[];renderPrayers();
}

function renderPrayers(){
  var el=root.querySelector("#plist"),cnt=root.querySelector("#pcount");if(!el)return;
  var list=allPrayers.filter(function(p){return !q||(p.content+" "+p.author_name).toLowerCase().indexOf(q)>=0;});
  cnt.textContent=list.length+(list.length===1?" richiesta":" richieste");
  if(!list.length){el.innerHTML='<p class="msg">'+(allPrayers.length?"Nessuna richiesta trovata.":"Nessuna richiesta per ora.")+"</p>";return;}
  el.innerHTML=list.map(function(p){
    var own=(p.user_id===user.id||profile.is_admin)&&!meeting;
    return '<article class="prayer"><div class="av'+(p.author_name==="Anonimo"?" anon":"")+'">'+ini(p.author_name)+'</div><div class="pb"><p class="pt">'+esc(p.content).replace(/\n/g,"<br>")+'</p><p class="meta"><b>'+esc(p.author_name)+"</b> · "+ago(p.created_at)+(own?' · <button type="button" class="lnk" data-del="'+p.id+'">Elimina</button>':"")+"</p></div></article>";
  }).join("");
}

async function loadAdmin(){
  var box=root.querySelector("#admin");
  var a=await sb.from("profiles").select("id,full_name,email,created_at").eq("approved",false).order("created_at");
  var b=await sb.from("profiles").select("full_name,birth_date").eq("approved",true).eq("birthday_consent",true).not("birth_date","is",null);
  var now=new Date(),mo=now.getMonth()+1,td=now.getDate(),MON=["gen","feb","mar","apr","mag","giu","lug","ago","set","ott","nov","dic"];
  var bd=(b.data||[]).filter(function(p){return +p.birth_date.split("-")[1]===mo;}).sort(function(x,y){return +x.birth_date.split("-")[2]-+y.birth_date.split("-")[2];});
  box.innerHTML='<h4>Registrazioni da approvare</h4>'+((a.data&&a.data.length)?a.data.map(function(p){
    return '<div class="pend"><div><b>'+esc(p.full_name)+"</b><small>"+esc(p.email)+'</small></div><button type="button" data-ap="'+p.id+'">Approva</button></div>';}).join(""):'<p class="meta">Nessuna richiesta in attesa.</p>')+
  '<h4>Compleanni di questo mese</h4>'+(bd.length?'<div class="bdays">'+bd.map(function(p){
    var day=+p.birth_date.split("-")[2],diff=day-td;
    var when=diff===0?"Oggi! 🎉":diff>0?"fra "+diff+(diff===1?" giorno":" giorni"):"già festeggiato";
    return '<div class="bday'+(diff===0?" today":"")+'"><div class="bd-d"><b>'+day+"</b><span>"+MON[mo-1]+'</span></div><div class="bd-n">'+esc(p.full_name)+"<small>"+when+"</small></div></div>";}).join("")+"</div>":'<p class="meta">Nessun compleanno registrato.</p>');
  box.onclick=async function(e){var x=e.target.closest("[data-ap]");if(!x)return;
    await sb.from("profiles").update({approved:true}).eq("id",x.getAttribute("data-ap"));loadAdmin();};
}

// ---------- Canti della domenica ----------
var YT=/^https?:\/\/(www\.|m\.)?(youtube\.com|youtu\.be)\//i;
function nextSunday(){var d=new Date();d.setDate(d.getDate()+((7-d.getDay())%7));return d.getFullYear()+"-"+String(d.getMonth()+1).padStart(2,"0")+"-"+String(d.getDate()).padStart(2,"0");}
function longDate(s){try{return new Date(s+"T12:00:00").toLocaleDateString("it-IT",{weekday:"long",day:"numeric",month:"long",year:"numeric"});}catch(e){return s;}}
function linkRow(){return '<div class="lr"><input name="lt" placeholder="Titolo del canto" maxlength="80" aria-label="Titolo del canto"><input name="lu" type="url" placeholder="https://www.youtube.com/watch?v=…" aria-label="Link YouTube"></div>';}
function songForm(){
  return '<form id="f-s" class="f songform"><h4>Carica i canti della domenica</h4>'+
  '<div><label for="s-d">Domenica</label><input id="s-d" name="sunday" type="date" value="'+nextSunday()+'" required></div>'+
  '<div><label for="s-t">Titolo o nota (facoltativo)</label><input id="s-t" name="title" maxlength="120"></div>'+
  '<div><label for="s-f">PDF con i testi dei canti (facoltativo, max 10 MB)</label><input id="s-f" name="file" type="file" accept="application/pdf"></div>'+
  '<div id="s-links"><label>Link YouTube dei canti</label>'+linkRow()+'</div>'+
  '<button type="button" class="alt" id="s-add">+ Aggiungi un altro link</button>'+
  '<button type="submit">Pubblica per i membri</button><p class="msg" role="status"></p></form>';
}
function songCard(s,urls){
  var links=(Array.isArray(s.links)?s.links:[]).filter(function(l){return l&&YT.test(l.url||"");});
  var pdf=s.pdf_path&&urls[s.pdf_path];
  return '<div class="song">'+(s.title?'<p class="st">'+esc(s.title)+'</p>':"")+
   (pdf?'<p><a class="btn" href="'+esc(pdf)+'" target="_blank" rel="noopener noreferrer">📄 Apri il testo dei canti (PDF)</a></p>':(s.pdf_path?'<p class="meta">PDF non disponibile al momento.</p>':""))+
   (links.length?'<div class="yt">'+links.map(function(l){return '<a class="ytl" href="'+esc(l.url)+'" target="_blank" rel="noopener noreferrer">▶ '+esc(l.title||"Ascolta su YouTube")+"</a>";}).join("")+"</div>":"")+
   (profile.is_admin?'<p class="meta"><button type="button" class="lnk" data-delset="'+s.id+'" data-p="'+esc(s.pdf_path||"")+'">Elimina questa domenica</button></p>':"")+"</div>";
}
async function loadSongs(){
  var el=root.querySelector("#tab-c");
  var r=await sb.from("songsets").select("*").order("sunday",{ascending:false}).limit(9);
  if(r.error){el.innerHTML='<p class="msg">Impossibile caricare i canti.</p>';return;}
  var rows=r.data||[],urls={},paths=rows.map(function(s){return s.pdf_path;}).filter(Boolean);
  if(paths.length){var u=await sb.storage.from("canti").createSignedUrls(paths,21600);(u.data||[]).forEach(function(x){if(x&&x.signedUrl)urls[x.path]=x.signedUrl;});}
  var form=profile.is_admin?songForm():"";
  if(!rows.length){el.innerHTML=form+'<p class="msg">I canti della domenica non sono ancora stati caricati.</p>';bindSongForm(el);return;}
  el.innerHTML=form+'<h3>Canti di '+esc(longDate(rows[0].sunday))+"</h3>"+songCard(rows[0],urls)+
    (rows.length>1?'<details class="old"><summary>Domeniche precedenti</summary>'+rows.slice(1).map(function(s){return "<h4>"+esc(longDate(s.sunday))+"</h4>"+songCard(s,urls);}).join("")+"</details>":"");
  bindSongForm(el);
}
function bindSongForm(el){
  var f=el.querySelector("#f-s");if(!f)return;
  el.querySelector("#s-add").addEventListener("click",function(){el.querySelector("#s-links").insertAdjacentHTML("beforeend",linkRow());});
  f.addEventListener("submit",async function(e){
    e.preventDefault();var s=f.querySelector(".msg"),file=f.file.files[0];
    var ts=f.querySelectorAll('input[name="lt"]'),us=f.querySelectorAll('input[name="lu"]'),links=[];
    for(var i=0;i<us.length;i++){var u=us[i].value.trim();if(!u)continue;if(!YT.test(u)){s.textContent="I link devono essere di YouTube.";return;}links.push({title:ts[i].value.trim(),url:u});}
    if(!file&&!links.length){s.textContent="Aggiungi almeno un PDF o un link YouTube.";return;}
    if(file&&(file.type!=="application/pdf"||file.size>10485760)){s.textContent="Il file deve essere un PDF di al massimo 10 MB.";return;}
    s.textContent="Caricamento in corso…";
    var old=await sb.from("songsets").select("id,pdf_path").eq("sunday",f.sunday.value).maybeSingle();
    var oldPath=old.data?old.data.pdf_path:null,path=oldPath;
    if(file){
      path=f.sunday.value+"/"+Date.now()+"-"+file.name.replace(/[^a-zA-Z0-9._-]+/g,"-").slice(-60);
      var up=await sb.storage.from("canti").upload(path,file,{contentType:"application/pdf",upsert:false});
      if(up.error){s.textContent="Caricamento del PDF non riuscito.";return;}
    }
    var r=await sb.from("songsets").upsert({sunday:f.sunday.value,title:f.title.value.trim()||null,pdf_path:path||null,links:links},{onConflict:"sunday"});
    if(r.error){s.textContent="Salvataggio non riuscito.";return;}
    if(file&&oldPath&&oldPath!==path)await sb.storage.from("canti").remove([oldPath]);
    loadSongs();
  });
}
async function songClick(e){
  var d=e.target.closest("[data-delset]");
  if(d&&confirm("Eliminare i canti di questa domenica?")){
    var p=d.getAttribute("data-p");
    await sb.from("songsets").delete().eq("id",d.getAttribute("data-delset"));
    if(p)await sb.storage.from("canti").remove([p]);
    loadSongs();
  }
}

msg("Caricamento…");
load().catch(function(e){console.error(e);msg("Non riesco a collegarmi all’archivio. Controlla indirizzo e chiave in js/config.js (usa la chiave «anon», che inizia con eyJ). Dettaglio: "+esc(e&&e.message?e.message:e));});
})();

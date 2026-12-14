"use strict";
const $ = id => document.getElementById(id);
const people = ["Ana Torres", "Luis Vega", "Diego Ríos", "María Salas"];
const types = ["Ensamblaje", "Mantenimiento", "Reparación"];
const key = "techcon.control.v1";
const views = {panel:"Panel general", asistencia:"Asistencia", trabajos:"Trabajos técnicos", reportes:"Reporte de productividad"};
const esc = value => String(value).replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const localDay = time => new Date(time).toLocaleDateString("sv-SE");
const clock = time => new Date(time).toLocaleTimeString("es-PE",{hour:"2-digit",minute:"2-digit",hour12:false});
const minutes = (a,b) => Math.max(0, Math.floor((b-a)/60000));
const duration = n => n < 60 ? n+" min" : Math.floor(n/60)+" h "+n%60+" min";
function example() {
  const d = new Date(); d.setDate(d.getDate()-1);
  if (d.getDay() === 0) d.setDate(d.getDate()-1);
  function at(h,m=0){return new Date(d.getFullYear(),d.getMonth(),d.getDate(),h,m).getTime();}
  const tasks = ["Ensamblaje de estación de diseño","Limpieza y cambio de pasta térmica","Diagnóstico de equipo sin video","Mantenimiento de laptop"];
  return {
    shifts:people.map((p,i)=>({p,start:at(9,i===2?42:30),end:at(17)})),
    jobs:tasks.map((name,i)=>({p:people[i],type:types[[0,1,2,1][i]],name,start:at(10,30),end:at(11,i*10)}))
  };
}
let db = { shifts: [], jobs: [] };
let view="panel", formMode="", timer;
const nowDay=()=>localDay(Date.now());
const openShift=p=>db.shifts.find(s=>s.p===p&&!s.end);
const openJob=p=>db.jobs.find(j=>j.p===p&&!j.end);
const weekStart=new Date();weekStart.setDate(weekStart.getDate()-6);
let since=localDay(weekStart),until=nowDay(),person="";
const pill=(s,on=false)=>'<span class="pill '+(on?'green':'')+'">'+esc(s)+'</span>';
const options=arr=>arr.map(x=>'<option>'+esc(x)+'</option>').join("");
function table(head,rows){return rows.length?'<table><thead><tr>'+head.map(h=>'<th>'+h+'</th>').join("")+'</tr></thead><tbody>'+rows.map(row=>'<tr>'+row.map(v=>'<td>'+v+'</td>').join("")+'</tr>').join("")+'</tbody></table>':'<p class="empty">Sin registros para esta selección.</p>';}
function cards(items){return '<div class="cards">'+items.map(([label,value])=>'<div class="card">'+label+'<b class="value">'+value+'</b></div>').join("")+'</div>';}
function stats(){
  return people.filter(p=>!person||p===person).map(p=>{
    const matches=r=>r.p===p&&localDay(r.start)>=since&&localDay(r.start)<=until;
    const shifts=db.shifts.filter(matches), jobs=db.jobs.filter(matches), done=jobs.filter(j=>j.end);
    const total=done.reduce((n,j)=>n+minutes(j.start,j.end),0);
    return [p,shifts.length,shifts.filter(s=>late(s.start)).length,jobs.length,done.length,total,done.length?Math.round(total/done.length):0];
  });
}
function late(t){const d=new Date(t);return d.getHours()*60+d.getMinutes()>570;}
function panel(){
  const active=db.shifts.filter(s=>!s.end),running=db.jobs.filter(j=>!j.end);
  const today=db.jobs.filter(j=>j.end&&localDay(j.end)===nowDay());
  const cutoff=new Date();cutoff.setDate(cutoff.getDate()-6);
  const recent=db.jobs.filter(j=>j.end&&localDay(j.end)>=localDay(cutoff));
  return '<p class="date">'+new Date().toLocaleDateString("es-PE",{dateStyle:"full"})+'</p>'+cards([["Técnicos en turno",active.length+" / "+people.length],["Trabajos en curso",running.length],["Finalizados hoy",today.length]])+
  '<div class="columns"><section><h2>Equipo técnico</h2>'+people.map(p=>'<div class="listrow"><span class="name"><span class="avatar">'+p.split(" ").map(w=>w[0]).join("")+'</span>'+p+'</span>'+pill(openJob(p)?"En trabajo":openShift(p)?"Disponible":"Fuera de turno",!!openShift(p))+'</div>').join("")+'</section><section><h2>Trabajos finalizados</h2><p class="muted">Últimos 7 días · '+recent.length+' trabajos</p>'+types.map(t=>{const count=recent.filter(j=>j.type===t).length;return '<div class="meter"><span>'+t+'</span><b>'+count+'</b></div><div class="bar"><i style="width:'+100*count/Math.max(1,recent.length)+'%"></i></div>';}).join("")+'</section></div>';
}
const stamp=t=>localDay(t)+" · "+clock(t);
const finishButton=(kind,p,label)=>'<button data-finish="'+kind+'" data-start="'+(kind==="job"?openJob(p):openShift(p)).start+'" data-person="'+esc(p)+'">'+label+'</button>';
function reopenButton(s){return '<button data-reopen="true" data-start="'+s.start+'" data-end="'+s.end+'" data-person="'+esc(s.p)+'">Reabrir turno</button>';}
function attendance(){return '<section class="tablebox"><h2>Registro de jornadas</h2><p class="muted">Horario laboral: lunes a sábado, de 09:30 a. m. a 07:30 p. m. La entrada se considera tardía después de las 09:30 a. m. Si marcas la salida por error, puedes reabrir la jornada de hoy.</p>'+table(["Técnico","Entrada","Puntualidad","Salida","Jornada"],[...db.shifts].reverse().map(s=>[s.p,stamp(s.start),pill(late(s.start)?"Tardanza":"Puntual",!late(s.start)),s.end?stamp(s.end)+(localDay(s.start)===nowDay()&&localDay(s.end)===nowDay()?'<br>'+reopenButton(s):''):finishButton("shift",s.p,"Marcar salida"),s.end?duration(minutes(s.start,s.end)):pill("En turno",true)]))+'</section>';}
function jobs(){return '<section class="tablebox"><h2>Historial de trabajos</h2>'+table(["Trabajo","Técnico","Inicio","Fin","Tiempo","Estado"],[...db.jobs].reverse().map(j=>[esc(j.name)+'<br><small>'+esc(j.type)+'</small>',j.p,stamp(j.start),j.end?stamp(j.end):"—",duration(minutes(j.start,j.end||Date.now())),j.end?pill("Finalizado",true):finishButton("job",j.p,"Finalizar")]))+'</section>';}
const headers=["Técnico","Jornadas","Tardanzas","Iniciados","Finalizados","Minutos de ejecución","Promedio (min)"];
function reports(){
 const rows=stats(),sum=i=>rows.reduce((n,r)=>n+r[i],0);
 return '<div class="filters"><label>Desde<input id="since" type="date" value="'+since+'" max="'+until+'"></label><label>Hasta<input id="until" type="date" value="'+until+'" min="'+since+'"></label><label>Técnico<select id="person"><option value="">Todo el equipo</option>'+options(people)+'</select></label></div>'+
 cards([["Trabajos finalizados",sum(4)],["Tiempo de ejecución",duration(sum(5))],["Promedio por trabajo",sum(4)?duration(Math.round(sum(5)/sum(4))):"—"]])+
 '<section class="tablebox"><h2>Resultados por técnico</h2><p class="muted">El período corresponde a la fecha de inicio. Los tiempos incluyen únicamente trabajos finalizados.</p>'+table(headers,rows)+'</section>';
}
function render(){
 $("title").textContent=views[view];
 $("action").textContent={panel:"+ Marcar entrada",asistencia:"+ Marcar entrada",trabajos:"+ Iniciar trabajo",reportes:"Descargar CSV"}[view];
 document.querySelectorAll("[data-view]").forEach(b=>{b.classList.toggle("active",b.dataset.view===view);b.setAttribute("aria-current",b.dataset.view===view?"page":"false");});
 $("content").innerHTML=({panel,asistencia:attendance,trabajos:jobs,reportes:reports})[view]();
 if(view==="reportes")$("person").value=person;
}
function notify(msg){clearTimeout(timer);$("notice").textContent=msg;timer=setTimeout(()=>$("notice").textContent="",4500);}
function eligible(p){return formMode==="shift"?!openShift(p)&&!db.shifts.some(s=>s.p===p&&localDay(s.start)===nowDay()):openShift(p)&&!openJob(p);}
function showForm(mode){
 formMode=mode;const available=people.filter(eligible);
 if(!available.length){notify(mode==="shift"?"El equipo ya registró su entrada de hoy.":"Primero marca la entrada de un técnico que tenga su turno disponible.");return;}
 $("dialogtitle").textContent=mode==="shift"?"Marcar entrada":"Iniciar trabajo";
 $("fields").innerHTML='<label>Técnico<select id="worker">'+options(available)+'</select></label>'+(mode==="job"?'<label>Tipo de actividad<select id="type">'+options(types)+'</select></label><label>Descripción del trabajo<input id="task" maxlength="120" required placeholder="Ej. Ensamblaje de PC de oficina"></label>':'<p class="muted">Se guardará la fecha y hora actual de este equipo.</p>');
 $("error").textContent="";$("dialog").showModal();
}
$("close").onclick=()=>$("dialog").close();
document.querySelector("nav").onclick=e=>{
 const nextView=e.target.dataset.view;
 if(!nextView||nextView===view)return;
 view=nextView;
 render();
 const content=$("content");
 content.classList.remove("view-enter");
 void content.offsetWidth;
 content.classList.add("view-enter");
};
$("content").onchange=e=>{
 const el=e.target;
 if(el.id==="person")person=el.value;
 else if(el.id==="since"||el.id==="until"){if(!el.value||!el.validity.valid){notify("Selecciona un intervalo de fechas válido.");render();return;}if(el.id==="since")since=el.value;else until=el.value;}
 else return;render();
};
$("action").onclick=()=>{
 if(view!=="reportes"){showForm(view==="trabajos"?"job":"shift");return;}
 const lines=[["Desde","Hasta",...headers],...stats().map(row=>[since,until,...row])];
 const blob=new Blob(["\ufeff"+lines.map(row=>row.join(";")).join("\r\n")],{type:"text/csv;charset=utf-8"});
 const a=document.createElement("a");a.href=URL.createObjectURL(blob);a.download="productividad-"+since+"_"+until+".csv";a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1500);
};

// Un documento privado por cuenta para esta demostración de cuatro técnicos.
firebase.initializeApp({
  apiKey: "AIzaSyBd8UERlbg--zLu9X4tm5m76-T1l60XbXc",
  authDomain: "techconasistencia.firebaseapp.com",
  projectId: "techconasistencia",
  storageBucket: "techconasistencia.firebasestorage.app",
  messagingSenderId: "827507313599",
  appId: "1:827507313599:web:1bc763b1a2903ff5fcaf0a"
});
const auth = firebase.auth();
const cloud = firebase.firestore();
let panelRef = null;
let stopListening = null;
let busy = false;

function validData(data) {
  const validTime = t => Number.isSafeInteger(t) && t > 0 && t < 8640000000000000;
  const validRow = r => r && people.includes(r.p) && validTime(r.start)
    && (r.end === null || (validTime(r.end) && r.end >= r.start));
  return Array.isArray(data?.shifts) && data.shifts.every(validRow)
    && Array.isArray(data.jobs) && data.jobs.every(r => validRow(r)
      && types.includes(r.type) && typeof r.name === "string");
}

function localRecords() {
  try {
    const records = JSON.parse(localStorage.getItem(key));
    if (validData(records)) return records;
  } catch {
    // El panel en la nube también funciona si no hay acceso al historial local.
  }
  return null;
}

function screen(mode, title, message) {
  $("workspace").hidden = mode !== "panel";
  $("access").hidden = mode === "panel";
  $("login").hidden = mode !== "login";
  $("start").hidden = mode !== "start";
  $("retry").hidden = mode !== "retry";
  $("welcome").textContent = title;
  $("message").textContent = message;
  if (mode !== "panel") $("dialog").close();
}

function failure(error) {
  if (error.code === "permission-denied") return "Acceso denegado. Publica las reglas de firestore.rules en Firestore → Reglas y vuelve a intentarlo.";
  if (error instanceof UserError || error.name === "UserError") return error.message;
  if (error.code) return "No se pudo guardar. Código: " + error.code + (error.message ? " · " + error.message : "");
  return "No se pudo guardar. " + (error.message || "Error inesperado del navegador.");
}

auth.onAuthStateChanged(user => {
  if (stopListening) stopListening();
  panelRef = null;
  db = {shifts: [], jobs: []};
  $("content").replaceChildren();
  $("logout").hidden = !user;
  $("status").textContent = user ? "Conectando…" : "Acceso privado";
  view = "panel";
  if (!user) {
    screen("login", "Acceso al panel", "Usa tu cuenta de Techcon en ambos dispositivos.");
    return;
  }
  screen("wait", "Abriendo el panel", "Consultando los registros de la cuenta…");
  const ref = cloud.collection("paneles").doc(user.uid);
  panelRef = ref;
  stopListening = ref.onSnapshot({includeMetadataChanges:true}, snapshot => {
    if (ref !== panelRef || snapshot.metadata.hasPendingWrites) return;
    if (snapshot.metadata.fromCache) {
      $("status").textContent = "Esperando conexión";
      if ($("workspace").hidden) screen("wait","Esperando conexión","Comprueba el acceso a Internet.");
      return;
    }
    $("status").textContent = "● Sincronizado";
    if (!snapshot.exists) {
      const previous = localRecords();
      $("import").hidden = !previous;
      const hint = previous ? "Puedes copiar " + previous.shifts.length + " jornadas y " + previous.jobs.length + " trabajos de este navegador." : "Si tienes datos anteriores, abre primero la nueva versión desde la dirección y el navegador originales.";
      screen("start","Primer acceso",hint + " Elige una opción una sola vez para todos tus dispositivos.");
      return;
    }
    if (!validData(snapshot.data())) {
      screen("retry","Datos incompatibles","Revisa el formato del documento antes de continuar.");
      return;
    }
    db = snapshot.data();
    screen("panel","","");
    render();
  }, error => {
    if (ref !== panelRef) return;
    $("status").textContent = "Sin sincronizar";
    screen("retry","No se pudo abrir el panel",failure(error));
  });
});

$("login").onsubmit = async event => {
  event.preventDefault();
  const button = $("login").querySelector("button");
  button.disabled = true;
  try {
    await auth.signInWithEmailAndPassword($("email").value.trim(), $("password").value);
    $("password").value = "";
  } catch (error) {
    $("message").textContent = "Revisa tu correo y contraseña y que esté habilitado el acceso por correo en Firebase. Código: " + error.code;
  } finally {
    button.disabled = false;
  }
};
$("logout").onclick = () => auth.signOut();
$("retry").onclick = () => location.reload();

class UserError extends Error {}

// Firestore repite la transacción si otro dispositivo modifica el panel.
async function save(change, success) {
  if (busy || !panelRef) return;
  const ref = panelRef;
  busy = true;
  const controls = document.querySelectorAll("#start button, #workspace button, #dialog button, #logout");
  controls.forEach(button => button.disabled = true);
  try {
    await cloud.runTransaction(async transaction => {
      const snapshot = await transaction.get(ref);
      const data = snapshot.exists ? snapshot.data() : null;
      if (snapshot.exists && !validData(data)) throw new UserError("Formato de datos incompatible.");
      const next = change(data);
      if (!validData(next)) throw new UserError("Revisa los horarios y los datos del registro.");
      transaction.set(ref, next);
    });
    $("dialog").close();
    notify(success);
  } catch (error) {
    if ($("dialog").open) $("error").textContent = failure(error);
    else if (!$("start").hidden) $("message").textContent = failure(error);
    else notify(failure(error));
  } finally {
    busy = false;
    controls.forEach(button => button.disabled = false);
  }
}

function initialize(records) {
  return save(current => {
    if (current) throw new UserError("El panel ya se creó en otro dispositivo.");
    return records;
  }, "Panel creado.");
}
$("empty").onclick = () => initialize({shifts: [], jobs: []});
$("demo").onclick = () => initialize(example());
$("import").onclick = () => initialize(localRecords());

function updateRecords(data, action) {
  if (!data) throw new UserError("Vuelve a abrir el panel.");
  const {p, kind, time, start, end, name, type} = action;
  const active = r => r.p === p && !r.end;
  const shift = data.shifts.find(active);
  const job = data.jobs.find(active);
  if (kind === "entry") {
    if (shift || data.shifts.some(r => r.p === p && localDay(r.start) === localDay(time))) {
      throw new UserError("Ya hay una entrada registrada.");
    }
    data.shifts.push({p, start: time, end: null});
  } else if (kind === "begin") {
    if (!shift || job || shift.start !== start || time < shift.start) {
      throw new UserError("Revisa la jornada y los trabajos activos de este técnico.");
    }
    data.jobs.push({p, start: time, end: null, name, type});
  } else if (kind === "reopen") {
    const record = data.shifts.find(r => r.p === p && r.start === start);
    if (!record || record.end !== end || !end || localDay(start) !== localDay(time)
      || localDay(end) !== localDay(time) || shift || job) {
      throw new UserError("Solo puedes reabrir la jornada cerrada de hoy si no hay otra jornada o actividad abierta.");
    }
    record.end = null;
  } else {
    const record = kind === "job" ? job : shift;
    if (!record || record.start !== start) throw new UserError("Este registro ya cambió en otro dispositivo.");
    if (kind === "shift" && job) throw new UserError("Primero finaliza el trabajo en curso.");
    record.end = time;
  }
  return data;
}

$("form").onsubmit = event => {
  event.preventDefault();
  const p = $("worker").value;
  const entry = formMode === "shift";
  const action = {p, time: Date.now(), kind: entry ? "entry" : "begin"};
  if (!entry) {
    action.start = openShift(p)?.start;
    action.name = $("task").value.trim();
    action.type = $("type").value;
    if (!action.name) {
      $("error").textContent = "Describe el trabajo.";
      return;
    }
  }
  save(data => updateRecords(data, action), entry ? "Entrada registrada." : "Trabajo iniciado.");
};

$("content").onclick = event => {
  const {finish, reopen, person, start, end} = event.target.dataset;
  if (!finish && !reopen) return;
  const kind = reopen ? "reopen" : finish;
  const action = {p: person, time: Date.now(), start: Number(start), kind};
  if (reopen) action.end = Number(end);
  save(data => updateRecords(data, action), reopen ? "Jornada reabierta. La entrada original se conserva." : finish === "job" ? "Trabajo finalizado." : "Salida registrada.");
};
setInterval(() => {
  if (!$("workspace").hidden && view !== "reportes" && !$("dialog").open && !busy) render();
}, 60000);

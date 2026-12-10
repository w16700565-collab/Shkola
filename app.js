// Адрес API загружается из data.json. Пока сервер не подключён, домашние задания отключены.
let homeworkData = []; // массив ДЗ с сервера: [{day, subject, text}, ...]

// Данные расписания загружаются из data.json перед запуском приложения.
let schedule = {};
let teachers = {};
let bells = [];
let dayNames = [];
let shortDays = {};
let API_URL = "";

let selectedDay=1;
const $=id=>document.getElementById(id);
const mins=s=>{const [h,m]=s.split(":").map(Number);return h*60+m};
const pad=n=>String(n).padStart(2,"0");
const esc=s=>String(s).replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));

// ПОЛУЧЕНИЕ ДАННЫХ (GET)
async function fetchHomework(){
 try{
  const res=await fetch(API_URL);
  if(!res.ok)throw new Error("HTTP "+res.status);
  const data=await res.json();
  homeworkData=Array.isArray(data)?data:[];
  renderList();
 }catch(e){
  console.error("Ошибка загрузки ДЗ:",e);
 }
}

// Ищем ДЗ по дню и предмету (если записей несколько — берём последнюю)
function getHomework(day,subject){
 for(let i=homeworkData.length-1;i>=0;i--){
  const h=homeworkData[i];
  if(h&&String(h.day)===String(day)&&h.subject===subject&&h.text)return h.text;
 }
 return "";
}

function renderTabs(){
 $("dayTabs").innerHTML=[1,2,3,4,5].map(d=>`<button class="${d===selectedDay?"active":""}" data-day="${d}">${shortDays[d]}</button>`).join("");
 $("dayTabs").querySelectorAll("button").forEach(b=>b.addEventListener("click",()=>{selectedDay=Number(b.dataset.day);renderTabs();renderList();}));
}

function renderList(){
 const lessons=schedule[selectedDay];
 $("countLessons").textContent=lessons.length;
 $("lessonList").innerHTML=lessons.map((name,i)=>{
  const hw=getHomework(selectedDay,name);
  const hwHtml=hw?`<div class="hw">ДЗ: ${esc(hw)}</div>`:"";
  return `<div class="item" id="lesson-${i}" data-i="${i}">
   <div class="num">${i+1}</div>
   <div>
    <div class="subject">${name}${hwHtml}</div>
    <div class="time">${bells[i][0]} — ${bells[i][1]}</div>
   </div>
   <div class="tag">${i===0?"СТАРТ":"УРОК"}</div>
  </div>`;
 }).join("");
 update(); // сразу вернуть подсветку текущего/прошедшего урока
}

function update(){
 const now=new Date(),day=now.getDay(),today=schedule[day];
 const nowSeconds=now.getHours()*3600+now.getMinutes()*60+now.getSeconds();
 const current=Math.floor(nowSeconds/60),sec=now.getSeconds();

 $("clock").innerHTML=`${pad(now.getHours())}:${pad(now.getMinutes())}<small>:${pad(sec)}</small>`;
 $("dayName").textContent=dayNames[day];
 $("dateText").textContent=now.toLocaleDateString("ru-RU",{day:"numeric",month:"long",year:"numeric"});

 if(!today){
  $("statusLabel").textContent="РЕЖИМ ОТДЫХА";
  $("mainStatus").textContent="Выходной 🎉";
  $("mainMeta").textContent="Сегодня уроков по расписанию нет";
  $("timerLabel").textContent="СТАТУС";
  $("timer").textContent="Отдыхай";
  $("nextSubject").textContent="—";
  $("progress").style.width="0%";
 }else{
  let state="after",idx=-1,next=-1,secondsLeft=0,elapsedSeconds=0;
  for(let i=0;i<today.length;i++){
   const start=mins(bells[i][0])*60,end=mins(bells[i][1])*60;
   if(nowSeconds<start){
    state=i===0?"before":"break";next=i;secondsLeft=start-nowSeconds;break;
   }
   if(nowSeconds<end){
    state="lesson";idx=i;next=i+1<today.length?i+1:-1;
    secondsLeft=end-nowSeconds;elapsedSeconds=nowSeconds-start;break;
   }
  }

  if(state==="lesson"){
   $("statusLabel").textContent="ИДЁТ УРОК";
   $("mainStatus").textContent=`${idx+1}-й урок · ${today[idx]}`;
   $("mainMeta").textContent=`${bells[idx][0]} — ${bells[idx][1]}`;
   $("timerLabel").textContent="ДО КОНЦА УРОКА";
   $("timer").textContent=`${pad(Math.floor(secondsLeft/60))}:${pad(secondsLeft%60)}`;
   $("nextSubject").textContent=next>=0?today[next]:"Уроки окончены";
   $("progress").style.width=`${Math.min(100,(elapsedSeconds/2400)*100)}%`;
  }else if(state==="break"||state==="before"){
   $("statusLabel").textContent=state==="before"?"СКОРО НАЧАЛО":"ПЕРЕМЕНА";
   $("mainStatus").textContent=state==="before"?"Доброе утро! ☀️":"Время отдохнуть ☕";
   $("mainMeta").textContent=`Следующий урок: ${today[next]} · ${bells[next][0]}`;
   $("timerLabel").textContent=state==="before"?"ДО ПЕРВОГО УРОКА":"ДО СЛЕДУЮЩЕГО УРОКА";
   $("timer").textContent=`${pad(Math.floor(secondsLeft/60))}:${pad(secondsLeft%60)}`;
   $("nextSubject").textContent=today[next];
   $("progress").style.width="0%";
  }else{
   $("statusLabel").textContent="ФИНИШ";
   $("mainStatus").textContent="Уроки закончились! 🎉";
   $("mainMeta").textContent="На сегодня всё. Хорошего отдыха!";
   $("timerLabel").textContent="СТАТУС";
   $("timer").textContent="ГОТОВО";
   $("nextSubject").textContent="До завтра";
   $("progress").style.width="100%";
  }
 }

 document.querySelectorAll(".item").forEach((el,i)=>{
  el.classList.remove("current","done");
  if(today && selectedDay===day){
   const start=mins(bells[i][0])*60,end=mins(bells[i][1])*60;
   if(nowSeconds>=end)el.classList.add("done");
   if(nowSeconds>=start&&nowSeconds<end)el.classList.add("current");
  }
 });
}

// Логика учителей (зажатие)
(function(){
 const list=$("lessonList"),pop=$("teacherPop");
 let timer=null,hideTimer=null,pressed=null,sx=0,sy=0;
 function showPop(el){
  const name=schedule[selectedDay][Number(el.dataset.i)],teacher=teachers[name];
  if(!teacher)return false;
  pop.innerHTML=`<small>${name}</small><b>🧑‍🏫 ${teacher}</b>`;
  const r=el.getBoundingClientRect(),w=pop.offsetWidth,h=pop.offsetHeight;
  pop.style.left=Math.max(10,Math.min(r.left+r.width/2-w/2,innerWidth-w-10))+"px";
  const above=r.top-h-10;
  pop.style.top=(above>=10?above:r.bottom+10)+"px";
  clearTimeout(hideTimer);pop.classList.add("show");
  return true;
 }
 function clearPress(){clearTimeout(timer);timer=null;if(pressed){pressed.classList.remove("pressed");pressed=null;}}
 function release(){
  clearPress();
  if(pop.classList.contains("show")){clearTimeout(hideTimer);hideTimer=setTimeout(()=>pop.classList.remove("show"),1800);}
 }
 list.addEventListener("pointerdown",e=>{
  const el=e.target.closest(".item");if(!el)return;
  clearPress();sx=e.clientX;sy=e.clientY;
  timer=setTimeout(()=>{
   if(showPop(el)){pressed=el;el.classList.add("pressed");try{navigator.vibrate&&navigator.vibrate(15)}catch(_){}}
  },450);
 });
 list.addEventListener("pointermove",e=>{if(timer&&Math.hypot(e.clientX-sx,e.clientY-sy)>10)clearPress();});
 ["pointerup","pointercancel","pointerleave"].forEach(t=>list.addEventListener(t,release));
 list.addEventListener("contextmenu",e=>e.preventDefault());
 addEventListener("scroll",()=>{clearPress();pop.classList.remove("show");},{passive:true});
})();

// ЛОГИКА АДМИНКИ
const ADMIN_PASSWORD="313916";
const adminBtn=$("adminBtn"),adminModal=$("adminModal"),closeAdmin=$("closeAdmin"),
 adminDay=$("adminDay"),adminSubject=$("adminSubject"),adminText=$("adminText"),saveHwBtn=$("saveHwBtn");

// Предметы подтягиваются из schedule по выбранному дню
function updateSubjectSelect(){
 const subjects=schedule[adminDay.value]||[];
 adminSubject.innerHTML=subjects.map(s=>`<option value="${esc(s)}">${esc(s)}</option>`).join("");
}
function openAdmin(){
 adminDay.value=String(selectedDay);
 updateSubjectSelect();
 adminModal.classList.add("open");
}
function closeAdminModal(){adminModal.classList.remove("open");}

adminBtn.onclick=()=>{
 const pwd=prompt("Введите пароль:");
 if(pwd===null)return;
 if(pwd===ADMIN_PASSWORD)openAdmin();else alert("Неверный пароль");
};
closeAdmin.onclick=closeAdminModal;
adminModal.addEventListener("click",e=>{if(e.target===adminModal)closeAdminModal();});
addEventListener("keydown",e=>{if(e.key==="Escape")closeAdminModal();});
adminDay.onchange=updateSubjectSelect;

// ОТПРАВКА ДЗ (POST)
saveHwBtn.onclick=async()=>{
 const text=adminText.value.trim();
 if(!text){alert("Напиши текст домашки!");return;}
 saveHwBtn.disabled=true;
 try{
  const res=await fetch(API_URL,{
   method:"POST",
   headers:{"Content-Type":"application/json"},
   body:JSON.stringify({day:adminDay.value,subject:adminSubject.value,text})
  });
  if(!res.ok)throw new Error("HTTP "+res.status);
  adminText.value="";
  closeAdminModal();
  await fetchHomework(); // обновляем список
 }catch(e){
  console.error("Ошибка сохранения ДЗ:",e);
  alert("Не удалось сохранить ДЗ. Проверь связь с сервером.");
 }finally{
  saveHwBtn.disabled=false;
 }
};

// ЗАПУСК: сначала загружаем настройки и расписание из JSON.
async function startApp(){
 try{
  const response=await fetch("./data.json");
  if(!response.ok)throw new Error("Не удалось загрузить data.json");
  const config=await response.json();

  schedule=config.schedule||{};
  teachers=config.teachers||{};
  bells=config.bells||[];
  dayNames=config.dayNames||[];
  shortDays=config.shortDays||{};
  API_URL=config.apiUrl||"";

  const today=new Date().getDay();
  selectedDay=(today>=1&&today<=5)?today:1;

  renderTabs();
  renderList();
  setInterval(update,1000);

  if(API_URL && API_URL!=="YOUR_API_URL") fetchHomework();
  else console.warn("API не настроен: укажи адрес сервера в data.json");
 }catch(error){
  console.error("Ошибка запуска приложения:",error);
  $("mainStatus").textContent="Ошибка загрузки данных";
  $("mainMeta").textContent="Проверь, что data.json находится рядом с index.html";
 }
}
startApp();

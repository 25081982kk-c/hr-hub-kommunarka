function resumeStamp(value){
  const raw=String(value||"").trim();
  const match=/^(\d{4})-(\d\d)-(\d\d)(?:[T ]\d\d:\d\d(?::\d\d(?:\.\d+)?)?(Z|[+-]\d\d:?\d\d)?)?$/.exec(raw);

  if(!match||!Number.isFinite(Date.parse(raw))||new Date(raw.slice(0,10)).toISOString().slice(0,10)!==raw.slice(0,10))return null;
  const time=Date.parse(match[4]?raw:raw.length===10?raw+"T00:00:00+03:00":raw.replace(" ","T")+"+03:00");
  return {time,match,raw};
}
function newestResume(a,b){
  return (resumeStamp(b.updated)?.time??-Infinity)-(resumeStamp(a.updated)?.time??-Infinity)||0;
}
function resumeUpdated(value,source){
  const stamp=resumeStamp(value);
  if(!stamp)return "Дата обновления не указана";
  const {match,raw}=stamp;
  const date=match[4]?new Intl.DateTimeFormat("ru-RU",{timeZone:"Europe/Moscow",day:"2-digit",month:"2-digit",year:"numeric",hour:"2-digit",minute:"2-digit"}).format(new Date(raw))+" МСК":match[3]+"."+match[2]+"."+match[1];
  return "Обновлено на "+source+" "+date;
}
import {profileTitle} from "./profile-age.mjs";
import {createHhConversation, HH_RESPONSES_URL} from "./hh-conversation.mjs?v=shift-fulltime-1";

export const HH_VACANCIES = Object.freeze([
  {id:"140047819", title:"HR-тренер"},
  {id:"139549290", title:"Менеджер смены"},
  {id:"139549308", title:"Пиццамейкер", projectRole:"pm"}
]);
export const HH_INBOX_FROM="2026-12-08T00:00:00+03:00";
const archiveStart=Date.parse("2026-12-01T00:00:00+03:00");
const pizzaVacancyId="139549308";
const inboxStart=Date.parse(HH_INBOX_FROM);
const statusLabels={pending:"На разборе",skipped:"Пропущен",added:"В проекте"};
const resumeUrl=value=>/^https:\/\/hh\.ru\/resume\/[a-z0-9]+$/i.test(String(value||""))?value:"";
function dateLabel(s){if(!s)return "";let d=new Date(s);return Number.isNaN(+d)?"":new Intl.DateTimeFormat("ru-RU",{dateStyle:"medium",timeZone:"Europe/Moscow"}).format(d);}
function rank(s){return Date.parse(s)||0;}
export function collectHhCards(payloads,candidates,findExisting,start=inboxStart) {
  const byKey=new Map();
  for(const vacancy of HH_VACANCIES)for(const row of payloads[vacancy.id]||[]){
    if(!row||String(row.vacancyId)!==vacancy.id||!/^\d{1,25}$/.test(String(row.id||""))||!(Date.parse(row.date)>=(vacancy.id===pizzaVacancyId?archiveStart:start)))continue;
    const id=String(row.id),url=resumeUrl(row.url),name=String(row.name||"").trim();
    const notesId="Отклик HH: "+vacancy.id+"/"+id;
    const existing=candidates.find(c=>String(c.notes||"").split("\n").includes(notesId)||
      url&&String(c.notes||"").split("\n").includes("Резюме: "+url))||(name?findExisting(candidates,name):undefined);
    byKey.set(vacancy.id+"/"+id,{...row,id,url,name,source:"hh.ru",vacancy:vacancy.title,projectRole:vacancy.projectRole,key:vacancy.id+"/"+id,notesId,existing,state:existing?"added":row.skipped?"skipped":"pending"});
  }
  return [...byKey.values()].sort((a,b)=>rank(b.date)-rank(a.date)||b.id.localeCompare(a.id,"en",{numeric:true}));
}
function createLocalResumes(React, jsx) {
  const h=jsx.jsx,j=jsx.jsxs;
  return function LocalResumes({request}) {
    const [rows,setRows]=React.useState([]);
    const [role,setRole]=React.useState("");
    const [generation,refresh]=React.useReducer(n=>n+1,0);
    const [loading,setLoading]=React.useState(true),[error,setError]=React.useState("");
    React.useEffect(()=>{
      let active=true;
      setLoading(true);setError("");
      request("list").then(result=>{
        if(!Array.isArray(result?.records))throw Error("Кабинет не получил список анкет.");
        const unique=new Map();
        for(const record of result.records){
          const r=record.data;
          if(record.kind==="hhLocalResume" && r && resumeUrl(r.url))unique.set(r.url,r);
        }
        if(active)setRows([...unique.values()].sort((a,b)=>newestResume(a,b)||rank(b.firstSeen)-rank(a.firstSeen)));
      }).catch(e=>{if(active)setError(e.message||"Не удалось загрузить анкеты.");})
        .finally(()=>{if(active)setLoading(false);});
      return ()=>{active=false;};
    },[request,generation]);
    const visible=rows.filter(r=>!role||r.roles?.includes(role));
    return j("section",{children:[
      h("h1",{children:"Новые анкеты · Коммунарка"}),
      j("div",{className:"response-tools",children:[
        h("select",{"aria-label":"Вакансия для подбора",value:role,onChange:e=>setRole(e.target.value),children:[
          h("option",{value:"",children:"Все вакансии"}),...HH_VACANCIES.filter(v=>!v.projectRole).map(v=>h("option",{value:v.title,children:v.title},v.id))
        ]}),
        h("button",{type:"button",className:"btn",disabled:loading,onClick:refresh,children:"Обновить список"})
      ]}),
      error&&h("p",{role:"alert",children:error}),
      h("p",{role:"status",children:loading?"Загружаем анкеты…":error?"":visible.length?"Анкет в подборке: "+visible.length:"Подходящих анкет в подборке пока нет."}),
      h("div",{className:"response-list",children:visible.map(r=>j("article",{className:"response-card",children:[
        j("div",{children:[h("h3",{children:profileTitle(r.title,r.age)}),h("p",{children:[r.roles?.join(" / "),r.area,r.salary].filter(Boolean).join(" · ")}),
          r.reason&&h("p",{children:r.reason}),h("strong",{children:resumeUpdated(r.updated,"HH")}),r.firstSeen&&h("div",{children:h("small",{children:"В подборке с "+dateLabel(r.firstSeen)})})]}),
        h("a",{className:"btn",href:r.url,target:"_blank",rel:"noopener noreferrer",children:"Открыть резюме на HH"})
      ]},r.url))})
    ]});
  };
}
export function createHhInbox(React, jsx){
  const h=jsx.jsx,j=jsx.jsxs;
  const LocalResumes=createLocalResumes(React,jsx);
  const HhConversation=createHhConversation(React);
  return function HhInbox(props){
    const [history,setHistory]=React.useState(false);
    return h(InboxPeriod,{...props,history,setHistory},String(history));
  };
  function InboxPeriod({request,candidates,busy,prepare,openCandidate,matchCandidate,history,setHistory}){
    const [view,setView]=React.useState("responses");
    const [conversation,setConversation]=React.useState(null);
    const [payloads,setPayloads]=React.useState({}),[errors,setErrors]=React.useState([]),[loading,setLoading]=React.useState(true),[filter,setFilter]=React.useState(history?"all":"pending"),[vacancy,setVacancy]=React.useState("all"),[query,setQuery]=React.useState(""),[limit,setLimit]=React.useState(40),[action,setAction]=React.useState(""),[actionError,setActionError]=React.useState(""),[updated,setUpdated]=React.useState(null);
    const alive=React.useRef(false), readLock=React.useRef(false), writeLock=React.useRef(false);
    const accessPending=React.useRef(false);
    const [verified,setVerified]=React.useState(false);
    async function refresh(check=false){
      if(readLock.current||writeLock.current)return;
      readLock.current=true;setLoading(true);
      try{
        const results=await Promise.allSettled(HH_VACANCIES.map(async v=>{
          const r=await request("hhInbox",{vacancyId:v.id,includeHistory:history||v.id===pizzaVacancyId});
          if(!Array.isArray(r?.items))throw Error("Кабинет не получил список откликов.");
          return r.items;
        }));
        if(!alive.current)return;
        const passes={},fails=[];
        results.forEach((r,i)=>{const v=HH_VACANCIES[i];if(r.status==="fulfilled")passes[v.id]=r.value;else fails.push(v.title+". "+(r.reason?.message||"Не удалось загрузить отклики."));});
        setPayloads(prev=>({...prev,...passes}));setErrors(fails);
        if(!fails.length)setActionError(prev=>authFailure(prev)?"":prev);
        setVerified(!fails.length&&(check===true||accessPending.current));
        accessPending.current=fails.some(authFailure);
        if(Object.keys(passes).length)setUpdated(new Date());
      }finally{readLock.current=false;if(alive.current)setLoading(false);}
    }
    React.useEffect(()=>{
      alive.current=true;refresh();
      if(history)return ()=>{alive.current=false;};
      const timer=setInterval(()=>{if(!document.hidden)refresh();},120000);
      function resume(){if(!document.hidden)refresh();}
      document.addEventListener("visibilitychange",resume);
      return()=>{alive.current=false;clearInterval(timer);document.removeEventListener("visibilitychange",resume);};
    },[request]);
    async function decide(row,skipped){
      if(readLock.current||writeLock.current)return;
      writeLock.current=true;setAction(row.key);setActionError("");
      try {
        const r=await request("hhInboxDecision",{vacancyId:row.vacancyId,responseId:row.id,skipped});
        if(r?.skipped!==skipped)throw Error("Сервер не подтвердил изменение.");
        if(alive.current)setPayloads(prev=>({...prev,[row.vacancyId]:(prev[row.vacancyId]||[]).map(x=>String(x.id)===row.id?{...x,skipped}:x)}));
      } catch(e){if(alive.current)setActionError(e?.message||"Не удалось обновить отклик.");}
      finally{writeLock.current=false;if(alive.current)setAction("");}
    }
    const rows=collectHhCards(payloads,candidates,matchCandidate,history?archiveStart:inboxStart), scoped=rows.filter(r=>vacancy==="all"||r.vacancyId===vacancy);
    const results=scoped.filter(r=>(filter==="all"||r.state===filter)&&[r.name,r.vacancy,r.residence,r.resumeTitle].some(value=>String(value||"").toLowerCase().includes(query.toLowerCase().trim())));
    const btn=(label,onClick,disabled=false,primary=false)=>h("button",{type:"button",className:primary?"btn primary":"btn",disabled,onClick,children:label});
    const authFailure=msg=>/отозвал[аи]? доступ|подключите работодателя|доступ (?:отозван|ист[её]к)|invalid_grant|invalid_token|требуется повторная авторизация/i.test(msg);
    const needsAccess=errors.some(authFailure)||authFailure(actionError);
    const otherErrors=errors.filter(msg=>!authFailure(msg));
    const recovery=j("section",{"aria-label":"Доступ работодателя HH",style:{border:"1px solid #ebc28d",background:"#fff8ed",padding:16,borderRadius:14,margin:"12px 0"},children:[
      h("strong",{role:"alert",children:"Нужно восстановить доступ работодателя к HH"}),
      h("p",{children:"В таблице откройте «Кабинет HR» → «Подключить hh.ru» → «Разрешить доступ работодателя на hh.ru». Подтвердите вход как работодатель и вернитесь сюда."}),
      j("div",{className:"response-tools",children:[
        h("a",{className:"btn primary",target:"_blank",rel:"noopener noreferrer",href:"https://docs.google.com/spreadsheets/d/17LwHSxMxLd0PKvCWxrlDiue_KnzQOIg_m4Zzy3rgQvY/edit",children:"Подключить HH через таблицу ↗"}),
        btn(loading?"Проверяем доступ…":"Проверить доступ и обновить отклики",()=>refresh(true),loading||!!action)
      ]}),
      h("small",{children:"Пока доступ не подтверждён, список откликов может быть неполным."})
    ]});
    const navigation=j("nav",{"aria-label":"Раздел HH",className:"response-tools",children:[
      btn("Отклики HH",()=>setView("responses"),false,view==="responses"),
      btn("Новые анкеты · Коммунарка",()=>setView("local"),false,view==="local")
    ]});
    if(view==="local")return j("section",{className:"response-inbox",children:[navigation,h(LocalResumes,{request})]});
    return j("section",{className:"response-inbox",children:[
      navigation,h("h1",{children:"Отклики HH"}),
      h("p",{children:history?"Поиск по папкам HH с 1 декабря 2026 г. Выберите кандидата и нажмите «Добавить в проект».":"Отклики на пиццамейкера загружаются с 1 декабря по всем папкам HH. По другим вакансиям здесь показаны новые отклики с 8 декабря. «Пропустить» не отправляет отказ, а «Добавить в проект» открывает карточку для сохранения."}),
      j("div",{className:"response-tools",children:[
        btn(history?"Вернуться к новым откликам":"Найти кандидата с 1 декабря",()=>setHistory(!history),!!action),
        btn(loading?"Обновляем…":"Обновить",refresh,loading||!!action),
        h("a",{className:"btn",href:HH_RESPONSES_URL,target:"_blank",rel:"noopener noreferrer",children:"Открыть отклики на HH"}),
        updated&&h("small",{children:"Обновлено "+updated.toLocaleTimeString("ru-RU",{hour:"2-digit",minute:"2-digit"})}),
        j("select",{"aria-label":"Вакансия HH",value:vacancy,onChange:e=>{setVacancy(e.target.value);setFilter(history||e.target.value===pizzaVacancyId?"all":"pending");setQuery("");setLimit(40);},children:[h("option",{value:"all",children:"Все вакансии"}),...HH_VACANCIES.map(v=>h("option",{value:v.id,children:v.title},v.id))]}),
        j("select",{"aria-label":"Статус отклика HH",value:filter,onChange:e=>{setFilter(e.target.value);setLimit(40);},children:[...Object.keys(statusLabels).map(s=>h("option",{value:s,children:statusLabels[s]+" · "+scoped.filter(r=>r.state===s).length},s)),h("option",{value:"all",children:"Все · "+scoped.length},"all")]}),
        h("input",{"aria-label":"Поиск в откликах HH",value:query,placeholder:"Поиск по имени или району",onChange:e=>{setQuery(e.target.value);setLimit(40);}})
      ]}),
      needsAccess?recovery:verified&&h("p",{role:"status",children:"Доступ HH подтверждён. Отклики обновлены."}),
      otherErrors.length>0&&h("p",{role:"alert",children:otherErrors.join(" ")}),
      actionError&&!authFailure(actionError)&&h("p",{role:"alert",children:actionError}),
      !results.length?needsAccess?null:h("p",{role:"status",children:loading?"Запрашиваем отклики у HH…":errors.length?"Часть откликов недоступна. Проверьте сообщение выше.":"В этой группе нет откликов."}):h("div",{className:"response-list",children:results.slice(0,limit).map(r=>j("article",{className:"response-card",children:[
        j("div",{children:[h("h3",{children:profileTitle(r.name||"Имя не указано",r.age)}),h("p",{children:[r.vacancy,r.resumeTitle,r.residence,dateLabel(r.date)].filter(Boolean).join(" · ")}),r.url&&h("a",{href:r.url,target:"_blank",rel:"noopener noreferrer",children:"Резюме на HH"})]}),
        j("div",{className:"response-actions",children:[
          h("button",{type:"button",className:"btn","aria-expanded":conversation===r.key,onClick:()=>setConversation(conversation===r.key?null:r.key),children:conversation===r.key?"Свернуть переписку":"Продолжить переписку"}),
          r.existing?btn("Открыть карточку",()=>openCandidate(r.existing)):r.skipped?btn("Вернуть на разбор",()=>decide(r,false),loading||!!action):j(jsx.Fragment,{children:[btn("Добавить в проект",()=>prepare(r),busy||!r.name,true),btn("Пропустить",()=>decide(r,true),loading||!!action)]})
        ]}),
        conversation===r.key&&h(HhConversation,{row:r,onClose:()=>setConversation(null)})
      ]},r.key))}),
      results.length>limit&&btn("Показать ещё",()=>setLimit(limit+40))
    ]});
  };
}

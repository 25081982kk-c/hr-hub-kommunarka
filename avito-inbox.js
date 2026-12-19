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
import {makeConversation,overdue} from "./avito-conversation.js?v=visit1";
const formatTime = new Intl.DateTimeFormat("ru-RU", {
  timeZone: "Europe/Moscow", dateStyle: "short", timeStyle: "short"
});

function needsAttention(row, now) {
  const incoming = row.type === "system" ? row.confirmed : row.direction === "in";
  return incoming && !row.skipped && !row.candidateId && Number(row.at) > 0 && now - Number(row.at) * 1000 > 600000;
}

function statusOf(row) {
  if (row.type === "system") return row.confirmed ? "Новый отклик" : "Событие Авито";
  if (row.type === "appCall") return "Звонок";
  if (row.direction === "in") return "Последним написал кандидат";
  if (row.direction === "out") return "Последними написали мы";
  return "Нет сообщения";
}

// Compare Moscow calendar dates, including the entire first day of the period.
export function sixMonthCutoff(now = Date.now()) {
  const moscowOffset = 3 * 60 * 60 * 1000;
  const today = new Date(now + moscowOffset);
  const year = today.getUTCFullYear();
  const month = today.getUTCMonth() - 6;
  const lastDay = new Date(Date.UTC(year, month + 1, 0)).getUTCDate();
  return (Date.UTC(year, month, Math.min(today.getUTCDate(), lastDay)) - moscowOffset) / 1000;
}

export function inferAvitoRole(title) {
  if (/менеджер|управляющ|администратор/i.test(title)) return "manager";
  if (/курьер/i.test(title)) return "courier";
  if (/кассир/i.test(title)) return "cashier";
  if (/повар|пицца[мй]ейкер|пиццамейкер|кухн/i.test(title)) return "pm";
  return "";
}

export function makeAvitoInbox(React) {
  const h = React.createElement;
  const Conversation = makeConversation(React);
  function recommendation(item, selectedRole) {
    const title = (item.title || "").toLowerCase();
    const profiles = [
      ["Пиццамейкер", /повар|пицц[ае]?м[еэ]йкер|пиццайол|пиццейол|су[- ]шеф/, "работу пиццамейкером", "В резюме указана работа на кухне.", "Расскажу об условиях и обучении на кухне."],
      ["Кассир", /кассир|работник кассы|оператор кассы/, "работу кассиром", "В резюме указана работа на кассе.", "Расскажу о работе с гостями, оплате и графике смен."]
    ];
    const match = profiles.find(([role,pattern]) => (!selectedRole || role === selectedRole) && pattern.test(title));
    if (!match) return null;
    const [role, , job, reason, detail] = match;
    return {role, reason, text:"Здравствуйте! Увидела ваше резюме «"+item.title+"» на Авито. Предлагаю "+job+" в «Додо Пицце» в Коммунарке. "+detail+" Если вам интересно, оставьте, пожалуйста, номер телефона и напишите, когда вам удобно созвониться. Можно продолжить и здесь, в чате."};
  }
  function ResumeSelection({request}) {
    const [snapshot,setSnapshot] = React.useState(null);
    const [role,setRole] = React.useState("");
    const [error,setError] = React.useState("");
    const [loading,setLoading] = React.useState(true);
    const [revision,reload] = React.useReducer(n=>n+1,0);
    React.useEffect(()=>{
      let active=true;
      setLoading(true); setError("");
      request("list").then(result=>{
        if(!Array.isArray(result?.records)) throw Error("Не удалось прочитать подборку.");
        const record=result.records.find(row=>row.kind==="avitoResumeSelection" && row.id==="avito-local-resume-snapshot");
        if(active) setSnapshot(record?.data || null);
      }).catch(err=>{if(active)setError(err.message);})
        .finally(()=>{if(active)setLoading(false);});
      return ()=>{active=false;};
    },[request,revision]);
    const rows=(snapshot?.items || []).map(item=>({item,offer:recommendation(item,role)})).filter(row=>row.offer).sort((a,b)=>newestResume(a.item,b.item));
    return h("section",{className:"response-inbox"},
      h("h1",null,"Новые анкеты · Коммунарка"),
      h("p",null,"Резюме Авито, обновлённые за последние 7 дней."),
      h("div",{className:"response-tools"},
        h("select",{"aria-label":"Профиль резюме Авито",value:role,onChange:e=>setRole(e.target.value)},
          ["","Пиццамейкер","Кассир"].map(value=>h("option",{key:value,value},value||"Все профили"))),
        h("button",{className:"btn",onClick:reload,disabled:loading},"Обновить список")),
      error && h("p",{role:"alert"},error),
      h("p",{role:"status"},loading?"Загружаем анкеты…":snapshot?"Анкет в подборке: "+rows.length:!error?"Первая подборка ещё не загружена.":""),
      snapshot && h("p",null,"Выгрузка Авито: "+formatTime.format(new Date(snapshot.updated))+" МСК"),
      h("div",{className:"response-list"},rows.map(({item,offer})=>h("article",{key:item.id,className:"response-card"},
        h("div",null,h("h3",null,profileTitle(item.title,item.age)),h("strong",null,resumeUpdated(item.updated,"Авито")),h("p",null,[offer.role,item.area,item.salary?item.salary.toLocaleString("ru-RU")+" ₽":""].filter(Boolean).join(" · "))),
        offer ? h("div",null,h("strong",null,"Стоит написать"),h("p",null,offer.reason),h("details",null,h("summary",null,"Текст для первого контакта"),h("textarea",{"aria-label":"Текст приглашения",key:offer.role,defaultValue:offer.text,rows:5,onFocus:e=>e.target.select()}))) : h("p",null,"По названию совпадение не подтверждено."),
        h("a",{className:"btn",href:"https://www.avito.ru/"+encodeURIComponent(item.id),rel:"noopener noreferrer",target:"_blank"},"Открыть резюме на Авито")))));
  }
  const InboxState=React.createContext(null);
  function Shell({request,demo,children,className,candidates}) {
    const [rows,setRows]=React.useState([]);
    const [loading,setLoading]=React.useState(false);
    const [error,setError]=React.useState("");
    const [now,setNow]=React.useState(Date.now);
    const handled=React.useRef(new Map());
    const [revision, refresh] = React.useReducer(n => n + 1, 0);
    React.useEffect(() => {
      if (demo) return;
      let active = true;
      let timer;
      let initial=true;
      async function load() {
        setLoading(true); setError("");
        const all = new Map();
        const since = sixMonthCutoff();
        try {
          let offset = 0;
          while (active && offset !== null) {
            const page = await request("avitoInbox", {offset});
            if (!active) return;
            let added = 0;
            for (const row of page.items) {
              if (!(Number(row.at) >= since)) continue;
              if (!all.has(row.key)) added++;
              const action=handled.current.get(row.key);
              if (action && Number(row.at)<=action.at) all.set(row.key,{...row,...action});
              else all.set(row.key,row);
            }
            if (initial && (added || offset === 0)) setRows([...all.values()]);
            if (page.next !== null && page.next <= offset) throw new Error("Авито повторил страницу.");
            offset = page.next;
          }
          if(active){setRows([...all.values()]);initial=false;}
        } catch (err) {
          if (!active) return;
          if (all.size) {
            setRows(old => {
              const merged = new Map(old.map(row => [row.key,row]));
              for (const [key,row] of all) {
                const current = merged.get(key);
                if (!current || Number(row.at)>Number(current.at)) merged.set(key,row);
              }
              return [...merged.values()];
            });
          }
          setError("Список обновлён частично. Загружено переписок: "+all.size+". "+err.message);
        }
        finally { if (active) {setLoading(false);timer=setTimeout(load,60000);} }
      }
      load();
      const clock=setInterval(()=>setNow(Date.now()),10000);
      return () => {active = false;clearTimeout(timer);clearInterval(clock);};
    }, [revision, demo, request]);
    const linkedRows=React.useMemo(()=>{
      const byResponse=new Map();
      for (const candidate of candidates || []) {
        const key=candidate.notes?.match(/^Отклик Авито: (\S+)$/m)?.[1];
        if (key) byResponse.set(key,candidate.id);
      }
      return rows.map(row=>byResponse.has(row.key)?{...row,candidateId:byResponse.get(row.key)}:row);
    },[rows,candidates]);
    const count=linkedRows.filter(row=>needsAttention(row,now)).length;
    return h(InboxState.Provider,{value:{rows:linkedRows,setRows,loading,error,setError,handled,refresh,count}},h("div",{className},children));
  }
  function Badge() {
    const inbox=React.useContext(InboxState);
    return inbox?.count ? h("b",{"aria-label":"Откликов в ожидании: "+inbox.count},inbox.count) : null;
  }
  function Activity({month,role,demo}) {
    const inbox = React.useContext(InboxState);
    if(demo) return h("small",null,"Авито · учебный режим");
    if(!inbox || inbox.error) return h("small",{role:"status"},"Статистика Авито временно недоступна");
    if(inbox.loading && !inbox.rows.length) return h("small",null,"Загрузка статистики Авито…");
    const rows = inbox.rows.filter(row => {
      const time = Number(row.at)*1000;
      return Number.isFinite(time) && time>0 && new Date(time+10800000).toISOString().startsWith(month) &&
        (role==="all" || inferAvitoRole(row.title)===role);
    });
    return h("small",{title:"Диалоги по дате последнего события, московское время. Обновление каждую минуту."},
      "Активные диалоги Авито · "+rows.length+" за месяц");
  }
  AvitoInbox.Activity=Activity;
  AvitoInbox.useInbox=()=>React.useContext(InboxState);
  AvitoInbox.Shell=Shell;
  AvitoInbox.Badge=Badge;
  return AvitoInbox;
  function AvitoInbox(props) {
    if (!React.useContext(InboxState)) return h(Shell,props,h(AvitoViews,props));
    return h(AvitoViews,props);
  }
  function AvitoViews(props) {
    const [view,setView]=React.useState("responses");
    if(props.demo) return h(Responses,props);
    return h(React.Fragment,null,
      h("nav",{className:"response-tools","aria-label":"Раздел Авито"},
        h("button",{className:"btn","aria-pressed":view==="responses",onClick:()=>setView("responses")},"Отклики Авито"),
        h("button",{className:"btn","aria-pressed":view==="resumes",onClick:()=>setView("resumes")},"Новые анкеты · Коммунарка")),
      view==="responses"?h(Responses,props):h(ResumeSelection,{request:props.request}));
  };
  function Responses({request, candidates, open, prepare, saveVisit, demo, findExisting, roles}) {
    const {rows,setRows,loading,error,setError,handled,refresh}=React.useContext(InboxState);
    const [opened, setOpened] = React.useState(null);
    const [showAdvice, setShowAdvice] = React.useState(false);
    function openChat(key, advice = false) {
      setShowAdvice(advice);
      setOpened(key);
    }
    const [onlyOverdue,setOnlyOverdue]=React.useState(false);
    const [filter, setFilter] = React.useState("");
    const [limit, setLimit] = React.useState(25);
    const [busy, setBusy] = React.useState("");
    const [selectedRoles, setSelectedRoles] = React.useState({});
    const available = rows.filter(row => !row.skipped && (!onlyOverdue || overdue(row)) && (row.name+" "+row.title).toLowerCase().includes(filter.trim().toLowerCase())).sort((a,b)=>Number(b.at)-Number(a.at));
    async function skipResponse(row) {
      if (busy) return;
      setBusy(row.key); setError("");
      try {
        await request("avitoSkip", {key:row.key});
        handled.current.set(row.key,{skipped:true,at:Number(row.at)});
        setRows(list=>list.map(item=>item.key===row.key?{...item,skipped:true}:item));
      } catch (err) {setError(err.message);}
      finally {setBusy("");}
    }
    return h("section",null,
      h("div",{className:"page-heading"},h("div",null,h("h1",null,"Отклики"),h("p",null,"Авито · переписки за последние 6 месяцев"))),
      demo ? h("p",null,"Отклики доступны при рабочем входе.") : h(React.Fragment,null,
        h("div",{className:"toolbar"},h("input",{type:"search",value:filter,placeholder:"Имя или вакансия","aria-label":"Поиск по откликам",onChange:e=>{setFilter(e.target.value);setLimit(25);}}),
          h("button",{type:"button",className:"btn","aria-pressed":onlyOverdue,onClick:()=>{setOnlyOverdue(!onlyOverdue);setLimit(25);}},"Без ответа больше 3 дней"),
          h("button",{className:"btn",disabled:loading || !!busy,onClick:refresh},"Обновить")),
        h("p",{role:"status"},loading ? "Загружаем переписки… Найдено: "+available.length : "Переписок в списке: "+available.length),
        error && h("p",{className:"error-banner",role:"alert"},error),
        available.slice(0,limit).map(row=>{
          const existing=candidates.find(c=>c.id===row.candidateId)||findExisting(candidates,row.name);
          const role=selectedRoles[row.key]||inferAvitoRole(row.title);
          return h("article",{className:"avito-inbox-row",key:row.key},
            h("button",{type:"button",className:"avito-response-summary","aria-label":"Открыть переписку с "+profileTitle(row.name,row.age),"aria-expanded":opened===row.key,onClick:()=>openChat(row.key)},
              h("strong",{className:"avito-response-name"},profileTitle(row.name,row.age)), h("strong",null,row.title),
              h("span",null,statusOf(row),row.at ? " · "+formatTime.format(new Date(row.at*1000))+" МСК" : ""),
              h("span",{className:"avito-preview"},row.text || ({image:"Изображение",voice:"Голосовое сообщение",appCall:"Звонок",file:"Файл"}[row.type] || "Сообщение без текста"))),
            h("div",{className:"toolbar"},
              !existing && h("select",{"aria-label":"Должность для "+row.name,value:role,onChange:e=>setSelectedRoles(prev=>({...prev,[row.key]:e.target.value}))},h("option",{value:""},"Выберите должность"),Object.entries(roles).map(([id,label])=>h("option",{key:id,value:id},label))),
              h("button",{className:"btn primary",disabled:!!busy || (!existing&&!role),onClick:()=>existing?open(existing):prepare(row,role)},existing?"Открыть карточку":"Добавить в проект"),
              h("button",{className:"btn",type:"button","aria-expanded":opened===row.key,onClick:()=>openChat(opened===row.key?null:row.key)},opened===row.key?"Свернуть переписку":"Продолжить переписку"),
              opened!==row.key && h("button",{type:"button",className:"btn",onClick:()=>openChat(row.key,true)},"Анализировать переписку"),
              !existing && h("button",{className:"btn",disabled:!!busy || loading,onClick:()=>skipResponse(row)},"Пропустить")),
            opened===row.key && h(Conversation,{key:row.key,row,request,showAdvice,saveVisit,onSent:text=>{const reply={text,direction:"out",type:"text",at:Math.floor(Date.now()/1000)};handled.current.set(row.key,reply);setRows(items=>items.map(item=>item.key===row.key?{...item,...reply}:item));}}));
        }),
        available.length>limit && h("button",{className:"btn",onClick:()=>setLimit(n=>n+25)},"Показать ещё")
      ));
  };
}

import {makeConversation} from "./avito-conversation.js?v=2";
const formatTime = new Intl.DateTimeFormat("ru-RU", {
  timeZone: "Europe/Moscow", dateStyle: "short", timeStyle: "short"
});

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
  return function AvitoInbox({request, candidates, open, add, demo, findExisting, roles}) {
    const [rows, setRows] = React.useState([]);
    const [loading, setLoading] = React.useState(false);
    const [error, setError] = React.useState("");
    const [opened, setOpened] = React.useState(null);
    const [filter, setFilter] = React.useState("");
    const [limit, setLimit] = React.useState(25);
    const [busy, setBusy] = React.useState("");
    const [selectedRoles, setSelectedRoles] = React.useState({});
    const [revision, refresh] = React.useReducer(n => n + 1, 0);
    React.useEffect(() => {
      if (demo) return;
      let active = true;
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
              all.set(row.key, row);
            }
            if (added || offset === 0) setRows([...all.values()]);
            if (page.next !== null && page.next <= offset) throw new Error("Авито повторил страницу.");
            offset = page.next;
          }
        } catch (err) { if (active) setError(err.message); }
        finally { if (active) setLoading(false); }
      }
      load();
      return () => {active = false;};
    }, [revision, demo, request]);
    const available = rows.filter(row => !row.skipped && (row.name+" "+row.title).toLowerCase().includes(filter.trim().toLowerCase()));
    async function act(row, skip, role) {
      if (busy) return;
      setBusy(row.key); setError("");
      try {
        if (skip) {
          await request("avitoSkip", {key:row.key});
          setRows(list => list.map(item => item.key === row.key ? {...item, skipped:true} : item));
        } else {
          const candidate = await add(row,role);
          if (candidate) open(candidate);
        }
      } catch (err) {setError(err.message);}
      finally {setBusy("");}
    }
    return h("section",null,
      h("div",{className:"page-heading"},h("div",null,h("h1",null,"Отклики"),h("p",null,"Авито · переписки за последние 6 месяцев"))),
      demo ? h("p",null,"Отклики доступны при рабочем входе.") : h(React.Fragment,null,
        h("div",{className:"toolbar"},h("input",{type:"search",value:filter,placeholder:"Имя или вакансия","aria-label":"Поиск по откликам",onChange:e=>{setFilter(e.target.value);setLimit(25);}}),
          h("button",{className:"btn",disabled:loading || !!busy,onClick:refresh},"Обновить")),
        h("p",{role:"status"},loading ? "Загружаем переписки… Найдено: "+available.length : "Переписок в списке: "+available.length),
        error && h("p",{className:"error-banner",role:"alert"},error),
        available.slice(0,limit).map(row=>{
          const existing=candidates.find(c=>c.id===row.candidateId)||findExisting(candidates,row.name);
          const role=selectedRoles[row.key]||inferAvitoRole(row.title);
          return h("article",{className:"avito-inbox-row",key:row.key},
            h("button",{type:"button",className:"avito-response-summary","aria-label":"Открыть переписку с "+row.name,"aria-expanded":opened===row.key,onClick:()=>setOpened(row.key)},
              h("strong",{className:"avito-response-name"},row.name), h("strong",null,row.title),
              h("span",null,statusOf(row),row.at ? " · "+formatTime.format(new Date(row.at*1000))+" МСК" : ""),
              h("span",{className:"avito-preview"},row.text || ({image:"Изображение",voice:"Голосовое сообщение",appCall:"Звонок",file:"Файл"}[row.type] || "Сообщение без текста"))),
            h("div",{className:"toolbar"},
              !existing && h("select",{"aria-label":"Должность для "+row.name,value:role,onChange:e=>setSelectedRoles(prev=>({...prev,[row.key]:e.target.value}))},h("option",{value:""},"Выберите должность"),Object.entries(roles).map(([id,label])=>h("option",{key:id,value:id},label))),
              h("button",{className:"btn primary",disabled:!!busy || (!existing&&!role),onClick:()=>existing?open(existing):act(row,false,role)},existing?"Открыть карточку":"Добавить в проект"),
              h("button",{className:"btn",type:"button","aria-expanded":opened===row.key,onClick:()=>setOpened(opened===row.key?null:row.key)},opened===row.key?"Свернуть переписку":"Продолжить переписку"),
              !existing && h("button",{className:"btn",disabled:!!busy || loading,onClick:()=>act(row,true,role)},"Пропустить")),
            opened===row.key && h(Conversation,{key:row.key,row,request,onSent:text=>setRows(items=>items.map(item=>item.key===row.key?{...item,text,direction:"out",type:"text",at:Date.now()/1000}:item))}));
        }),
        available.length>limit && h("button",{className:"btn",onClick:()=>setLimit(n=>n+25)},"Показать ещё")
      ));
  };
}

import {makeConversation} from "./avito-conversation.js?v=visit1";

const avitoLink=/^https:\/\/(?:www\.)?avito\.ru\/profile\/messenger\/channel\/([\w-]+)\/?$/;
const hhLink=/^https:\/\/hh\.ru\/chat\/\d+\/?$/;
const avitoKey=notes=>String(notes||"").match(/^Отклик Авито: (\S+)$/m)?.[1];
const links=notes=>String(notes||"").split("\n").filter(s=>s.startsWith("Чат: ")).map(s=>s.slice(5).trim());

export function createCandidateSourceChat(React) {
  const h=React.createElement, AvitoChat=makeConversation(React);
  return function CandidateSourceChat({candidate,candidates,useInbox,request,onChange,saveVisit}) {
    const inbox=useInbox();
    const [open,setOpen]=React.useState(false);
    const [choosing,choose]=React.useState(false);
    const [query,search]=React.useState("");
    const [selected,select]=React.useState("");
    const [notice,notify]=React.useState("");
    const [hhInput,setHhInput]=React.useState("");
    const urls=links(candidate.notes), storedKey=avitoKey(candidate.notes);
    const hh=urls.find(url=>hhLink.test(url)), avito=urls.find(url=>avitoLink.test(url));
    const rows=inbox?.rows||[];
    const current=storedKey ? rows.find(row=>row.key===storedKey) : avito && rows.find(row=>row.chatId===avito.match(avitoLink)[1]);
    const urlId=query.trim().match(avitoLink)?.[1];
    const matches=rows.filter(row=>row.chatId && row.key && (urlId ? row.chatId===urlId : [row.name,row.title,row.text].join(" ").toLocaleLowerCase("ru").includes(query.trim().toLocaleLowerCase("ru"))));
    const selectedRow=matches.find(row=>row.key===selected);
    const link=(label,url)=>h("a",{className:"btn",href:url,target:"_blank",rel:"noopener noreferrer"},label);
    function attach(row) {
      if(!row)return;
      const owner=candidates.find(c=>c.id!==candidate.id&&(c.id===row.candidateId||avitoKey(c.notes)===row.key||links(c.notes).some(url=>url.match(avitoLink)?.[1]===row.chatId)));
      if(owner){notify("Этот чат уже привязан к другой карточке: "+owner.name);return;}
      const url="https://www.avito.ru/profile/messenger/channel/"+encodeURIComponent(row.chatId);
      onChange(prev=>({...prev,notes:[...String(prev.notes||"").split("\n").filter(line=>!line.startsWith("Отклик Авито: ")&&!(line.startsWith("Чат: ")&&avitoLink.test(line.slice(5).trim()))),"Отклик Авито: "+row.key,"Чат: "+url].filter(Boolean).join("\n")}));
      choose(false);setOpen(true);notify("Чат выбран. Нажмите «Сохранить» в карточке.");
    }
    function attachHh(){
      const url=hhInput.trim();
      if(!hhLink.test(url)){notify("Проверьте ссылку на чат HH.");return;}
      onChange(prev=>({...prev,notes:[...String(prev.notes||"").split("\n").filter(line=>!(line.startsWith("Чат: ")&&hhLink.test(line.slice(5).trim()))),"Чат: "+url].filter(Boolean).join("\n")}));
      setHhInput("");notify("Нажмите «Сохранить» в карточке.");
    }
    const resume=candidate.source==="hh.ru"&&String(candidate.notes||"").match(/^Резюме: (https:\/\/hh\.ru\/resume\/[a-z0-9]+)$/im)?.[1];
    return h("section",{className:"response-actions","aria-label":"Переписка с кандидатом"},
      resume&&link("Анкета на HH",resume),hh&&link("Продолжить переписку на HH",hh),
      avito&&link("Открыть в Авито",avito),
      current&&h("button",{type:"button",className:"btn",onClick:()=>setOpen(!open)},open?"Свернуть чат":"Переписка Авито · "+current.name),
      h("button",{type:"button",className:"btn","aria-expanded":choosing,onClick:()=>{choose(!choosing);notify("");select("");search("");}},storedKey||avito?"Изменить привязку Авито":"Привязать чат Авито"),
      choosing&&h("div",null,
        h("input",{type:"search","aria-label":"Поиск чата Авито",placeholder:"Ник, вакансия, текст или ссылка на чат",value:query,onChange:e=>{search(e.target.value);select("");}}),
        h("select",{"aria-label":"Выберите переписку Авито",value:selected,onChange:e=>select(e.target.value)},h("option",{value:""},"Выберите переписку"),matches.map(row=>h("option",{key:row.key,value:row.key},[row.name,row.title,row.text?.slice(0,70)].filter(Boolean).join(" · ")))),
        !matches.length&&h("p",{role:"status"},inbox?.loading?"Загружаем переписки…":inbox?.error||"Подходящих чатов нет."),
        selectedRow&&h("p",null,[selectedRow.name,selectedRow.title,selectedRow.text].filter(Boolean).join(" · ")),
        h("button",{type:"button",className:"btn",disabled:!selectedRow,onClick:()=>attach(selectedRow)},"Привязать выбранный чат")),
      notice&&h("p",{role:"status"},notice),
      open&&current&&h(AvitoChat,{key:current.key,row:current,request,saveVisit,showAdvice:false,onSent:()=>inbox.refresh()}),
      candidate.source==="hh.ru"&&h("details",null,h("summary",null,hh?"Изменить ссылку на чат HH":"Привязать чат HH"),h("input",{type:"url","aria-label":"Ссылка на чат HH",value:hhInput,onChange:e=>setHhInput(e.target.value)}),h("button",{type:"button",className:"btn",onClick:attachHh},"Привязать")));
  };
}

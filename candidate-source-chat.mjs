import {makeConversation} from "./avito-conversation.js?v=visit1";

export function createCandidateSourceChat(React) {
  const h=React.createElement, AvitoChat=makeConversation(React);
  return function CandidateSourceChat({candidate,request,onChange,saveVisit}) {
    const [open,setOpen]=React.useState(false);
    const [input,setInput]=React.useState("");
    const [error,setError]=React.useState("");
    const notes=String(candidate.notes||"");
    const hh=candidate.source==="hh.ru", avito=candidate.source==="Авито";
    if(!hh&&!avito)return null;
    const pattern=hh?/^https:\/\/hh\.ru\/chat\/\d+\/?$/:/^https:\/\/(?:www\.)?avito\.ru\/profile\/messenger\/channel\/[\w-]+\/?$/;
    const chat=notes.split("\n").filter(x=>x.startsWith("Чат: ")).map(x=>x.slice(5).trim()).find(x=>pattern.test(x));
    const resume=hh&&notes.match(/^Резюме: (https:\/\/hh\.ru\/resume\/[a-z0-9]+)$/im)?.[1];
    const key=avito&&notes.match(/^Отклик Авито: ([^\s]+)$/m)?.[1];
    function attach(){
      const url=input.trim();
      if(!pattern.test(url)){setError("Проверьте ссылку на личный чат кандидата на площадке.");return;}
      onChange(prev=>({...prev,notes:[...String(prev.notes||"").split("\n").filter(x=>!x.startsWith("Чат: ")), "Чат: "+url].filter(Boolean).join("\n")}));
      setError("");setInput("");
    }
    const link=(label,url)=>h("a",{className:"btn",href:url,target:"_blank",rel:"noopener noreferrer"},label);
    return h("section",{className:"response-actions","aria-label":"Переписка с кандидатом"},
      resume&&link("Анкета на HH",resume),
      chat&&link(hh?"Продолжить переписку на HH":"Продолжить переписку на Авито",chat),
      key&&h("button",{type:"button",className:"btn",onClick:()=>setOpen(!open)},open?"Свернуть чат":"Переписка Авито"),
      open&&key&&h(AvitoChat,{row:{key,name:candidate.name},request,saveVisit,showAdvice:false,onSent:()=>{}}),
      h("details",null,h("summary",null,chat?"Изменить ссылку на чат":"Привязать чат"),
        h("input",{type:"url","aria-label":"Ссылка на чат",value:input,onChange:e=>setInput(e.target.value)}),
        h("button",{type:"button",className:"btn",onClick:attach},"Привязать"),
        error&&h("p",{role:"alert"},error)));
  };
}

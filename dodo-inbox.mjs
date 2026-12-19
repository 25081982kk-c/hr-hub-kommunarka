import {profileTitle} from "./profile-age.mjs";
import {makePasteForm} from "./dodo-paste.mjs";
export const DODO_INBOX = "https://officemanager.dodois.io/OfficeManager/Applicants/Inbox";

export function createDodoInbox(jsx, React) {
  const PasteForm = makePasteForm(React);
  return function DodoInbox({records, candidates, matchCandidate, openCandidate, prepare, busy, roles}) {
    const rows = records.filter(record => record.kind === "dodo_response").map(record => record.data)
      .sort((a,b) => (b.date || "").localeCompare(a.date || ""));
    return jsx.jsxs("section", {className:"response-inbox",children:[
      jsx.jsx("h1",{children:"Анкеты Додо ИС"}),
      jsx.jsx("a",{href:DODO_INBOX,target:"_blank",rel:"noopener noreferrer",className:"btn secondary",children:"Открыть входящие анкеты в Додо ИС"}),
      jsx.jsx(PasteForm,{candidates,roles,openCandidate,prepare,busy}),
      rows.length ? jsx.jsx("div",{className:"response-list",children:rows.map(row=>{
        const existing=matchCandidate(candidates,row.name);
        return jsx.jsxs("article",{className:"response-card",children:[
          jsx.jsxs("div",{children:[jsx.jsx("h3",{children:profileTitle(row.name,row.age)}),jsx.jsx("p",{children:[row.vacancy,row.date,row.contact].filter(Boolean).join(" · ")})]}),
          jsx.jsx("button",{type:"button",disabled:busy,className:"btn secondary",
            onClick:()=>existing?openCandidate(existing):prepare({...row,source:"Анкеты Додо"}),
            children:existing?"Открыть карточку":"Добавить в проект"})
        ]},row.id);
      })}):jsx.jsx("p",{children:"Перенесённых анкет пока нет."})
    ]});
  };
}

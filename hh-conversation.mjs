import {phoneNumber} from "./avito-conversation.js";

export const HH_RESPONSES_URL="https://hh.ru/employer/vacancyresponses";
const hhResume=/^https:\/\/hh\.ru\/resume\/[a-z0-9]+$/i;
const hhChat=/^https:\/\/hh\.ru\/chat\/\d{1,25}\/?$/;
const maxProfile=/^https:\/\/max\.ru\/u\/[\w-]+\/?$/;
const hello="Здравствуйте! ";
export const HH_MESSAGE_TEMPLATES=Object.freeze({
  invite: {label:"Приглашение",text:hello+"Спасибо за интерес к работе в Додо Пицце! Приглашаем на собеседование в пиццерию в Коммунарке. Подскажите, пожалуйста, в какой день и время вам удобно подойти? Будем рады познакомиться!"},
  clarify: {label:"Уточнить дорогу и график",text:hello+"Спасибо за отклик на нашу вакансию. Подскажите, пожалуйста, сколько времени у вас займёт дорога до Коммунарки и готовы ли вы работать по субботам или воскресеньям?"},
  decline: {label:"Вежливый отказ",text:hello+"Спасибо за интерес к работе в нашей команде и за уделённое время. Сейчас мы не готовы продолжить отбор по вашей кандидатуре. Желаем вам удачи в поиске работы!"}
});

export function hhConversationTarget(row){
  if(hhChat.test(row?.chatUrl||""))return {url:row.chatUrl,label:"Продолжить на HH",hint:"Откроется чат кандидата."};
  if(hhResume.test(row?.url||""))return {url:row.url,label:"Продолжить на HH",hint:"В резюме на HH нажмите «Написать в чат»."};
  return {url:HH_RESPONSES_URL,label:"Открыть отклики на HH",hint:"Найдите отклик по имени и нажмите «Чат»."};
}

export function hhMessengerLinks({number="",telegram="",max="",draft=""}={}){
  const phone=phoneNumber(number);
  const handle=String(telegram).trim().replace(/^(?:https:\/\/t\.me\/|@)/i,"").replace(/\/$/,"");
  const tg=/^[a-zA-Z][a-zA-Z0-9_]{4,31}$/.test(handle)?handle:phone;
  const profile=String(max).trim();
  const text=encodeURIComponent(String(draft).trim());
  return [
    phone&&["SMS","sms:"+phone+(text?"?body="+text:"")],
    phone&&["WhatsApp","https://wa.me/"+phone.slice(1)+(text?"?text="+text:"")],
    tg&&["Telegram","https://t.me/"+tg+(text?"?text="+text:"")],
    maxProfile.test(profile)&&["MAX",profile]
  ].filter(Boolean);
}

export function createHhConversation(React){
  const h=React.createElement;
  const link=(label,href,title)=>h("a",{className:"btn",href,target:"_blank",rel:"noopener noreferrer",key:label,title},label);
  return function HhConversation({row,onClose}){
    const [draft,setDraft]=React.useState("");
    const [number,setNumber]=React.useState("");
    const [telegram,setTelegram]=React.useState("");
    const [max,setMax]=React.useState("");
    const [status,setStatus]=React.useState("");
    const target=hhConversationTarget(row);
    const channelLinks=hhMessengerLinks({number,telegram,max,draft});
    const field=(label,value,update,placeholder,type="text")=>h("label",{className:"field"},h("span",null,label),h("input",{type,value,placeholder,maxLength:160,autoComplete:"off",onChange:e=>update(e.target.value)}));
    const button=(label,onClick,disabled=false)=>h("button",{className:"btn",type:"button",onClick,disabled},label);
    return h("section",{className:"avito-conversation hh-conversation","aria-label":"Переписка с "+(row.name||"кандидатом")},
      h("div",{className:"response-actions"},link(target.label,target.url,target.hint),button("Закрыть переписку",onClose)),
      h("p",null,target.hint),
      h("label",{className:"field"},h("span",null,"Шаблон сообщения"),h("select",{value:"",onChange:e=>{
        const template=HH_MESSAGE_TEMPLATES[e.target.value];
        if(template){setDraft(template.text);setStatus("");}
      }},h("option",{value:""},"Вставить шаблон"),...Object.entries(HH_MESSAGE_TEMPLATES).map(([id,t])=>h("option",{value:id,key:id},t.label)))),
      h("label",{className:"field"},h("span",null,"Черновик сообщения"),h("textarea",{value:draft,rows:4,maxLength:2000,onChange:e=>setDraft(e.target.value)})),
      button("Скопировать текст",async()=>{
        try{await navigator.clipboard.writeText(draft.trim());setStatus("Текст скопирован. Вставьте его в выбранный чат.");}
        catch{setStatus("Не удалось скопировать автоматически. Выделите и скопируйте текст вручную.");}
      },!draft.trim()),
      status&&h("p",{role:"status"},status),
      h("details",null,h("summary",null,"Написать в мессенджере или SMS"),
        h("p",null,"Если кандидат указал телефон или профиль в HH, вставьте контакт сюда. Кабинет его не сохраняет. Сообщение отправляется только вами в открытом чате."),
        field("Телефон кандидата",number,setNumber,"+7…","tel"),
        field("Имя пользователя или ссылка Telegram",telegram,setTelegram,"@username"),
        field("Ссылка на профиль MAX",max,setMax,"https://max.ru/u/…"),
        channelLinks.length>0&&h("div",{className:"response-actions"},...channelLinks.map(([label,href])=>link(label,href))),
        max.trim()&&!maxProfile.test(max.trim())&&h("p",null,"Для MAX нужна ссылка на профиль в формате https://max.ru/u/…")
      )
    );
  };
}

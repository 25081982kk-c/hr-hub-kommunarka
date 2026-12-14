import {phoneNumber, conversationReply, incompleteReply, avitoQuestions} from "./avito-conversation.js?v=shift-fulltime-1";

export const HH_RESPONSES_URL="https://hh.ru/employer/vacancyresponses";
const hhResume=/^https:\/\/hh\.ru\/resume\/[a-z0-9]+$/i;
const hhChat=/^https:\/\/hh\.ru\/chat\/\d{1,25}\/?$/;
const maxProfile=/^https:\/\/max\.ru\/u\/[\w-]+\/?$/;
const hello="Здравствуйте! ";
const trainerText=`[Имя], здравствуйте! Спасибо за отклик на вакансию специалиста по подбору и обучению персонала в «Додо Пицце» в Коммунарке.

Хотели бы уточнить несколько моментов:
1. Сколько примерно времени у вас займёт дорога до пиццерии в одну сторону?
2. Подходит ли вам график 5/2 с работой непосредственно в пиццерии?
3. Сможете ли вы отвечать кандидатам онлайн в течение всей недели, в том числе в выходные? В выходные приезжать в пиццерию не нужно, речь идёт только о переписке с кандидатами.

Благодарим за ваши ответы! Они помогут нам принять решение о дальнейшем этапе отбора и возможности приглашения вас на собеседование.`;

function trainerGreeting(row){
  // The HH inbox shows surname, given name, patronymic. Avoid guessing with partial names.
  const parts=String(row.name||"").trim().split(/\s+/);
  const given=String(row.firstName || (parts.length===3 && /(?:вич|вна|ична|ич)$/iu.test(parts[2]) ? parts[1] : "")).trim();
  return /^[А-ЯЁ][а-яё]+(?:-[А-ЯЁ][а-яё]+)?$/u.test(given)
    ? trainerText.replace("[Имя]",given)
    : trainerText.replace("[Имя], здравствуйте!", "Здравствуйте!");
}

const trainer=row=>String(row.vacancyId)==="140047819";
const supported=row=>["139549290","139549308"].includes(String(row.vacancyId));

function firstContact(row,answers,first){
  if(trainer(row)){
    if(!first || answers.trim() && !/^(здравствуйте|добрый день|добрый вечер|доброе утро|приветствую)[\s.!]*$/i.test(answers.trim()))
      return {note:"Проверьте ответы на три вопроса. Уточните вручную только то, что осталось без ответа."};
    return {note:"HR-тренер · три вопроса в первом автоответе",text:trainerGreeting(row)};
  }
  if(!supported(row))return {note:"Уточните вакансию и ответьте вручную."};
  const area=String(row.residence||"").trim();
  const residence=/^(москва|московская область|не указан[ао]?|—)$/iu.test(area) ? "" : area;
  const result=avitoQuestions({...row,residence},answers,first);
  if(first && result.text?.startsWith("Здравствуйте!"))
    result.text=result.text.replace("Коммунарке. Всему научим!","Коммунарке 😊 Всему научим!");
  return result;
}

export function hhReply(row,history=[]){
  const advice=conversationReply(row,history,firstContact);
  if(advice.stop)return {note:advice.note,stop:true};
  // A request to meet is not an approved invitation. Keep the agreed HR screening manual.
  const last=history.findLast(m=>m.type!=="system");
  if(trainer(row) && last?.direction==="in" && last.type==="text"){
    const question=String(last.text||"").trim().toLowerCase();
    if(/выходн|суббот|воскресен/.test(question) && /приезж|приех|присутств|ехать|приход|приезд/.test(question) &&
       /[?]|нужно ли|надо ли/.test(question) && !/встреч|собеседован|стажиров|оплат|зарплат|ставк/.test(question))
      return {note:"HR-тренер · работа в выходные",text:"В выходные приезжать в пиццерию не нужно. Важно, чтобы вы могли отвечать кандидатам онлайн всю неделю, в том числе в выходные."};
  }
  if(trainer(row) && advice.text && (history.some(m=>m.direction==="out") || advice.text!==trainerGreeting(row)))
    return {note:"Продолжите переписку вручную. Сверьте дорогу, график 5/2 и ответы кандидатам в выходные."};
  if(advice.text && /созвонимся|удобн.{0,25}встреч|удобно подойти|жд[её]м вас|передам коллеге|проверю, свободно/i.test(advice.text))
    return {note:"Сверьте договорённости с Кристиной, прежде чем предлагать или подтверждать встречу или звонок."};
  if(advice.text && (incompleteReply(advice.text) || /Уточню детали у управляющей/.test(advice.text)))
    return {note:"Уточните условия у Кристины перед ответом."};
  return advice;
}

export const HH_MESSAGE_TEMPLATES=Object.freeze({
  invite: {label:"Приглашение после согласования",text:hello+"Спасибо за интерес к работе в Додо Пицце! Приглашаем на собеседование в пиццерию в Коммунарке. Подскажите, пожалуйста, в какой день и время вам удобно подойти? Будем рады познакомиться!"},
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

export function hhMessages(text) {
  return text.split(/\r?\n/).map(line=>line.trim()).filter(Boolean).map(line=>({
    type:"text",direction:/^(мы|я|hr|работодатель):/i.test(line)?"out":"in",
    text:line.replace(/^(мы|я|hr|работодатель|кандидат):\s*/i,"")
  }));
}

export function createHhConversation(React){
  const h=React.createElement;
  const link=(label,href,title)=>h("a",{className:"btn",href,target:"_blank",rel:"noopener noreferrer",key:label,title},label);
  return function HhConversation({row,onClose}){
    const [pasted,setPasted]=React.useState("");
    const available=Array.isArray(row.messages) ? row.messages.filter(m=>m && ["in","out"].includes(m.direction)).map(m=>({...m,type:m.type||"text"})) : [];
    const messages=pasted.trim()?hhMessages(pasted):available;
    const advice=hhReply(row,messages);
    const manager=String(row.vacancyId)==="139549290";
    const initial=manager && messages.length ? {} : firstContact(row,"",true);
    const templates={
      ...(initial.text ? {clarify:{label:trainer(row)?"HR-тренер · три вопроса":manager?"Менеджер смены · полная занятость":"Первый ответ · дорога и занятость",text:initial.text}} : {}),
      ...HH_MESSAGE_TEMPLATES
    };
    const [draft,setDraft]=React.useState("");
    const [number,setNumber]=React.useState("");
    const [telegram,setTelegram]=React.useState("");
    const [max,setMax]=React.useState("");
    const [status,setStatus]=React.useState("");
    const target=hhConversationTarget(row);
    const channelLinks=hhMessengerLinks({number,telegram,max,draft});
    const field=(label,value,update,placeholder,type="text")=>h("label",{className:"field"},h("span",null,label),h("input",{type,value,placeholder,maxLength:160,autoComplete:"off",onChange:e=>update(e.target.value)}));
    const button=(label,onClick,disabled=false)=>h("button",{className:"btn",type:"button",onClick,disabled},label);
    async function copy(text){
      try{await navigator.clipboard.writeText(text.trim());setStatus("Текст скопирован. Отправьте его в чате HH.");}
      catch{setStatus("Не удалось скопировать автоматически. Выделите и скопируйте текст вручную.");}
    }
    return h("section",{className:"avito-conversation hh-conversation","aria-label":"Переписка с "+(row.name||"кандидатом")},
      h("div",{className:"response-actions"},link(target.label,target.url,target.hint),button("Закрыть переписку",onClose)),
      h("small",null,trainer(row)?"На новый отклик бот один раз отправляет три вопроса. Если за час ответа нет, при следующей ежечасной проверке Кристина получит задачу позвонить. Дальше переписку ведёте вы.":supported(row)?"Бот проверяет HH раз в час. Если вопрос остался без ответа больше часа, Кристина получит задачу позвонить.":"Только ручная переписка. Бот не пишет и не ставит задачи на звонок."),
      h("details",null,h("summary",null,"Уточнить ответ по переписке HH"),
      h("label",{className:"field"},h("span",null,"Переписка HH"),
        h("textarea",{value:pasted,rows:3,maxLength:12000,placeholder:"Мы: Сколько времени займёт дорога?\nКандидат: Около 20 минут.",onChange:e=>{setPasted(e.target.value);setStatus("");}})),
      h("small",null,available.length?"Используем доступные сообщения. Вставленный текст заменит их для подсказки.":"Вставьте сообщения из HH, каждое с новой строки. Свои начинайте с «Мы:». Без текста предлагаем первый ответ по вакансии.")),
      h("div",{className:"field hh-advice"},h("strong",null,advice.text?(messages.length?"Предлагаемый ответ":"Пример первого сообщения"):"Что делать дальше"),
        !messages.length && h("small",null,trainer(row)?"Перед ручной отправкой проверьте чат HH. Бот мог уже отправить эти вопросы.":"История не загружена. Проверьте чат в HH, чтобы не написать повторно."),
        advice.note && h("span",null,advice.note),
        advice.text && h("p",null,advice.text),
        advice.text && h("div",{className:"response-actions"},
          button("Скопировать ответ",()=>copy(advice.text)),
          button("Вставить в черновик",()=>{setDraft(advice.text);setStatus("");}))),
      status&&h("p",{role:"status"},status),

      h("label",{className:"field"},h("span",null,"Шаблон сообщения"),h("select",{value:"",onChange:e=>{
        const template=templates[e.target.value];
        if(template){setDraft(template.text);setStatus("");}
      }},h("option",{value:""},"Вставить шаблон"),...Object.entries(templates).map(([id,t])=>h("option",{value:id,key:id},t.label)))),
      h("label",{className:"field"},h("span",null,"Черновик сообщения"),h("textarea",{value:draft,rows:4,maxLength:2000,onChange:e=>setDraft(e.target.value)})),
      incompleteReply(draft) && h("p",{role:"status"},"Заполните поля в квадратных скобках."),
      button("Скопировать черновик",()=>copy(draft),!draft.trim()||incompleteReply(draft)),
      h("details",null,h("summary",null,"Написать в мессенджере или SMS"),
        h("p",null,"Если кандидат указал телефон или профиль в HH, вставьте контакт сюда. Кабинет его не сохраняет. Сообщение отправляется только вами в открытом чате."),
        field("Телефон кандидата",number,setNumber,"+7…","tel"),
        field("Имя пользователя или ссылка Telegram",telegram,setTelegram,"@username"),
        field("Ссылка на профиль MAX",max,setMax,"https://max.ru/u/…"),
        !incompleteReply(draft)&&channelLinks.length>0&&h("div",{className:"response-actions"},...channelLinks.map(([label,href])=>link(label,href))),
        max.trim()&&!maxProfile.test(max.trim())&&h("p",null,"Для MAX нужна ссылка на профиль в формате https://max.ru/u/…")
      )
    );
  };
}

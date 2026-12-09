export function phoneNumber(value) {
  const raw=String(value||"").trim();
  if(!/^[+\d][\d ()-]*$/.test(raw)) return "";
  const digits=raw.replace(/\D/g,"");
  if(/^[78]\d{10}$/.test(digits)) return "+7"+digits.slice(1);
  return raw.startsWith("+") && /^[1-9]\d{7,14}$/.test(digits) ? "+"+digits : "";
}

const address = "Коммунарка, ул. Александры Монаховой, д. 21, стр. 1, ТД «Александрия», пиццерия «Додо Пицца»";
const directions = "Подойдите к кассиру и скажите, что вы на собеседование к управляющей Ольге. Вас проводят.";
const templates = {
  invite: ["Пригласить на собеседование", "Здравствуйте! Спасибо за отклик. Приглашаем вас на собеседование в «Додо Пиццу» в Коммунарке. В какой день и во сколько после 13:00 вам удобно подойти?"],
  address: ["Адрес и как пройти", "Мы находимся по адресу: " + address + ". " + directions],
  confirm: ["Подтвердить встречу с Ольгой", "Спасибо за подтверждение! [День и дата] в [время] вас ждёт на собеседование управляющая Ольга. Адрес: " + address + ". " + directions + " До встречи!"],
  reschedule: ["Перенести встречу", "Спасибо, что предупредили! Напишите, пожалуйста, в какой другой день и во сколько после 13:00 вам удобно подойти."],
  time: ["Уточнить дату и время", "Подскажите, пожалуйста, какой день и время вам удобны для встречи в пиццерии?"],
  commute: ["Уточнить дорогу", "Подскажите, пожалуйста, сколько времени у вас займёт дорога до нашей пиццерии на улице Александры Монаховой, 21, стр. 1?"],
  schedule: ["Обсудить график", "Подскажите, пожалуйста, в какие дни и часы вы готовы работать? Мы сверим это с графиком смен."],
  training: ["Выходные и обучение команды", "Готовы ли вы выходить в субботу или воскресенье, обучать стажёров и помогать команде в пиццерии в часы пик?"],
  pay: ["Ответить об оплате", "По этой вакансии оплата — [ставка и период, до или после налогов]. [Условия премии, если предусмотрена.]"],
  reminder: ["Напомнить о приглашении", "Здравствуйте! Подскажите, вам ещё удобно встретиться в «Додо Пицце» в Коммунарке? Если вакансия актуальна, напишите, пожалуйста, какой день и время вам подходят."],
  decline: ["Ответить на отказ кандидата", "Спасибо, что сообщили. Желаем вам удачи в поиске работы!"]
};

const stopFollowUp = /не актуаль|неактуаль|не интересует|не пишите|отказываюсь|наш[её]л[аи]? (?:другую )?работу|спасибо[, ]+пока нет|уже устроил|спасибо за подтверждение|до встречи|собеседование состоялось|вакансия закрыта|больше не рассматрива|вернусь с ответом|напишу сам|свяжусь сам/i;
const alreadyReminded = /напомина|вам (?:ещ[её]|вс[её] ещё) (?:актуаль|удобно|интересно)|вакансия актуальна для вас|если вы ещё рассматриваете|удобно познакомиться с Ольгой/i;

export function overdue(message, now = Date.now()) {
  return message?.direction === "out" && message.type === "text" && Number(message.at) > 0 &&
    now - Number(message.at)*1000 > 72*3600000 && !stopFollowUp.test(message.text) &&
    !alreadyReminded.test(message.text);
}

function followUp(row, history) {
  if (!history.length || history.some(m=>stopFollowUp.test(m.text))) return null;
  const lastIncoming=history.findLastIndex(m=>m.direction==="in" && m.type!=="system");
  if (history.slice(lastIncoming+1).some(m=>m.direction==="out" && alreadyReminded.test(m.text))) return null;
  const topic=history.filter(m=>m.direction==="in" && m.type==="text").slice(-3).map(m=>m.text).join(" ");
  let reason="На встрече с Ольгой можно посмотреть пиццерию и расспросить о том, как проходит рабочий день.";
  if (/график|смены|совмещ|уч[её]б|выходн/i.test(topic)) reason="На встрече с Ольгой можно обсудить, какие смены вам подходят и получится ли совместить их с вашими планами.";
  else if (/оплат|ставк|зарплат|доход/i.test(topic)) reason="Можно заранее обсудить ставку и как считается оплата за смену, чтобы вы решили, стоит ли приезжать.";
  else if (/курьер/i.test(row.title)) reason="В пиццерии можно посмотреть, откуда курьеры забирают заказы, и обсудить с Ольгой район доставки.";
  else if (/повар|пиццамейкер/i.test(row.title)) reason="Можно увидеть кухню в работе и узнать у Ольги, как проходит первая смена.";
  else if (/кассир/i.test(row.title)) reason="В пиццерии можно посмотреть рабочее место кассира и узнать, как команда помогает в часы пик.";
  else if (/менеджер|тренер/i.test(row.title)) reason="На встрече можно познакомиться с Ольгой и обсудить, за что вы будете отвечать в команде.";
  const question=/заранее/.test(reason)?"Вам удобнее уточнить условия здесь?":"В какой день вам было бы удобно познакомиться с Ольгой?";
  return {note:"Больше трёх дней без ответа. Проверьте договорённости и предложите следующий шаг.",text:"Здравствуйте! Если вы ещё рассматриваете работу в Коммунарке, будем рады познакомиться. "+reason+" "+question};
}

export function suggestReply(message, previous) {
  if (!message) return {note:"Выберите шаблон или напишите ответ вручную."};
  if (message.type === "system") return message.confirmed ? {key:"invite"} : {note:"Выберите шаблон по ситуации."};
  if (message.direction === "out") return {note:"Последнее сообщение отправили вы. Сейчас можно дождаться ответа кандидата."};
  if (message.direction !== "in" || !message.text) return {note:"Посмотрите сообщение кандидата и выберите подходящий шаблон."};
  const text = message.text.toLowerCase();
  if (/неактуаль|не актуаль|не интересно|не интересует|наш[её]л[аи]? работу|отказываюсь/.test(text)) return {key:"decline"};
  if (/перенес|перенос|перенести|не (?:с)?могу (?:прийти|подойти)|не получится (?:прийти|подойти)/.test(text)) return {key:"reschedule"};
  const callTopic = /созвон|созван|позвон|перезвон|по телефону|набер[иё]те/;
  const arrangingCall = callTopic.test(text) || (previous?.direction === "out" && callTopic.test(previous.text?.toLowerCase() || "") && /сегодня|завтра|утром|вечером|после \d|в \d|с \d/.test(text));
  if (arrangingCall && !/не (?:могу |хочу |надо |нужно )?(?:созвон|звон|позвон|разговаривать)/.test(text)) {
    const availability = /сегодня|завтра|понедельник|вторник|среду|четверг|пятниц|суббот|воскресенье|утром|вечером|\d{1,2}[:.]\d{2}|(?:в|после|до|с)\s+\d{1,2}\b/;
    if (availability.test(text)) return {text:"Спасибо, передам коллеге, когда вам удобно созвониться."};
    return {text:"Да, давайте сначала созвонимся. В какой день и в какое время вам удобно принять звонок?"};
  }
  if (/адрес|куда (?:подойти|идти)|как (?:дойти|пройти|добраться)|где (?:вы|находит|пиццерия)/.test(text)) return {key:"address"};
  if (/зарплат|оплат|ставк|платите|платят/.test(text)) return {key:"pay"};
  if (/график|расписани|сколько (?:длится|часов) смена/.test(text)) return {key:"schedule"};
  if (/(?:приду|подойду|подтверждаю|буду на собеседовании)/.test(text) && !/[?]|не (?:приду|подойду|буду|подтверждаю)/.test(text)) return {key:"confirm",note:"Сверьте согласованные дату и время в переписке."};
  if (/^(да|да, удобно|хорошо|согласен|согласна|подходит)[.! ]*$/.test(text.trim()) && previous?.direction==="out" && /собеседован|встреч|подойти/.test(previous.text?.toLowerCase()||"")) {
    return {key:"time",note:"Кандидат согласен. Проверьте, выбраны ли день и время встречи."};
  }
  if (/собеседован|встрет|когда|удобно|готов.{0,8}подойти/.test(text)) return {key:"time"};
  return {note:"Выберите шаблон под вопрос кандидата или напишите свой ответ."};
}

export function makeConversation(React) {
  const h=React.createElement;
  return function Conversation({row,request,onSent}) {
    const [history,setHistory]=React.useState([]),[next,setNext]=React.useState(null);
    const [draft,setDraft]=React.useState(""),[notice,setNotice]=React.useState("");
    const [busy,setBusy]=React.useState(""), lock=React.useRef(false), id=React.useRef(null);
    const [phone,setPhone]=React.useState(""),[contactNote,setContactNote]=React.useState("");
    const [maxLink,setMaxLink]=React.useState("");
    const panel=React.useRef(null);
    React.useEffect(()=>{panel.current?.scrollIntoView({block:"nearest"});},[row.key]);
    const sendKey=React.useRef(null);
    const call=(mode,extra={})=>request("avitoInbox",{mode,chatId:row.chatId,proof:row.proof,...extra});
    async function load(offset=0) {
      const result=await call("history",{offset});
      setHistory(old=>{
        const merged=new Map((offset?old:[]).map(m=>[m.id,m]));
        for(const m of result.messages) merged.set(m.id,m);
        return [...merged.values()].sort((a,b)=>a.at-b.at);
      });
      setNext(result.next);
    }
    async function perform(label,fn){
      if(lock.current)return;
      lock.current=true;setBusy(label);setNotice("");
      try{await fn();}catch(e){setNotice(e.message);}finally{setBusy("");lock.current=false;}
    }
    React.useEffect(()=>{id.current=row.key;perform("history",()=>load());return ()=>{id.current=null;};},[row.key]);
    const num=phoneNumber(phone), encoded=encodeURIComponent(draft.trim());
    const safeMax=/^https:\/\/max\.ru\/u\/[\w-]+\/?$/.test(maxLink.trim())?maxLink.trim():"";
    const incoming=history.filter(m=>m.direction==="in" && m.type==="text");
    const numbers=[...new Set(incoming.flatMap(m=>(m.text.match(/(?:\+7|\b8)[ ()-]*(?:\d[ ()-]*){9}\d\b/g)||[]).map(phoneNumber)).filter(Boolean))];
    const maxLinks=[...new Set(incoming.flatMap(m=>m.text.match(/https:\/\/max\.ru\/u\/[\w-]+/g)||[]))];
    const btn=(text,fn,disabled=false)=>h("button",{className:"btn",type:"button",disabled,onClick:fn},text);
    const link=(label,href)=>h("a",{className:"btn",href,target:"_blank",rel:"noreferrer noopener"},label);
    async function contact(){
      let cursor=null;
      do{
        const page=await call("contact",{cursor});if(id.current!==row.key)return;
        const found=(page.phones||[]).map(phoneNumber).filter(Boolean);
        if(found.length){setPhone(found[0]);setContactNote("Телефон из отклика Авито");return;}
        cursor=page.next;
        if(!cursor)setContactNote(page.reason||"Номер недоступен.");
      }while(cursor);
    }
    const latest=history[history.length-1];
    const useHistory=Boolean(latest);
    const reminder=useHistory && !busy && overdue(latest) ? followUp(row,history) : null;
    const suggestion=reminder || suggestReply(useHistory ? latest : row, useHistory ? history[history.length-2] : latest);
    const proposed=suggestion.text || templates[suggestion.key]?.[1];
    const needsDetails=/\[(?:День и дата|время|ставка и период, до или после налогов|Условия премии, если предусмотрена\.)\]/i.test(draft);
    async function send(){
      const text=draft.trim();if(!text || needsDetails)return;
      if(sendKey.current?.text!==text)sendKey.current={text,id:crypto.randomUUID()};
      await call("send",{text,requestId:sendKey.current.id});
      setDraft("");sendKey.current=null;setNotice("Отправлено в Авито.");onSent(text);
      try{await load();}catch{setNotice("Отправлено. Обновите историю для просмотра.");}
    }
    return h("section",{ref:panel,className:"avito-conversation","aria-label":"Переписка с "+row.name},
      h("h4",null,"Переписка с "+row.name),
      busy==="history" && h("p",{role:"status"},"Загружаем переписку…"),
      btn("Обновить переписку",()=>perform("history",()=>load()),!!busy),
      next!==null && btn("Ранее",()=>perform("history",()=>load(next)),!!busy),
      h("div",{style:{maxHeight:"18rem",overflowY:"auto"}},...history.map(m=>h("p",{key:m.id},
        h("b",null,m.type==="system"?"Авито":m.direction==="out"?"Мы":row.name),
        " · "+new Date(m.at*1000).toLocaleString("ru-RU",{timeZone:"Europe/Moscow"})+" МСК",
        h("br"),m.text||({image:"Изображение",voice:"Голосовое сообщение",appCall:"Звонок"}[m.type]||"Вложение")))),
      h("label",{className:"field"},h("span",null,"Шаблоны сообщений"),
        h("select",{value:"",onChange:e=>{if(templates[e.target.value])setDraft(templates[e.target.value][1]);}},
          h("option",{value:""},"Выбрать шаблон"),...Object.entries(templates).map(([key,[label]])=>h("option",{key,value:key},label)))),
      h("div",{className:"field"},h("strong",null,"Предлагаемый ответ"),
        suggestion.note && h("span",null,suggestion.note),
        proposed && h(React.Fragment,null,h("p",null,proposed),
          btn("Вставить предложенный ответ",()=>setDraft(proposed)))),
      h("label",{className:"field"},h("span",null,"Сообщение"),h("textarea",{value:draft,maxLength:1000,rows:3,onChange:e=>setDraft(e.target.value)})),
      needsDetails && h("p",{role:"status"},"Перед отправкой заполните поля в квадратных скобках."),
      btn("Отправить в Авито",()=>perform("send",send),!!busy||!draft.trim()||needsDetails),
      notice&&h("p",{role:"status"},notice),
      h("details",null,h("summary",null,"Перейти в мессенджер или SMS"),
        btn("Получить телефон из Авито",()=>perform("phone",contact),!!busy),
        contactNote&&h("p",{role:"status"},contactNote),
        ...numbers.map(n=>h("button",{className:"btn",type:"button",key:n,onClick:()=>{setPhone(n);setContactNote("Выбран номер из сообщения кандидата.");}},"Из переписки: "+n)),
        h("label",{className:"field"},h("span",null,"Номер кандидата"),h("input",{type:"tel",value:phone,placeholder:"+7…",onChange:e=>setPhone(e.target.value)})),
        num&&h("div",{className:"toolbar"},link("SMS","sms:"+num+(encoded?"?body="+encoded:"")),link("WhatsApp","https://wa.me/"+num.slice(1)+(encoded?"?text="+encoded:"")),link("Telegram","https://t.me/"+num+(encoded?"?text="+encoded:""))),
        h("label",{className:"field"},h("span",null,"Ссылка на профиль MAX"),h("input",{value:maxLink,placeholder:"https://max.ru/u/…",onChange:e=>setMaxLink(e.target.value)})),
        ...maxLinks.map(url=>btn("Выбрать профиль MAX из переписки",()=>setMaxLink(url))),
        safeMax?link("Открыть профиль MAX",safeMax):h("div",{className:"toolbar"},num&&btn("Скопировать номер для MAX",()=>perform("copy",async()=>{await navigator.clipboard.writeText(num);setNotice("Номер скопирован для поиска в MAX.");})),link("Открыть MAX","https://web.max.ru/")),
        draft.trim()&&btn("Скопировать текст",()=>perform("copy",async()=>{await navigator.clipboard.writeText(draft.trim());setNotice("Текст скопирован.");}))
      ));
  };
}

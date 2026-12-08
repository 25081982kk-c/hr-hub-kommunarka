export function phoneNumber(value) {
  const raw=String(value||"").trim();
  if(!/^[+\d][\d ()-]*$/.test(raw)) return "";
  const digits=raw.replace(/\D/g,"");
  if(/^[78]\d{10}$/.test(digits)) return "+7"+digits.slice(1);
  return raw.startsWith("+") && /^[1-9]\d{7,14}$/.test(digits) ? "+"+digits : "";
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
    async function send(){
      const text=draft.trim();if(!text)return;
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
      h("label",{className:"field"},h("span",null,"Сообщение"),h("textarea",{value:draft,maxLength:1000,rows:3,onChange:e=>setDraft(e.target.value)})),
      btn("Отправить в Авито",()=>perform("send",send),!!busy||!draft.trim()),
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

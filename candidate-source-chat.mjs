import {makeConversation} from "./avito-conversation.js?v=visit1";

const channels={
  avito:"Авито", hh:"hh.ru", telegram:"Telegram", whatsapp:"WhatsApp",
  max:"MAX", vk:"ВКонтакте", superjob:"SuperJob", zarplata:"Зарплата.ру"
};
const patterns={
  avito:/^https:\/\/(?:www\.)?avito\.ru\/profile\/messenger\/channel\/([\w-]+)\/?$/i,
  hh:/^https:\/\/hh\.ru\/chat\/\d+\/?$/i,
  telegram:/^https:\/\/t\.me\/(?:[a-z][a-z0-9_]{3,31}|\+\d{8,15})\/?$/i,
  whatsapp:/^https:\/\/wa\.me\/\d{8,15}\/?$/i,
  max:/^https:\/\/max\.ru\/u\/[\w-]+\/?$/i,
  vk:/^https:\/\/(?:vk\.me\/[\w.]+|(?:vk\.com|vk\.ru)\/(?:im\?sel=\d+|im\/convo\/\d+\/?))$/i,
  superjob:/^https:\/\/(?:[a-z0-9-]+\.)*superjob\.ru\/[^\s?#]+(?:[?#][^\s]*)?$/i,
  zarplata:/^https:\/\/(?:[a-z0-9-]+\.)*zarplata\.ru\/[^\s?#]+(?:[?#][^\s]*)?$/i
};
const kinds=Object.keys(channels);
const provider=url=>kinds.find(key=>patterns[key].test(url));
const avitoKey=notes=>String(notes||"").match(/^Отклик Авито: (\S+)$/m)?.[1];
const chatLinks=notes=>String(notes||"").split("\n").filter(s=>s.startsWith("Чат: ")).map(s=>s.slice(5).trim());
const primary="btn candidate-chat-primary";
function sourceChannel(source){
  const s=String(source||"").toLowerCase().trim();
  if(/авито|avito/.test(s))return "avito";
  if(/(?:^|\W)hh(?:\.ru)?(?:$|\W)|headhunter|хедхантер/.test(s))return "hh";
  if(/telegram|телеграм/.test(s))return "telegram";
  if(/whatsapp|ватсап|вотсап/.test(s))return "whatsapp";
  if(/^(max|макс)(?:$|[\s·-])/.test(s))return "max";
  if(/вконтакте|^(вк|vk)(?:$|[\s·-])/.test(s))return "vk";
  if(/superjob|суперджоб/.test(s))return "superjob";
  if(/зарплата\.ру|zarplata\.ru/.test(s))return "zarplata";
  return "";
}
function contactLink(kind,contact){
  const value=String(contact||"").trim();
  if(patterns[kind]?.test(value))return value;
  if(kind==="telegram"&&/^@[a-z][a-z0-9_]{3,31}$/i.test(value))return "https://t.me/"+value.slice(1);
  if(kind==="whatsapp"&&/^\+?[\d ()-]+$/.test(value)){
    let digits=value.replace(/\D/g,"");
    if(/^8\d{10}$/.test(digits))digits="7"+digits.slice(1);
    if((value.startsWith("+")||/^7\d{10}$/.test(digits))&&/^\d{8,15}$/.test(digits))return "https://wa.me/"+digits;
  }
  return "";
}
export function createCandidateSourceChat(React){
  const h=React.createElement, AvitoChat=makeConversation(React);
  return function CandidateSourceChat({candidate,candidates,sourceRecords,useInbox,request,onChange,saveVisit}){
    const inbox=useInbox(), rows=inbox?.rows||[];
    const [editing,edit]=React.useState(false),[override,setOverride]=React.useState("");
    const [open,setOpen]=React.useState(false),[query,search]=React.useState("");
    const [selected,select]=React.useState(""),[notice,notify]=React.useState("");
    const [input,setInput]=React.useState(""),[resolved,setResolved]=React.useState("");
    const [loading,setLoading]=React.useState(false);
    const notes=candidate.notes||"", urls=chatLinks(notes), storedKey=avitoKey(notes);
    const source=candidate.source||candidate.lead?.source;
    const network=sourceRecords?.find(r=>r.kind==="source"&&r.data.name===source)?.data.network;
    const hhResponse=notes.match(/^Отклик HH: (\d+)\/(\d+)$/m);
    const savedKind=urls.map(provider).find(Boolean);
    const kind=override||sourceChannel(source)||sourceChannel(network)||savedKind||(storedKey?"avito":hhResponse?"hh":"")||provider(String(candidate.contact||"").trim())||"";
    const label=channels[kind];
    const saved=urls.find(url=>provider(url)===kind);
    const currentId=kind==="avito"&&saved?.match(patterns.avito)?.[1];
    const byCard=rows.filter(row=>candidate.id&&row.candidateId===candidate.id);
    const current=kind!=="avito"?null:storedKey?rows.find(row=>row.key===storedKey):currentId?rows.find(row=>row.chatId===currentId):byCard.length===1?byCard[0]:null;
    const target=saved||(kind==="hh"&&resolved)||contactLink(kind,candidate.contact);
    const urlId=query.trim().match(patterns.avito)?.[1];
    const matches=editing&&kind==="avito"?rows.filter(row=>row.chatId&&row.key&&(urlId?row.chatId===urlId:[row.name,row.title,row.text].join(" ").toLowerCase().includes(query.trim().toLowerCase()))):[];
    const picked=matches.find(row=>row.key===selected);
    const resume=kind==="hh"&&notes.match(/^Резюме: (https:\/\/hh\.ru\/resume\/[a-z0-9]+)$/im)?.[1];
    React.useEffect(()=>{
      let active=true;
      setResolved("");setLoading(false);
      if(kind==="hh"&&hhResponse&&!saved&&editing){
        setLoading(true);
        request("hhInbox",{vacancyId:hhResponse[1],includeHistory:true}).then(result=>{
          if(!active)return;
          const row=result?.items?.find(r=>String(r.id)===hhResponse[2]&&(!r.vacancyId||String(r.vacancyId)===hhResponse[1]));
          if(patterns.hh.test(row?.chatUrl||"")){setResolved(row.chatUrl);setInput(row.chatUrl);}
        }).catch(()=>{if(active)notify("Не удалось загрузить чат hh.ru. Можно вставить прямую ссылку.");}).finally(()=>{if(active)setLoading(false);});
      }
      return ()=>{active=false;};
    },[kind,editing,saved,hhResponse?.[1],hhResponse?.[2],request]);
    function toggle(){
      edit(!editing);notify("");select("");search("");setInput(saved||"");setOpen(false);
    }
    function save(url,row){
      if(!kind||!patterns[kind].test(url)){notify("Проверьте ссылку на личную переписку в "+label+".");return;}
      const other=candidates.find(c=>c.id!==candidate.id&&(chatLinks(c.notes).some(link=>link.replace(/\/$/,"")===url.replace(/\/$/,""))||(row&&(row.candidateId===c.id||avitoKey(c.notes)===row.key))));
      if(other){notify("Чат уже привязан к карточке: "+other.name);return;}
      onChange(prev=>{
        const lines=String(prev.notes||"").split("\n").filter(line=>!(line.startsWith("Чат: ")&&provider(line.slice(5).trim())===kind)&&!(row&&line.startsWith("Отклик Авито: ")));
        if(row)lines.push("Отклик Авито: "+row.key);
        return {...prev,notes:[...lines,"Чат: "+url].filter(Boolean).join("\n")};
      });
      edit(false);setOpen(!!row);notify("Чат привязан. Нажмите «Сохранить» в карточке.");
    }
    const btn=(text,fn,cls,extra={})=>h("button",{className:cls,type:"button",onClick:fn,...extra},text);
    const link=(text,url,cls)=>h("a",{className:cls,href:url,target:"_blank",rel:"noopener noreferrer"},text);
    return h("section",{className:"candidate-chat-actions","aria-label":"Чат кандидата"},
      current?btn(open?"Свернуть чат Авито":"Открыть чат Авито",()=>{setOpen(!open);edit(false);},primary,{"aria-expanded":open}):
        target?link("Открыть чат "+label,target,primary):btn(label?"Привязать чат "+label:"Привязать чат",toggle,primary,{"aria-expanded":editing}),
      (current||target)?btn("Изменить привязку",toggle,"text-btn",{"aria-expanded":editing}):null,
      current&&saved&&link("Открыть в Авито",saved,"text-btn"),
      ...urls.filter(url=>provider(url)&&provider(url)!==kind).map(url=>h("a",{key:url,className:"text-btn",href:url,target:"_blank",rel:"noopener noreferrer"},"Чат "+channels[provider(url)])),
      resume&&link("Анкета на hh.ru",resume,"text-btn"),
      editing&&h("div",{className:"candidate-chat-picker"},
        h("label",null,"Где переписка",h("select",{value:kind,onChange:e=>{setOverride(e.target.value);setInput("");notify("");select("");search("");setOpen(false);}},!kind&&h("option",{value:""},"Выберите площадку"),kinds.map(key=>h("option",{key,value:key},channels[key])))),
        kind==="avito"?h(React.Fragment,null,
          h("input",{type:"search","aria-label":"Поиск чата Авито",placeholder:"Ник, вакансия, текст или ссылка на чат",value:query,onChange:e=>{search(e.target.value);select("");}}),
          h("select",{"aria-label":"Выберите переписку Авито",value:selected,onChange:e=>select(e.target.value)},h("option",{value:""},"Выберите переписку"),matches.map(r=>h("option",{key:r.key,value:r.key},[r.name,r.title,r.text?.slice(0,70)].filter(Boolean).join(" · ")))),
          !matches.length&&h("small",null,inbox?.loading?"Загружаем переписки…":inbox?.error||"Подходящих чатов нет."),
          picked&&h("p",null,[picked.name,picked.title,picked.text].filter(Boolean).join(" · ")),
          btn("Привязать выбранный чат",()=>save("https://www.avito.ru/profile/messenger/channel/"+encodeURIComponent(picked.chatId),picked),primary,{disabled:!picked})):
        kind&&h(React.Fragment,null,loading&&h("small",null,"Ищем чат по номеру отклика hh.ru…"),
          h("input",{type:"url","aria-label":"Ссылка на чат "+label,placeholder:"Ссылка на личную переписку",value:input,onChange:e=>setInput(e.target.value)}),
          btn("Привязать чат",()=>save(input.trim()),primary,{disabled:!input.trim()}))),
      notice&&h("p",{role:"status"},notice),
      open&&current&&h(AvitoChat,{key:current.key,row:current,request,saveVisit,showAdvice:false,onSent:()=>inbox.refresh()}));
  };
}

import {profileTitle} from "./profile-age.mjs";
const labels = {pending:"На разборе",added:"В проекте",skipped:"Пропущен"};
const keyName = name => String(name || "").normalize("NFKC").toLocaleLowerCase("ru").replaceAll("ё","е").trim().split(/\s+/).sort().join(" ");
const plain = (v,n) => String(v ?? "").trim().slice(0,n);
function sourceName(name) {
  const s=plain(name,30).toLowerCase();
  if (s==="hh.ru"||s==="hh"||s==="headhunter") return "hh.ru";
  if (s==="авито"||s==="avito"||s==="avito.ru") return "Авито";
  return "";
}
function cleanUrl(value,source) {
  if (!value) return "";
  const u=new URL(value), root=source==="hh.ru"?"hh.ru":"avito.ru";
  if(u.protocol!=="https:" || (u.hostname!==root && !u.hostname.endsWith("."+root)) || u.username || u.password || u.port || u.pathname==="/")
    throw Error("Нужна прямая HTTPS-ссылка на отклик или резюме с выбранной площадки.");
  u.search="";u.hash="";return u.href;
}
function splitTable(raw, sep) {
  const rows=[];let row=[],field="",quoted=false;
  for(let i=0;i<raw.length;i++){
    const ch=raw[i];
    if(ch==='"'){if(quoted&&raw[i+1]==='"'){field+='"';i++;}else if(quoted||!field)quoted=!quoted;else field+=ch;}
    else if(!quoted&&ch===sep){row.push(field);field="";}
    else if(!quoted&&(ch==="\n"||ch==="\r")){if(ch==="\r"&&raw[i+1]==="\n")i++;row.push(field);if(row.some(c=>c.trim()))rows.push(row);row=[];field="";}
    else field+=ch;
  }
  if(quoted)throw Error("В выгрузке есть строка с незакрытой кавычкой.");
  if(row.length||field){row.push(field);if(row.some(c=>c.trim()))rows.push(row);}
  return rows;
}
export function parseResponses(input, fallback) {
  const raw=String(input||"").replace(/^\uFEFF/,"").trim();
  if(!raw)throw Error("Добавьте файл или вставьте выгрузку.");
  if(raw.length>1500000)throw Error("Выгрузка слишком большая. Разделите её на несколько файлов.");
  let items;
  if(raw.startsWith("[")||raw.startsWith("{")){
    let data;try{data=JSON.parse(raw);}catch{throw Error("Не удалось прочитать JSON.");}
    items=Array.isArray(data)?data:data?.responses;
  }else{
    const head=raw.split(/\r?\n/,1)[0];
    const [h,...body]=splitTable(raw,head.includes("\t")?"\t":head.includes(";")?";":",");
    const map={
      name:["имя","фио","кандидат","name"],source:["источник","площадка","source"],vacancy:["вакансия","должность","vacancy"],url:["ссылка","резюме","url","ссылка на резюме"],age:["возраст","age"],residence:["район","где живёт","город","residence"],metro:["метро","metro"],date:["дата","дата отклика","date"],id:["id","id отклика","responseid"]
    };
    const keys=(h||[]).map(c=>Object.keys(map).find(k=>map[k].includes(c.trim().toLowerCase())));
    if(!keys.includes("name"))throw Error("В первой строке должна быть колонка «Имя» или «ФИО».");
    items=body.map(row=>Object.fromEntries(keys.flatMap((k,i)=>k?[[k,row[i]]]:[])));
  }
  if(!Array.isArray(items)||!items.length)throw Error("В выгрузке нет откликов.");
  if(items.length>2500)throw Error("За один раз можно загрузить до 2500 откликов.");
  return items.map((x,i)=>{
    try{
      if(!x||typeof x!=="object")throw Error("Некорректная запись.");
      const source=sourceName(x.source||fallback),name=plain(x.name,120);
      if(!source||name.length<2)throw Error("Укажите имя и площадку HH или Авито.");
      const url=cleanUrl(plain(x.url,1000),source),vacancy=plain(x.vacancy,160);
      const rawAge=plain(x.age,4),num=/^\d+$/.test(rawAge)?Number(rawAge):null;
      const age=num>=14&&num<=100?num:null,date=plain(x.date,40),id=plain(x.id,120);
      const key=JSON.stringify([source,id||url||keyName(name),id?"":vacancy.toLowerCase()]);
      return {key,source,name,vacancy,url,age,residence:plain(x.residence,160),metro:plain(x.metro,100),date,status:"pending"};
    }catch(error){throw Error("Строка "+(i+1)+". "+error.message);}
  });
}
export function mergeResponses(previous, incoming) {
  const map=new Map(previous.map(r=>[r.key,r]));
  for(const item of incoming){const before=map.get(item.key);map.set(item.key,{...item,status:before?.status||"pending"});}
  return [...map.values()];
}
export function createResponseInbox(React, jsx) {
  const h=jsx.jsx, j=jsx.jsxs;
  return function ResponseInbox({account,demo,candidates,busy,openCandidate,prepare,matchCandidate}) {
    const prefix="kommunarka-response-inbox-v1:", scope=prefix+(demo?"demo:":"")+account;
    const [rows,setRows]=React.useState(()=>{try{const x=JSON.parse(sessionStorage.getItem(scope)||"[]");return Array.isArray(x)?x:[];}catch{return [];}});
    const [source,setSource]=React.useState("hh.ru"),[input,setInput]=React.useState(""),[filter,setFilter]=React.useState("pending"),[needle,setNeedle]=React.useState(""),[limit,setLimit]=React.useState(40),[notice,setNotice]=React.useState(""),[error,setError]=React.useState(false);
    function save(next){try{sessionStorage.setItem(scope,JSON.stringify(next));setRows(next);return true;}catch{setNotice("Не удалось сохранить очередь в этой вкладке. Разделите выгрузку на меньшие файлы.");setError(true);return false;}}
    function load(raw){try{let next=mergeResponses(rows,parseResponses(raw,source));if(save(next)){setNotice("Добавлено откликов в очередь: "+(next.length-rows.length)+".");setError(false);setInput("");}}catch(e){setNotice(e.message);setError(true);}}
    const expanded=rows.map(row=>{const existing=matchCandidate(candidates,row.name);return {row,existing,state:existing?"added":row.status};});
    const status=n=>expanded.filter(x=>x.state===n).length;
    const shown=expanded.filter(x=>(filter==="all"||x.state===filter)&&(!needle||[x.row.name,x.row.vacancy,x.row.source].some(s=>s.toLowerCase().includes(needle.toLowerCase().trim()))));
    return j("section",{className:"response-inbox",children:[
      h("h1",{children:"Отклики"}),
      h("p",{children:"Сначала отклики попадают в очередь на разбор. В проект переносится только тот кандидат, которого вы выбрали и сохранили."}),
      j("details",{className:"response-upload",open:!rows.length,children:[
        h("summary",{children:"Загрузить отклики"}),
        h("p",{children:"Загрузите CSV, TSV или JSON либо вставьте выгрузку. Колонка «Имя» обязательна. Можно указать также «Вакансия», «Источник», «Ссылка», «Возраст», «Где живёт», «Метро» и «Дата отклика». Очередь хранится в этой вкладке, до сохранения карточки отклик не попадёт в общую базу."}),
        j("label",{className:"field",children:[h("span",{children:"Площадка по умолчанию"}),j("select",{value:source,onChange:e=>setSource(e.target.value),children:[h("option",{value:"hh.ru",children:"HH"}),h("option",{value:"Авито",children:"Авито"})]})]}),
        j("label",{className:"field",children:[h("span",{children:"Загрузить файл"}),h("input",{type:"file",accept:".csv,.tsv,.json,text/csv,text/tab-separated-values,application/json",onChange:async e=>{const f=e.target.files?.[0];e.target.value="";if(!f)return;if(f.size>3000000){setNotice("Разделите файл на несколько частей.");setError(true);return;}try{load(await f.text());}catch{setNotice("Не удалось прочитать файл.");setError(true);}}})]}),
        j("label",{className:"field",children:[h("span",{children:"Или вставьте список"}),h("textarea",{rows:4,value:input,onChange:e=>setInput(e.target.value),placeholder:"Имя;Вакансия;Ссылка"})]}),
        h("button",{className:"btn primary",type:"button",onClick:()=>load(input),disabled:!input.trim(),children:"Загрузить список"})
      ]}),
      notice&&h("p",{role:error?"alert":"status",children:notice}),
      j("div",{className:"response-tools",children:[
        j("select",{"aria-label":"Статус отклика",value:filter,onChange:e=>{setFilter(e.target.value);setLimit(40);},children:[...Object.keys(labels).map(k=>h("option",{value:k,children:labels[k]+" · "+status(k)},k)),h("option",{value:"all",children:"Все · "+rows.length},"all")]}),
        h("input",{"aria-label":"Поиск в откликах",placeholder:"Имя, вакансия или площадка",value:needle,onChange:e=>{setNeedle(e.target.value);setLimit(40);}})
      ]}),
      !shown.length?h("p",{children:"В этой группе пока нет откликов."}):h("div",{className:"response-list",children:shown.slice(0,limit).map(({row,existing,state})=>j("article",{className:"response-card",children:[
        j("div",{children:[h("h3",{children:profileTitle(row.name,row.age)}),h("p",{children:[row.source,row.vacancy,row.residence,row.date].filter(Boolean).join(" · ")}),row.url&&h("a",{href:row.url,target:"_blank",rel:"noopener noreferrer",children:"Открыть на площадке"})]}),
        j("div",{className:"response-actions",children:[
          state==="added"?h("button",{className:"btn",type:"button",onClick:()=>openCandidate(existing),children:"Открыть карточку"}):state==="skipped"?h("button",{className:"btn",type:"button",onClick:()=>save(rows.map(x=>x.key===row.key?{...x,status:"pending"}:x)),children:"Вернуть на разбор"}):j(jsx.Fragment,{children:[
            h("button",{className:"btn primary",type:"button",disabled:busy,onClick:()=>prepare(row),children:"Добавить в проект"})," ",
            h("button",{className:"btn",type:"button",disabled:busy,onClick:()=>save(rows.map(x=>x.key===row.key?{...x,status:"skipped"}:x)),children:"Пропустить"})
          ]})
        ]})
      ]},row.key))}),
      shown.length>limit&&h("button",{className:"btn",type:"button",onClick:()=>setLimit(limit+40),children:"Показать ещё"})
    ]});
  };
}

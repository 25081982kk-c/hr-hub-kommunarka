const kinds = new Set(["candidate","settings","source","campaign","dodo_response","hhFunnelStats","avitoFunnelStats"]);
const cash = new Intl.NumberFormat("ru-RU",{style:"currency",currency:"RUB"});
export function useFunnelReportData(React, records, request, demo) {
  const [snapshot,setSnapshot]=React.useState(null), [error,setError]=React.useState("");
  React.useEffect(()=>{
    if(demo) return;
    let active=true, pending=false;
    async function refresh(){
      if(pending || document.hidden)return;
      pending=true;
      try {
        const result=await request("list");
        if(!Array.isArray(result?.records))throw Error();
        if(active){setSnapshot(result.records.filter(r=>kinds.has(r.kind)));setError("");}
      } catch {if(active)setError("Последнее обновление не удалось. Показаны сохранённые данные.");}
      finally{pending=false;}
    }
    refresh();
    const timer=setInterval(refresh,15*60000);
    document.addEventListener("visibilitychange",refresh);
    return ()=>{active=false;clearInterval(timer);document.removeEventListener("visibilitychange",refresh);};
  },[request,demo]);
  const merged=React.useMemo(()=>{
    const map=new Map();
    for(const r of [...records,...(snapshot||[])]) {
      if(kinds.has(r.kind) && (!map.has(r.id)||r.version>=map.get(r.id).version))map.set(r.id,r);
    }
    return [...map.values()];
  },[records,snapshot]);
  return {records:merged,error};
}
export function dayOf(value) {
  if(typeof value!=="string"||!value)return "";
  const short=value.match(/^(\d{2})\.(\d{2})\.(\d{4})(?:$|[ ,])/);
  if(short)return short[3]+"-"+short[2]+"-"+short[1];
  if(!/^\d{4}-\d{2}-\d{2}/.test(value))return "";
  if(!/(?:Z|[+-]\d{2}:?\d{2})$/i.test(value))return value.slice(0,10);
  const stamp=Date.parse(value);
  return Number.isFinite(stamp)?new Date(stamp+10800000).toISOString().slice(0,10):"";
}
function completeSum(list,key) {
  return list.length && list.every(r=>Number.isFinite(r[key])) ? list.reduce((s,r)=>s+r[key],0) : null;
}
export function createSourceStats(React,channelOf,sourceOf) {
  const h=React.createElement;
  const names={hh:"hh.ru",messengers:"соцсетей",offline:"офлайн-хантинга",other:"других источников",dodo:"анкет Додо"};
  const vacancies={"140047819":"HR-тренер","139549290":"Менеджер смены","139549308":"Пиццамейкер"};
  return function SourceStats({records,channel,month,role,error}) {
    const [from,setFrom]=React.useState(""), [to,setTo]=React.useState("");
    const first=month+"-01", last=new Date(Date.UTC(+month.slice(0,4),+month.slice(5),0)).toISOString().slice(0,10);
    const hh=channel==="hh"?records.filter(r=>r.kind==="hhFunnelStats"&&r.data.month===month).map(r=>r.data):[];
    const latest=hh.flatMap(r=>Object.keys(r.days)).sort().at(-1);
    const start=from||latest||first, end=to||start;
    const inside=v=>{const day=dayOf(v);return day>=start&&day<=end;};
    const removed=new Set(records.find(r=>r.id==="settings")?.data?.removedCandidateIds||[]);
    const cards=records.filter(r=>r.kind==="candidate"&&!removed.has(r.id)).map(r=>r.data).filter(c=>channelOf(sourceOf(c),records)===channel&&(role==="all"||role===c.role));
    const leads=cards.filter(c=>inside(c.lead?.firstResponseAt||c.createdAt));
    const bySource=new Map();
    for(const c of leads){const s=sourceOf(c)||"Источник не указан";bySource.set(s,(bySource.get(s)||0)+1);}
    const metrics=[["Новые лиды по учёту",leads.length],["Назначенные встречи на даты периода",cards.filter(c=>inside(c.meeting)).length],["Начало работы по дате в карточке",cards.filter(c=>inside(c.startDate)).length]];
    if(channel==="dodo"){
      const forms=records.filter(r=>r.kind==="dodo_response"&&inside(r.data.date));
      metrics.push(["Импортировано анкет за период · все роли",forms.length]);
    }
    const campaigns=records.filter(r=>r.kind==="campaign"&&r.data.month===month&&channelOf(r.data.source,records)===channel).map(r=>r.data);
    const fullMonth=start===first&&end===last;
    if(fullMonth){
      const expenses=completeSum(campaigns,"spent"), views=completeSum(campaigns,"views");
      metrics.push(["Размещения в учёте · все роли",campaigns.length],["Расход по размещениям · все роли",expenses===null?"Нет данных":cash.format(expenses)]);
      if(channel!=="hh"&&channel!=="dodo"&&channel!=="offline")metrics.push(["Просмотры по размещениям · все роли",views??"Нет данных"]);
    }
    const table=(rows)=>h("table",null,h("tbody",null,rows.map(([label,value])=>h("tr",{key:label},h("th",{scope:"row",style:{textAlign:"left"}},label),h("td",{style:{textAlign:"right"}},value)))));
    const inclusiveDays=(Date.parse(end)-Date.parse(start))/86400000+1;
    function hhData(){
      return h("div",null,h("strong",null,"Просмотры и отклики по API hh.ru"),Object.entries(vacancies).map(([id,title])=>{
        const record=hh.find(x=>x.vacancyId===id);
        const rows=Object.entries(record?.days||{}).filter(([day])=>inside(day)).map(([,v])=>v);
        if(rows.length!==inclusiveDays)return h("p",{key:id},title+" · "+(rows.length?"есть данные за "+rows.length+" из "+inclusiveDays+" дней":"нет данных за период"));
        return h("div",{key:id},h("b",null,title),table([["Просмотры",completeSum(rows,"views")??"Нет данных"],["Отклики",completeSum(rows,"responses")??"Нет данных"]]));
      }));
    }
    return h("details",{className:"channel-tools"},h("summary",null,"Статистика "+names[channel]),
      h("label",null,"С ",h("input",{type:"date",min:first,max:last,value:start,onChange:e=>{const v=e.target.value;if(v>=first&&v<=last){setFrom(v);setTo(v);}}})),
      h("label",null," По ",h("input",{type:"date",min:start,max:last,value:end,onChange:e=>{const v=e.target.value;if(v>=start&&v<=last)setTo(v);}})),
      h("button",{type:"button",className:"text-btn",onClick:()=>{setFrom(first);setTo(last);}},"За весь месяц"),
      channel==="hh"&&hhData(),table(metrics),
      bySource.size>0&&channel!=="hh"&&channel!=="dodo"&&h("div",null,h("strong",null,"Откуда пришли лиды"),table([...bySource].sort((a,b)=>b[1]-a[1]))),
      !fullMonth&&h("small",null,"Расходы по размещениям доступны за весь месяц."),
      error&&h("p",{role:"status"},error));
  };
}

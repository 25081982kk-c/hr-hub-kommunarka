const columns = [
  ["impressions","Показы"], ["views","Просмотры"], ["contacts","Контакты"],
  ["contactsMessenger","Написали в чат"], ["contactsShowPhone","Посмотрели телефон"],
  ["favorites","В избранное"], ["jobContacts","Целевые отклики на вакансии"],
  ["spending","Расходы на объявления"], ["promoSpending","Из них на продвижение"]
];
const currency = new Intl.NumberFormat("ru-RU",{style:"currency",currency:"RUB"});
const number = new Intl.NumberFormat("ru-RU",{maximumFractionDigits:2});
function summarize(rows, key) {
  if (!rows.length || rows.some(r=>!Number.isFinite(r.metrics?.[key]))) return null;
  return rows.reduce((sum,r)=>sum+r.metrics[key],0);
}
export function createAvitoStats(React) {
  const h=React.createElement;
  return function AvitoStats({records,month,request}) {
    const [fresh,setFresh]=React.useState([]);
    const [error,setError]=React.useState("");
    const [start,setStart]=React.useState("");
    const [end,setEnd]=React.useState("");
    React.useEffect(()=>{
      let alive=true, busy=false;
      async function refresh() {
        if(busy || document.hidden) return;
        busy=true;
        try {
          const response=await request("list");
          if(!Array.isArray(response?.records)) throw Error();
          if(alive){setFresh(response.records.filter(r=>r.kind==="avitoFunnelStats"));setError("");}
        } catch {if(alive)setError("Не удалось обновить отчёт. Следующая проверка пройдёт автоматически.");}
        finally {busy=false;}
      }
      refresh();
      const timer=setInterval(refresh,15*60000);
      document.addEventListener("visibilitychange",refresh);
      return ()=>{alive=false;clearInterval(timer);document.removeEventListener("visibilitychange",refresh);};
    },[request]);
    const days=new Map();
    for(const record of [...records,...fresh]){
      if(record.kind!=="avitoFunnelStats" || !record.data?.date?.startsWith(month+"-")) continue;
      const row=record.data, previous=days.get(row.date);
      if(!previous||row.updated>previous.updated) days.set(row.date,row);
    }
    const dates=[...days.keys()].sort(), from=start||dates.at(-1)||month+"-01", to=end||from;
    const lastDay=new Date(Date.UTC(Number(month.slice(0,4)),Number(month.slice(5)),0)).toISOString().slice(0,10);
    const period=dates.filter(date=>date>=from&&date<=to).map(date=>days.get(date));
    const count=1+(Date.parse(to)-Date.parse(from))/86400000;
    const complete=period.length>0 && period.length===count;
    const spend=summarize(period,"spending"),contacts=summarize(period,"contacts"),views=summarize(period,"views");
    const rows=columns.map(([key,label])=>{
      const value=summarize(period,key);
      return [label,value===null?"Нет данных":key==="spending"||key==="promoSpending"?currency.format(value/100):number.format(value)];
    });
    if(contacts!==null && views>0)rows.push(["Из просмотра в контакт",number.format(100*contacts/views)+" %"]);
    if(spend!==null && contacts>0)rows.push(["Расход на один контакт",currency.format(spend/100/contacts)]);
    return h("details",{className:"channel-tools"},h("summary",null,"Статистика профиля Авито"),
      h("label",null,"С ",h("input",{type:"date",min:month+"-01",max:lastDay,value:from,onChange:e=>{const value=e.target.value;if(value>=month+"-01"&&value<=lastDay){setStart(value);setEnd(value);}}})),
      h("label",null," По ",h("input",{type:"date",min:from,max:lastDay,value:to,onChange:e=>{if(e.target.value>=from&&e.target.value<=lastDay)setEnd(e.target.value);}})),
      complete?h("table",null,h("tbody",null,rows.map(([label,value])=>h("tr",{key:label},h("th",{scope:"row",style:{textAlign:"left"}},label),h("td",{style:{textAlign:"right",whiteSpace:"nowrap"}},value))))):h("p",{role:"status"},period.length?"Данные есть за "+period.length+" из "+count+" дней. Итог появится после загрузки всего периода.":"За выбранные даты статистика пока не получена."),
      period.length>0 && h("small",null,"Обновлено: "+new Intl.DateTimeFormat("ru-RU",{timeZone:"Europe/Moscow",dateStyle:"short",timeStyle:"short"}).format(new Date(period.map(r=>r.updated).sort().at(-1)))+" МСК"),
      error&&h("p",{role:"status"},error));
  };
}

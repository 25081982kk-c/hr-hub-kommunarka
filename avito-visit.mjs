const days = ["воскресенье","понедельник","вторник","среду","четверг","пятницу","субботу"];
const dayMs=86400000;
const meetingWords=/собеседован|встреч|интервью|записать вас|записываю вас|жд[её]м вас|будет ждать/i;
const bookedWords=/жд[её]м вас|вас (?:будет ждать|жд[её]т|ждут)|записал[аи]? вас|записываю вас|встреча (?:назначена|подтверждена)|договорились/i;
const change=/отмен[аяи]|перенес|перенос|не (?:приду|подойду|смогу|получится)|не успе|не актуаль|неактуаль|отказываюсь|встреча состоялась|уже (?:приш[её]л|пришла|на месте)|не приш[её]л|не пришла/i;
function slotFrom(text,at) {
  const clock=[...text.matchAll(/(?:^|[^\d])([01]?\d|2[0-3]):([0-5]\d)(?!\d)/g)];
  if (!Number(at) || clock.length!==1) return null;
  const dayStart=Math.floor((Number(at)*1000+10800000)/dayMs)*dayMs;
  const on=new Date(dayStart);
  const explicit=text.match(/(?:^|\D)([0-3]?\d)[./]([01]?\d)(?:[./](20\d\d))?(?![\d./])/);
  if (explicit) {
    const year=Number(explicit[3]||on.getUTCFullYear());
    on.setUTCFullYear(year,Number(explicit[2])-1,Number(explicit[1]));
    if (on.getUTCDate()!==Number(explicit[1]) || on.getUTCMonth()!==Number(explicit[2])-1) return null;
  } else {
    const mentions=text.match(/послезавтра|завтра|сегодня|воскресенье|понедельник|вторник|среду|четверг|пятницу|субботу/g)||[];
    if (mentions.length!==1 || /следующ.{0,8}недел/.test(text)) return null;
    const day=mentions[0];
    const distance=day==="послезавтра"?2:day==="завтра"?1:day==="сегодня"?0:(days.indexOf(day)-on.getUTCDay()+7)%7;
    on.setUTCDate(on.getUTCDate()+distance);
  }
  const date=on.toISOString().slice(0,10),time=clock[0][1].padStart(2,"0")+":"+clock[0][2];
  return {date,time,starts:Date.parse(date+"T"+time+":00+03:00")};
}
export function confirmedVisit(messages,acknowledgement,now=Date.now()){
  let offered=null,confirmed=null,reminded=false;
  for (const m of messages) {
    if (m.type!=="text") continue;
    const text=String(m.text||"").toLowerCase();
    if (change.test(text)) {offered=null;confirmed=null;reminded=false;continue;}
    if (m.direction==="out") {
      if (confirmed && /напомина[ею]|напоминание/.test(text)) {reminded=true;continue;}
      if (!meetingWords.test(text)) continue;
      const slot=slotFrom(text,m.at);
      if (slot) {
        offered=slot;
        confirmed=bookedWords.test(text) && !text.includes("?") ? slot : null;
        reminded=false;
      } else if (offered && bookedWords.test(text) && !text.includes("?") && !/\d{1,2}:\d{2}|завтра|сегодня|суббот|воскресен|понедельник|вторник|среду|четверг|пятниц/.test(text)) confirmed=offered;
      else if (/\d{1,2}:\d{2}/.test(text)) {offered=null;confirmed=null;}
    } else if(offered && acknowledgement(text) && /да|удобно|подходит|приду|буду|подойду|хорошо|договорились/i.test(text)) confirmed=offered;
  }
  if (!confirmed || confirmed.starts<=now) return null;
  const label=new Intl.DateTimeFormat("ru-RU",{day:"numeric",month:"long",timeZone:"Europe/Moscow"}).format(confirmed.starts);
  return {...confirmed,reminded,label:label+" в "+confirmed.time};
}
export async function visitTaskId(chat) {
  const digest=new Uint8Array(await crypto.subtle.digest("SHA-256",new TextEncoder().encode("avito-interview:"+chat)));
  const hex=Array.from(digest.slice(0,16),x=>x.toString(16).padStart(2,"0")).join("");
  return "owner_task_"+[hex.slice(0,8),hex.slice(8,12),hex.slice(12,16),hex.slice(16,20),hex.slice(20)].join("-");
}

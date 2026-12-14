// Evidence comes only from candidate messages. Age is displayed separately in the header.
const topics = [
  ["return", /много лет прошло|давно не работал|после (?:долгого )?перерыва|большой перерыв|последний раз .{0,36}лет назад|\d+ (?:года?|лет) не работал/,
    "После перерыва могут заинтересовать понятные правила работы. Покажите на примере, как команда помогает освоиться."],
  ["pay", /зарплат|заработ|оплат|ставк[ауеи]|на руки|выплат|сколько (?:плат|получ|выход)|доход|оклад|преми|рублей|₽/,
    "Сначала покажите расчёт за смену по подтверждённой ставке."],
  ["study", /учусь|после пар|после занятий|после школы|совмещ\S* с учебой|расписани\S* занятий/,
    "Сверьте смены с расписанием занятий. Расскажите, как коллеги помогают освоить работу."],
  ["schedule", /какие смены|смены по|вечерние смены|только вечером|график|подработ|совмещ|расписани|выходны|будн[ия]|по вечерам|могу (?:только )?(?:после|до|с) \d|\d\s*[/хx]\s*\d/,
    "Сначала обсудите подходящие смены. Предлагайте только доступные часы."],
  ["growth", /карьер|повышени|вырасти|развива|перспектив|рост[а]? (?:в |до )|стать (?:старш|менедж|управляющ)/,
    "Может заинтересовать возможность освоить несколько задач. Покажите, чему учатся на смене."],
  ["team", /в команде|коллектив|атмосфер|команд[аеуыой]|коллег|общени|общаться|люблю людей|с людьми/,
    "Покажите, как устроена взаимопомощь в команде, на примере обычной смены."],
  ["tasks", /обязанност|что (?:нужно |надо )?делать|чем предстоит|входит в работу|убира(?:ть|ться)|мыть|уборк|понятн\S* (?:правила|стандарты)/,
    "Объясните, какие задачи входят в смену и как их распределяют между коллегами."],
  ["training", /научат|обучат|обучаете|покажут|обучени|обучают|научите|стажиров|наставник|без опыта|опыта (?:пока )?нет|нет опыта|впервые|первая работа|не работал[аи]? (?:раньше |никогда )?в общепит/,
    "Может быть важен спокойный старт. Приведите пример задачи, которую новичок разбирает с коллегой."],
  ["opening", /нов\S* пиццери|открыти[еяю]|с открытия/,
    "Кандидат упомянул открытие. Уточните, к какой пиццерии относится вакансия."],
  ["commute", /добират|дорог[ауе]|пешком|живу рядом|далеко|близко к дому|как доехать|от метро|рядом с домом/,
    "Предложите сверить время в пути с началом и окончанием смены."],
  ["experience", /(?:работаю|работал[аи]?|трудил[ас]ь?|опыт).{0,45}(?:общепит|кухн|касс|ресторан|пиццери|кафе|барист|официант|гостями|продавц|продавец|доставк|курьер|повар)|опыт работы (?:был|есть)/,
    "Свяжите прошлый опыт с конкретной задачей в пиццерии и покажите, как работает команда."]
];

function evidence(incoming) {
  const facts=[];
  for (const [i,text] of incoming.entries()) {
    const line=text.toLowerCase().replace(/ё/g,"е").replace(/\s+/g," ")
      .replace(/(?:не важ\S*|не интерес\S*|не нужен|не ищу) (?:мне )?(?:график|подработ\S*|зарплат\S*|рост|карьер\S*)/g,"")
      .replace(/(?:график|зарплата|оплата|доход|рост) (?:мне )?не важ\S*/g,"");
    for (const [key,pattern,why] of topics) {
      if (!pattern.test(line)) continue;
      if (key==="experience" && /нет опыта|без опыта|не работал|опыта нет/.test(line)) continue;
      const score=i*3+(/\?|важн|интересу|хочу|главное/.test(line)?4:0)+(key==="return"?2:0);
      facts.push({key,why,text,score,i});
    }
  }
  return facts.sort((a,b)=>b.score-a.score);
}

function address(name,text) {
  const parts=String(name||"").split(/[,·]/)[0].trim().split(/\s+/);
  const first=parts[0];
  const generic=/^(?:Авито|Пользователь|Кандидат|Резюме|Работа|Профиль|Соискатель|Имя|Гость|Неизвестный|Компания|Частное)$/i;
  const usable=parts.length<=2 && parts.every(word=>/^[А-ЯЁ][а-яё]{1,20}$/.test(word)) &&
    !generic.test(first) && !(parts.length===2 && /(?:ов|ев|ова|ева|ский|ская|енко)$/i.test(first));
  return usable ? first+", "+text[0].toLowerCase()+text.slice(1) : text;
}

function excerpt(text) {
  const plain=text.replace(/https?:\/\/\S+|\S+@\S+|(?:\+?\d[\s().-]*){7,}/gi,"…").replace(/\s+/g," ").trim();
  return plain.length>125 ? plain.slice(0,122)+"…" : plain;
}

export function isOpening(title) {
  return /(?:в |наша |открываем )нов(?:ая|ую|ой) пиццери|новая пиццери|на открытие|открытие (?:новой )?пиццерии/i.test(title||"");
}

export function interestAdvice({name,title},messages,opening) {
  const lines=messages.filter(m=>m.direction==="in" && m.type==="text" && m.text?.trim()).map(m=>m.text.trim());
  if (!lines.length) return null;
  const facts=evidence(lines);
  const since=messages.findLastIndex(m=>m.direction==="out")+1;
  const fresh=messages.slice(since).filter(m=>m.direction==="in" && m.type==="text" && m.text?.trim()).map(m=>m.text.trim());
  const current=facts.filter(f=>f.i>=lines.length-fresh.length);
  const questions=fresh.filter(t=>/\?|сколько |можно ли|какие |какой |когда |подскажите|интересует|хочу узнать|расскажите/i.test(t));
  const asked=current.filter(f=>questions.includes(f.text));
  const background=facts.filter(f=>["experience","return","training"].includes(f.key));
  const previous=background.find(f=>f.key==="experience" && !/нужен ли|нужно ли|требуется ли|какой нужен|обязателен|нужен опыт/i.test(f.text));
  const breakInfo=background.find(f=>f.key==="return");
  const novice=background.find(f=>f.key==="training" && !background.some(b=>b.i===f.i && b.key==="return") && /без опыта|нет опыта|опыта (?:пока )?нет|не работал|первая работа|впервые/i.test(f.text));
  const experienced=previous && (!novice || novice.i<previous.i);
  const experience=experienced?previous:novice||breakInfo;
  const best=asked[0]||current[0]||facts.find(f=>!f.text.includes("?") || f===experience);
  const key=best?.key;
  const experienceText=[experience?.text,breakInfo?.text].filter(Boolean).join(" ");
  const reported=experienced && /касс/i.test(experienceText)?"на кассе":
    experienced && /продав/i.test(experienceText)?"в продажах":
    experienced && /официант|гостями|барист/i.test(experienceText)?"в общении с гостями":
    experienced && /кухн|повар/i.test(experienceText)?"на кухне":
    experienced && /доставк|курьер/i.test(experienceText)?"в доставке":
    experienced && /общепит|кафе|ресторан|пиццери/i.test(experienceText)?"в общепите":"";
  const priority=[...new Set(asked.map(f=>f.key))];
  const active=fresh.join(" ");
  const limited=/только|могу|смогу|удобно|свобод[еан]|учусь|занятия/i.test(active);
  const time=limited && active.match(/(?:после|до|с)\s+(?:[01]?\d|2[0-3])(?::[0-5]\d)?(?![\d:])(?:\s+до\s+(?:[01]?\d|2[0-3])(?::[0-5]\d)?(?![\d:]))?(?!\s*(?:тыс|руб|₽|лет|год|км|минут))/i)?.[0];
  const out=messages.filter(m=>m.direction==="out").map(m=>m.text).join(" ");
  const role=title||"";
  const cashier=/кассир|на кассе|на кассу/i.test(role)|| !/повар|пиццамейкер|курьер|менеджер/i.test(role) && /обязанности кассира|работа на кассе/i.test(out);
  const kitchen=/пиццамейкер|кухн|повар/i.test(role);
  const courier=/курьер/i.test(role);
  const manager=/менеджер|управляющ/i.test(role);
  const station=cashier?"на кассе":kitchen?"на кухне":courier?"на доставке":"в пиццерии";
  const task=cashier?"как принять заказ, провести оплату и передать заказ гостю":
    kitchen?"как подготовить ингредиенты и собрать пиццу по рецепту":
    courier?"как забрать заказ, проверить комплектность и передать его гостю":
    manager?"как распределить задачи в команде и организовать работу в часы пик":
    "как подготовить рабочее место и в каком порядке выполнять задачи на смене";
  const team=cashier?"Пока вы общаетесь с гостями, коллеги на кухне готовят заказы. Когда у кассы очередь, коллеги помогают с выдачей.":
    kitchen?"Один готовит тесто, другой выкладывает начинку, третий следит за выпечкой. В часы пик коллеги подхватывают задачи друг друга.":
    courier?"Вы на связи с командой пиццерии, и если с заказом возникает вопрос, его можно решить вместе.":
    "На смене у каждого своя задача, а когда заказов много, коллеги помогают друг другу.";
  const start=opening?"Мы собираем команду в новую пиццерию в Коммунарке. Можно прийти к самому открытию и осваиваться вместе с коллегами. ":"";
  const past=reported?"Ваш опыт "+reported+" пригодится"+(breakInfo?" и после перерыва":"")+". ":experienced?"Ваш прошлый опыт пригодится. ":"";
  const lead= past || (novice?"Начать можно с простых задач. ":"");
  const standards="У нас понятные стандарты. "+(manager?"В них описано, ":"На первых сменах коллеги покажут, ")+task+".";
  const question="Рассказать, как проходит первая смена "+station+"?";
  const variants={
    standards:lead+(opening?"Сейчас мы собираем команду в новую пиццерию в Коммунарке, так что осваиваться будете вместе с коллегами. ":"")+standards+" "+question,
    team:lead+team+" "+(opening?"Сейчас мы как раз набираем команду в новую пиццерию в Коммунарке. ":"")+"Хотите познакомиться с командой и посмотреть, как проходит смена?",
    opening:start+lead+standards+" "+question
  };
  const practical={
    pay:"Могу показать, как складывается оплата за смену и за месяц. За какой период вам удобнее сравнить доход?",
    study:"Давайте сверим график смен с вашими занятиями, чтобы понять, получится ли их совместить.",
    schedule:"Давайте сверим удобное для вас время с доступными сменами.",
    commute:"Предлагаю сверить время начала и окончания смен с вашей дорогой до пиццерии и обратно.",
    growth:"На смене можно освоить сразу несколько навыков. Коллеги покажут, "+task+". Рассказать, как проходит обучение?"
  };
  const labels={standards:"Понятные стандарты",team:"Коллектив",opening:"Новая пиццерия",pay:"Доход",study:"Учёба и работа",schedule:"График",commute:"Дорога",growth:"Развитие"};
  if (time && (key==="schedule" || key==="study")) practical[key]="Давайте проверим, есть ли смены "+time+" в удобные для вас дни.";
  const openingLine=opening?"Мы собираем команду в новую пиццерию в Коммунарке. ":"";
  if (practical[key]) variants[key]=practical[key]+(key==="pay"?"":" "+openingLine+lead);
  const hints=[];
  if (priority.includes("training") && /без опыта|можно ли|обязателен ли|нужен ли/i.test(active))
    hints.push("[Уточните, требуется ли опыт по этой вакансии.]");
  if (priority.includes("pay")) hints.push("Оплата — [ставка, условия и сумма за смену].");
  if (priority.includes("schedule") || priority.includes("study")) hints.push("По графику сейчас доступны [подтверждённые дни и часы].");
  if (priority.includes("commute") || /адрес|где находитесь|куда ехать/i.test(active)) hints.push("Адрес пиццерии — [подтверждённый адрес вакансии].");
  if (priority.includes("tasks") && /убор|убира|мыть/i.test(active)) hints.push("По уборке — [уточните обязанности и как они распределяются на смене].");
  if (priority.includes("opening") && !opening) hints.push("По открытию — [уточните, о какой пиццерии идёт речь и дату открытия].");
  if (priority.includes("growth")) hints.push("По развитию — [уточните возможный следующий шаг по этой вакансии].");
  if (/сколько длится|срок|как долго|оплачива|со скольки|оформлен|официально|документ|питани|развоз|штраф|медкниж|какого числа|в какое время/i.test(active))
    hints.push("[Дополните ответ проверенными условиями по вопросу кандидата.]");
  const pitch=priority.includes("team")?team:priority.includes("training")||priority.includes("tasks")?standards:
    hints.length && (experience || opening)?"":experience?standards:team;
  const questionText=questions.map(excerpt).join(" · ");
  const seenPitch=out.includes(pitch);
  const personal=past && !out.includes(past.trim())?past:"";
  const benefits=opening && !out.includes(openingLine.trim())?openingLine:"";
  const motivation=personal+benefits+(seenPitch?"":pitch);
  const shortOffer=motivation.trim() || (out.includes(team)?"":team);
  const unknown=questions.some(q=>!asked.some(f=>f.text===q) && !/адрес|где находитесь|куда ехать/i.test(q));
  if (unknown && hints.length && !hints.some(h=>h.startsWith("[Дополните"))) hints.push("[Ответьте также на оставшийся вопрос кандидата.]");
  const answer=questions.length && (!unknown || hints.length) && (hints.length || priority.some(k=>["team","training","tasks","opening"].includes(k))) && (hints.length || motivation)
    ? address(name,[...hints,shortOffer].filter(Boolean).join(" ").trim()) : "";
  const history=experience && experience.text!==best?.text && !questions.includes(experience.text)?excerpt(experience.text):"";
  const summary={history,questionText,answer,quote:best && !questions.includes(best.text)?excerpt(best.text):"",
    why:best?.why||"Кандидат пока не назвал приоритеты. Спросите, что для него важно в работе."};
  if (!best && !questions.length) variants.discover="Что вам сейчас важнее при выборе работы — удобные смены, доход, коллектив или что-то другое?";
  labels.discover="Уточнить интересы";
  const preferred=variants.discover?"discover":practical[key]?key:key==="team"?"team":opening && !["return","tasks","training"].includes(key)?"opening":"standards";
  const choices=[...new Set([preferred,"standards","team",...(opening?["opening"]:[])])].map(id=>({id,label:labels[id],draft:address(name,variants[id].trim())}))
    .filter(v=>!out.toLowerCase().includes(v.draft.toLowerCase()));
  if (!choices.length) return null;
  return {...summary,choices};
}

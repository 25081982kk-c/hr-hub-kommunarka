import {confirmedVisit} from "./avito-visit.mjs";
import {profileTitle} from "./profile-age.mjs";
import {interestAdvice,isOpening} from "./avito-interest.mjs?v=1";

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

const stopFollowUp = /не актуаль|неактуаль|не интересует|не пишите|отказываюсь|наш(?:[её]л|ла|ли) (?:другую )?работу|спасибо[, ]+пока нет|уже устроил|спасибо за подтверждение|до встречи|собеседование состоялось|вакансия закрыта|больше не рассматрива|вернусь с ответом|напишу сам|свяжусь сам/i;
const alreadyReminded = /вы ещё рассматриваете|напомина|вам (?:ещ[её]|вс[её] ещё) (?:актуаль|удобно|интересно)|вакансия актуальна для вас|если вы ещё рассматриваете|удобно познакомиться с Ольгой/i;

export function overdue(message, now = Date.now()) {
  return message?.direction === "out" && message.type === "text" && Number(message.at) > 0 &&
    now - Number(message.at)*1000 > 72*3600000 && !stopFollowUp.test(message.text) &&
    !alreadyReminded.test(message.text);
}

function followUp(row, history) {
  if (!history.length || history.some(m=>stopFollowUp.test(m.text))) return null;
  const lastIncoming=history.findLastIndex(m=>m.direction==="in" && m.type!=="system");
  if (history.slice(lastIncoming+1).some(m=>m.direction==="out" && alreadyReminded.test(m.text))) return null;
  if (/метро|проживаете|где жив[её]те/i.test(history.at(-1).text))
    return {note:"Три дня без ответа о дороге. Одно напоминание.",text:"Здравствуйте! Вы ещё рассматриваете работу в Коммунарке? Наша пиццерия на ул. Александры Монаховой, 21, стр. 1. Вам удобно добираться до нас?"};
  if (!/встреч|собеседован|подойти/i.test(history.at(-1).text))
    return {note:"Больше трёх дней без ответа",text:"Здравствуйте! Вы ещё рассматриваете работу в нашей пиццерии в Коммунарке? Если остались вопросы, могу ответить здесь."};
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
  if (message.type === "system") return {note:"Проверьте отклик перед ответом."};
  if (message.direction === "out") return {note:"Последнее сообщение отправили вы. Сейчас можно дождаться ответа кандидата."};
  if (message.direction !== "in" || !message.text) return {note:"Посмотрите сообщение кандидата и выберите подходящий шаблон."};
  const text = message.text.toLowerCase();
  if (/неактуаль|не актуаль|не интересно|не интересует|наш(?:[её]л|ла|ли) работу|отказываюсь/.test(text)) return {key:"decline"};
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

  if (/встреч|собеседован|подойти/i.test(previous?.text||"") && /(?:приду|подойду|подтверждаю|буду на собеседовании)/.test(text) && !/[?]|не (?:приду|подойду|буду|подтверждаю)/.test(text)) return {key:"confirm",note:"Сверьте согласованные дату и время в переписке."};
  if (/^(да|да, удобно|хорошо|согласен|согласна|подходит)[.! ]*$/.test(text.trim()) && previous?.direction==="out" && /собеседован|встреч|подойти/.test(previous.text?.toLowerCase()||"")) {
    return {key:"time",note:"Кандидат согласен. Проверьте, выбраны ли день и время встречи."};
  }
  if (/собеседован|встрет|готов.{0,8}подойти/.test(text)) return {key:"time"};
  return {note:"Выберите шаблон под вопрос кандидата или напишите свой ответ."};
}

const noContact = /прошу (?:больше )?(?:мне )?не писать|больше (?:мне )?не пишите|не пишите|не звоните и не пишите|не связывайтесь|удалите мой номер|не беспокойте|не надо (?:мне )?писать/i;
const refusal = /не ?актуаль|не ?интересно|не интересует|наш(?:[её]л|ла|ли) (?:другую )?работу|отказываюсь|уже устроил|не рассматриваю|передумал/i;
const needsInput = /\[[^\]]*\]/;
export function incompleteReply(text) {
  return needsInput.test(text);
}

function isShiftManager(row) {
  // HH applicants can have a different desired position in their CV.
  if (row.vacancyId != null && ["139549290","139549308","140047819"].includes(String(row.vacancyId)))
    return String(row.vacancyId) === "139549290";
  return /менеджер(?:а)?[\s-]+смен[ыа]|сменн(?:ый|ого) менеджер|shift manager/iu.test(row.vacancy || row.title || "");
}

function managerQuestions(row, answers, first, avitoInbox=false) {
  const profile = [row.coverLetter, row.employment, row.employmentType, row.schedule]
    .filter(s => typeof s === "string").join(" ").toLowerCase();
  const info = (profile + " " + answers).toLowerCase();
  const area = String(row.residence || "").trim().toLowerCase();
  const nearby = /коммунарк|рядом|пешком/.test(area) ||
    /(?:живу|проживаю|нахожусь|дом|от меня).{0,18}(?:коммунарк|рядом)|(?:^|\s)рядом(?:$|[!. ,])|^коммунарка[.! ]*$|пешком|(?:\d+\s*мин|(?:дорог|добира|в пути|ехать|до вас).{0,22}\d+\s*час|полчаса|полтора часа|час езды)|(?:дорог|добира|до вас|в пути).{0,30}час/.test(info.trim());
  if (/только (?:подработ|непол|частичн|по выходным)|(?:полная занятость|полный день|полный график).{0,12}не подхо|не (?:могу|готов[аы]?|рассматриваю).{0,18}полн(?:ую|ый)|неполн(?:ая|ую) занятость/.test(info))
    return avitoInbox ? {directReply:true,note:"Сверьте условия с Кристиной.",text:"Спасибо, что уточнили график. Я сверю его с потребностями пиццерии и напишу вам здесь."} : {note:"Кандидат указал ограничение по занятости. Уточните условия у Кристины.",stop:true};
  const full = /(?:^|[^\p{L}])полн(?:ая|ую|ой|ый|ого|ом)\s+(?:занятост|(?:рабочий )?день|график|ставк)|(?:^|[^\d])(?:5|2)\s*[/хx]\s*2(?!\d)|пятиднев|пять (?:рабочих )?дней/u.test(info) &&
    !/подработ|частичн|совмещ|неполн|не подходит/.test(info);
  const questions = [];
  if (!nearby) questions.push("Сколько времени у вас займёт дорога до пиццерии в Коммунарке?");
  if (!full) questions.push("Подходит ли вам полная занятость?");
  if (!questions.length) return first
    ? {note:"Дорога и полная занятость уже указаны. Проверьте анкету перед ответом.",...(avitoInbox ? {text:"Здравствуйте! Спасибо за отклик. Расскажите, пожалуйста, какой у вас опыт руководства сменой?"} : {})}
    : {note:"Дорога и занятость уже уточнены.",text:"Спасибо за ответы! Мы их рассмотрим и сообщим вам наше решение."};
  const intro = first ? "Здравствуйте! Спасибо за отклик на вакансию менеджера смены в «Додо Пицце»." : "Спасибо за ответ!";
  return {note:"Менеджер смены · "+(questions.length===2?"дорога и полная занятость":full?"дорога":"полная занятость"),text:[intro,...questions].join(" ")};
}

function firstQuestions(row, answers, first) {
  if (isShiftManager(row)) return managerQuestions(row, answers, first);
  const role = row.vacancy || row.title || "";
  const trainer = /тренер|hr|эйчар|персонал/i.test(role);
  const manager = /менеджер|управляющ/i.test(role);
  const courier = /курьер/i.test(role);
  const questions = [];
  if (!row.residence && !/живу|проживаю|рядом|минут|пешком|дорог[аи]|метро|коммунарка|в коммунарке|потапово|ольховая/.test(answers))
    questions.push("Сколько времени у вас займёт дорога до пиццерии в Коммунарке?");
  if (!/график|будн|выходн|суббот|воскресен|смен[уы]|вечер|утром|\d\s*[\/х]ч?\s*\d|с \d+ до/.test(answers))
    questions.push(trainer || manager ? "Сможете выходить в пиццерию по субботам или воскресеньям?" : "В какие дни и часы вам удобно работать?");
  if (trainer && !/обучал|обучен|наставник|стаж[её]р/.test(answers))
    questions.push("Как вы обычно помогаете новичку освоиться в первые смены?");
  if (manager && !/руковод|управля|команд|опыт/.test(answers))
    questions.push("Расскажите, пожалуйста, за какую команду вы отвечали в смене?");
  if (courier && !/пеш|авто|велосипед|машин/.test(answers))
    questions.push("Как вы планируете доставлять заказы — пешком, на велосипеде или на машине?");
  const focus = trainer ? "В этой роли важно помогать стажёрам прямо на смене." :
    manager ? "В центре этой роли — организация смены и поддержка команды." :
    /пиццамейкер|повар/i.test(role) ? "Можем рассказать, как проходит первая смена на кухне." : "";
  const intro = first ? "Здравствуйте! Спасибо за отклик"+(role ? " на вакансию «"+role+"»" : "")+" в «Додо Пицце» в Коммунарке."+(focus?" "+focus:"") : "Спасибо за подробности!";
  if (!questions.length) return {note:"Ответы уже есть. Сверьте их с условиями вакансии.",text:"Спасибо за ответы! Мы их рассмотрим и сообщим вам наше решение в этом чате."};
  return {note:first?"Первый контакт · уточнить условия":"Уточнить то, чего пока нет в ответах",
    text:intro+" "+questions.slice(0,2).join(" ")+" После этого мы рассмотрим ваши ответы и сообщим решение."};
}

function isServiceEvent(message) {
  return message.type === "system" ||
    /^\s*(?:\[системное сообщение\]|сообщение не поддерживается|вот (?:его|её|ее) резюме)/i.test(message.text);
}

function normalized(text) {
  return text.toLowerCase().replace(/[^\p{L}\p{N}]+/gu," ").trim();
}

function acknowledgement(text) {
  if (text.includes("?")) return false;
  const words = normalized(text);
  if (!words) return /[🙏👍👌🤝❤️]/u.test(text);
  return !words.replace(/(?:^| )(?:огромное спасибо|большое спасибо|спасибо большое|спасибо|благодарю|отлично|договорились|вс[её] понятно|понятно|понял[аи]?|принято|хорошо|до встречи|да|удобно|окей|ок|подходит|приду|буду|подойду|подтверждаю|вам|взаимно)(?= |$)/gu,"").trim();
}

const timeOfDay = /(?:^|\s)(?:[01]?\d|2[0-3])[:.][0-5]\d(?!\d)|(?:^|\s)(?:к|в)\s+\d{1,2}(?!\d)/i;
const meetingTopic = /собеседован|встреч|удобно (?:будет )?подойти|сможете подойти|жд[её]м вас|вас (?:будет )?жд/i;

function meetingContext(messages) {
  let state = "";
  for (const message of messages) {
    if (message.type !== "text") continue;
    const text = message.text || "";
    if (/отменя|отменили|не приду|не смогу прийти|перенес[её]м|перенести|встреча состоялась|после собеседования|выйти на смену/i.test(text)) {
      state = "";
      continue;
    }
    if (message.direction === "out") {
      if (/желаю удачи на собеседовании|подтверждаю встречу|встреча назначена|вас (?:будет )?жд(?:[её]т|ут)|жд[её]м вас (?:в|на|завтра|сегодня)/i.test(text) && !text.includes("?")) {
        state = "booked";
      } else if (meetingTopic.test(text) && timeOfDay.test(text)) {
        state = text.includes("?") || /удобно|сможете/i.test(text) ? "offered" : "booked";
      }
    } else if (state === "offered" && acknowledgement(text) && /да|удобно|подходит|буду|приду|подойду|подтверждаю|договорились/i.test(text)) {
      state = "accepted";
    }
  }
  return state;
}

function waitingForCandidate(text) {
  if (/метро|проживаете|где жив[её]те|каком районе/i.test(text))
    return "Уже спросили, где живёт кандидат. Дождитесь ответа о районе или метро.";
  if (/график|дни и часы|по выходным/i.test(text))
    return "Вопрос о графике уже задан. Дождитесь ответа кандидата.";
  if (meetingTopic.test(text)) return "Встречу уже предложили. Ждём ответа кандидата.";
  return "Последнее сообщение от вас. Дождитесь ответа.";
}

export function avitoQuestions(row, answers, first, avitoInbox=false) {
  if (isShiftManager(row)) return managerQuestions(row, answers, first, avitoInbox);
  const questions = [];
  const location = row.residence || /живу |проживаю |район |метро |коммунарк|потапово|ольховая|рядом|пешком|до вас|минут/.test(answers);
  const partTime = /подработ|совмещ|неполный день/.test(answers) && !/не (?:ищу )?подработ/.test(answers);
  const fullTime = /постоянн|полную занятость|полный день/.test(answers);
  const fiveDays = /(?:5|пять)\s*(?:рабочих )?(?:дн|[\/х]2)|пятиднев/.test(answers);
  const days = /будн|выходн|суббот|воскресен|понедельник|вторник|сред[уа]|четверг|пятниц|ежедневно|каждый день/.test(answers);
  const hours = /вечер|утр[оа]|после \d|с \d|\d+:\d+|\d+\s*час/.test(answers);
  if (!location) questions.push("В каком районе вы живёте или какое метро к вам ближе?");
  else if (!/коммунарк|рядом|пешком|минут|до вас|дорога.{0,15}час/.test(answers+" "+(row.residence||"").toLowerCase()))
    questions.push("Сколько времени займёт дорога до пиццерии в Коммунарке?");
  if (partTime) {
    if (!days || !hours) questions.push(days ? "В какие часы вы можете работать?" : hours ? "В какие дни вы можете работать?" : "В какие дни и часы вам удобно работать?");
  } else if (!fiveDays) {
    questions.push(fullTime ? "Вам подходит работа пять дней в неделю?" : "Вы ищете подработку или постоянную работу пять дней в неделю?");
  }
  if (!questions.length) return {note:"Сверьте дорогу и занятость с условиями вакансии.",text:"Спасибо за ответы! Мы их рассмотрим и сообщим вам наше решение."};
  const intro = first ? "Здравствуйте! Спасибо за отклик в «Додо Пиццу» в Коммунарке. Всему научим!" : "Спасибо за ответ!";
  return {note:"Уточнить условия работы",text:[intro,...questions].join(" ")};
}

function promisedContact(messages) {
  const index = messages.findLastIndex(m => m.direction === "out" && m.type === "text");
  if (index < 0) return null;
  const promise = messages[index];
  const text = (promise.text || "").toLowerCase();
  if (!/(?:свяж(?:усь|емся)|верн(?:усь|[её]мся) (?:к вам|с ответом)|(?:пере|по)звон(?:ю|им)|напиш(?:у|ем)|(?:дам|дадим) ответ|сообщ(?:у|им) (?:вам|результат))/.test(text)) return null;
  if (/не (?:свяж|верн|напиш|позвон|перезвон|сообщ)|вакансия закрыта|набор закрыт/.test(text)) return null;
  if (messages.slice(index+1).some(m => m.type!=="text" || !acknowledgement(m.text||""))) return null;
  const earlier = messages.slice(0,index).findLast(m => m.direction==="in" && m.type==="text");
  if (earlier && refusal.test(earlier.text)) return null;
  const requested = earlier?.text?.toLowerCase().match(/понедельник|вторник|среду|четверг|пятницу|субботу|воскресенье/)?.[0];
  const conditional = /если|ваканси|найм|набор/.test(text);
  const monday = /начале (?:следующей )?недели|понедельник/.test(text);
  let when = monday ? "В понедельник" : "В обещанный срок";
  if (monday && Number(promise.at)>0) {
    const date = new Date((Number(promise.at)+10800)*1000);
    if (date.getUTCDay()!==1 || /следующ/.test(text)) date.setUTCDate(date.getUTCDate()+7-(date.getUTCDay()+6)%7);
    when += ", "+date.toLocaleDateString("ru-RU",{timeZone:"UTC",day:"numeric",month:"long"})+",";
  }
  const plan = conditional
    ? when+" проверьте, открыт ли набор. Если да, свяжитесь с кандидатом и обсудите удобное время."
    : when+" свяжитесь с кандидатом, как договорились.";
  const alternative = requested ? " В переписке обсуждали "+requested+". Если очная встреча неудобна, согласуйте с руководителем возможность онлайн-беседы." : "";
  return {stop:true,note:"Команда обещала вернуться с ответом. "+plan+alternative};
}

export function conversationReply(row, history, ask = firstQuestions, avitoInbox = false) {
  const messages = history.filter(message => !isServiceEvent(message));
  const incoming = messages.filter(message => message.direction === "in" && message.type === "text");
  if (incoming.some(message => noContact.test(message.text)))
    return {note:"Кандидат просил не писать. Оставьте диалог без ответа.",stop:true};
  const last = messages.at(-1);
  if (!last) {
    if (history.length && !history.some(m => m.confirmed || /кандидат откликнул|новый отклик/i.test(m.text)))
      return {note:"Видно только уведомление площадки. Проверьте переписку перед ответом.",stop:true};
    return ask(row,"",true,avitoInbox);
  }
  if (avitoInbox && (last.direction==="out" || acknowledgement(last.text || ""))) {
    const visit=confirmedVisit(messages,acknowledgement);
    if (visit) return visit.reminded
      ? {stop:true,note:"Напоминание об этой встрече уже отправлено."}
      : {directReply:true,note:"Собеседование подтверждено · "+visit.label+" МСК",text:"Здравствуйте! Напоминаем о собеседовании в «Додо Пицце» "+visit.label+". Будем вас ждать! Подтвердите, пожалуйста, что сможете прийти."};
  }
  const pending = ask === avitoQuestions && promisedContact(messages);
  if (pending) return pending;
  const meeting = meetingContext(messages);
  const booked = meeting === "booked";
  const meetingNote = "Встречу уже согласовали. Повторно писать не нужно. После встречи уточните у управляющей, пришёл ли кандидат, и отметьте результат.";
  if (last.direction === "out") {
    if (booked && !last.text?.includes("?")) return {note:meetingNote,stop:true};
    return {note:waitingForCandidate(last.text),stop:booked || incoming.some(message=>refusal.test(message.text))};
  }
  if (last.type !== "text" || !last.text?.trim()) return {note:"Проверьте вложение перед ответом."};
  const previousIndex = messages.findLastIndex(message => message.direction === "out");
  const previous = messages[previousIndex];
  const topic = messages.slice(previousIndex+1).filter(message=>message.type==="text").map(message=>message.text).join(" ").toLowerCase().trim();
  const answers = incoming.map(message=>message.text).join(" ").toLowerCase();
  const latestText = last.text.toLowerCase().trim();
  // A later proposal can supersede an earlier delay in the same unanswered turn.
  const visit = /прийти|приду|подойти|подойду|подъехать|приеду|собеседован|встреч/;
  const availability = /сегодня|завтра|утром|с утра|вечером|после обеда|понедельник|вторник|среду|четверг|пятниц|суббот|воскресенье|\d{1,2}[:.]\d{2}/;
  if (avitoInbox && visit.test(latestText) && availability.test(latestText) &&
      (!booked || /могу|можно|получится|если|давайте|удобно ли|вместо|перенес/.test(latestText)) &&
      !/не (?:смогу|могу|получится|приду|подойду|приеду)|не надо|отмен|не пишите/.test(latestText) &&
      !refusal.test(topic) && !/адрес|куда|как добраться|что (?:взять|принести)/.test(latestText)) {
    const asksUsForTime = /во сколько|которому часу|к какому времени|какое время/.test(latestText);
    const exactTime = timeOfDay.test(latestText);
    const tomorrowMorning = /завтра/.test(latestText) && /утром|с утра/.test(latestText);
    const vacancyQuestion = /ваканси.{0,30}актуальн|набор.{0,20}открыт/.test(latestText);
    const check = vacancyQuestion ? "Уточню у управляющей, открыт ли набор и во сколько она сможет вас принять." : "Уточню время встречи у управляющей и напишу вам здесь.";
    return {note:"Кандидат предложил время встречи.", text: exactTime || asksUsForTime
      ? "Спасибо, что написали! " + check
      : "Спасибо, что написали! " + (tomorrowMorning ? "Во сколько завтра утром вам удобно подойти?" : "К какому времени вам удобно подойти?") + (vacancyQuestion ? " Я уточню у управляющей, открыт ли набор." : "")};
  }
  if (refusal.test(topic)) return {text:templates.decline[1],note:"Кандидат отказался · можно поблагодарить за ответ",stop:true};
  if (/не (?:смогу|могу|получится|приду|подойду)|перен[ео]с/.test(topic) && !/не (?:смогу|могу) (?:найти|понять|дозвониться|говорить)/.test(topic) &&
      (meeting || /прийти|приду|подойду|подойти|подъехать|перен[ео]с|встреч|собеседован/.test(topic+" "+(previous?.text||"").toLowerCase())))
    return {note:"Перенос встречи",text:"Спасибо, что предупредили! Если вакансия ещё актуальна, в какой другой день вам удобно подойти?"};
  if (meeting && /опаздываю|задерживаюсь|опоздаю/.test(topic))
    return {note:"Кандидат задерживается. Предупредите управляющую.",text:"Спасибо, что предупредили! Подскажите, пожалуйста, к какому времени вас ждать?"};
  if (meeting && /уже (?:тут|на месте|приш[её]л|пришла)|я (?:у входа|на месте|пришла|приш[её]л)|к кому (?:подойти|обратиться)/.test(topic))
    return {note:"Как найти управляющую",text:directions};
  if (acknowledgement(topic)) {
    if (booked) return {note:meetingNote,stop:true};
    if (meeting === "accepted") return {note:"Кандидат согласился на предложенное время. Проверьте дату и время перед подтверждением.",text:templates.confirm[1]};
    if (!meeting && !topic.includes("?") && /спасибо|благодарю|до встречи|🙏|👍|👌/.test(topic))
      return {note:"Кандидат поблагодарил. Нового вопроса нет, отвечать не требуется.",stop:true};
  }
  if (isShiftManager(row) && /подработ|совмещ|частичн|неполн/.test(topic) && /\?|возможн|можно ли/.test(topic))
    return !avitoInbox ? {note:"Кандидат спрашивает об исключении по занятости. Согласуйте ответ с Кристиной.",stop:true} : {directReply:true,note:"Согласуйте возможность подработки с Кристиной.",text:"По вакансии менеджера смены мы рассматриваем полную занятость. Какие дни и часы вам подходят? Я уточню, возможен ли такой график."};
  const parts = [];
  if (/адрес|куда (?:подойти|идти)|как (?:дойти|пройти|добраться)|где (?:вы|находит|пиццерия)/.test(topic))
    parts.push("Пиццерия находится по адресу: "+(String(row.vacancyId)==="139549290" ? "Коммунарка, проспект Куприна, 3к1" : address)+".");
  if (/зарплат|оплат|ставк|платите|платят|доход|сколько (?:получу|выходит)/.test(topic))
    parts.push("По этой вакансии оплата — [сумма, период и условия выплаты].");
  if (/(?:како[йе]|какие|подскажите|интересует).{0,30}(?:график|смены|расписание)|сколько (?:длится|часов)|график\s*\?/.test(topic))
    parts.push("Сейчас доступны [дни и часы смен].");
  if (parts.length) {
    if (booked && parts.length === 1 && parts[0].includes(address))
      return {note:"Встреча согласована · напомнить адрес",text:templates.address[1]};
    const text = (previous ? "" : "Здравствуйте! ")+parts.join(" ")+" Подойдут ли вам такие условия?";
    return {text,note:incompleteReply(text)?"Вставьте подтверждённые условия вместо скобок.":"Ответить на вопрос о месте работы"};
  }
  if (/не звоните|только (?:в )?(?:чате|переписк)|не могу говорить/.test(topic))
    return {text:"Конечно, продолжим здесь, в чате. Что вам важно уточнить о работе в первую очередь?",note:"Кандидату удобнее переписка"};
  if (avitoInbox && /документ|мед[. ]?книжк/.test(latestText) && /каки|какой|нужн|надо|брать|взять|принести|обязательн/.test(latestText))
    return {note:"Уточнить документы для встречи",text:"Уточню у управляющей, что нужно взять на встречу, и пришлю вам список сюда."};
  if (booked) {
    if (/отменяю/.test(topic))
      return {note:"Отмена встречи",text:"Спасибо, что предупредили! Передам управляющей, что встреча отменяется."};
    if (/во сколько|какое время|когда встреча/.test(topic))
      return {note:"Сверьте дату и время с договорённостью.",text:"Ждём вас [дата] в [время]. "+directions};
    if (avitoInbox && /\?|подскажите|можно ли|хотел[аи]? уточнить/.test(latestText))
      return {note:"После приглашения появился новый вопрос.",text:"Спасибо за вопрос! Уточню у управляющей и отвечу вам здесь."};
    if (!avitoInbox) return {note:"Встреча уже согласована. Проверьте новое сообщение и ответьте по существу.",stop:true};
    return {note:"Встреча уже согласована.",text:"Спасибо, что сообщили! Передам информацию управляющей."};
  }
  const agreed = /встреч|собеседован|подойти/i.test(previous?.text||"");
  if (agreed && /завтра|сегодня|в \d|после \d|\d:\d|понедельник|вторник|среду|четверг|пятниц|суббот|воскресенье/.test(topic))
    return {note:"Кандидат предложил время. Сверьте его с расписанием.",text:"Спасибо! Проверю, свободно ли это время, и напишу вам здесь."};
  if (ask === firstQuestions && /без опыта|опыта нет|нет опыта/.test(topic))
    return {note:"Первый опыт работы · обсудить задачи",text:"Спасибо, что рассказали! Давайте обсудим, с чего можно начать в пиццерии. Что вам интереснее всего освоить в первые смены?"};
  if (/вакансия (?:ещ[её] )?актуальна|ещ[её] (?:ищете|набираете)/.test(topic))
    return {note:"Проверьте, открыт ли набор на эту роль.",text:"Здравствуйте! Спасибо за интерес к работе в Коммунарке. [Укажите, открыт ли набор и какие смены доступны.]"};
  const suggestion = suggestReply({...last,text:topic},previous);
  if (suggestion.text || suggestion.key) return {...suggestion,text:suggestion.text || templates[suggestion.key][1]};
  if (previous && /приглашаем|подойти на собеседование/i.test(previous.text) && /готов[аы]?|соглас(?:ен|на|ны)/.test(topic))
    return {note:"Обсуждаете встречу",text:templates.time[1]};
  if (topic.includes("?") && !/актуальн|вакансия открыта/.test(topic))
    return {note:"Вопрос требует проверки. Уточните детали у управляющей.",text:"Спасибо за вопрос! Уточню детали у управляющей и отвечу вам здесь."};
  if (previous && /^(да|нет|хорошо|понятно|спасибо|ок)[.! ]*$/.test(topic))
    return avitoInbox ? ask(row,answers,false,true) : {note:"Короткий ответ. Проверьте предыдущий вопрос, прежде чем продолжать."};
  return ask(row,answers,!previous,avitoInbox);
}

// The inbox returns the newest page first and can overlap pages.
export async function readConversationForAnalysis(readPage, isCurrent) {
  const messages = new Map();
  const seen = new Set();
  let offset = 0;
  while (isCurrent()) {
    if (seen.has(String(offset))) throw new Error("Авито вернуло ту же страницу истории. Повторите анализ позже.");
    seen.add(String(offset));
    const page = await readPage(offset);
    if (!isCurrent()) return null;
    if (!Array.isArray(page?.messages)) throw new Error("Авито не вернуло историю переписки.");
    for (const message of page.messages) {
      const key = message.id || JSON.stringify([message.at,message.direction,message.type,message.text]);
      if (!messages.has(key)) messages.set(key, message);
    }
    if (page.next == null) return [...messages.values()].sort((a,b)=>a.at-b.at);
    offset = page.next;
  }
  return null;
}

export function makeConversation(React) {
  const h=React.createElement;
  return function Conversation({row,request,onSent,showAdvice,saveVisit}) {
    const [ready,setReady]=React.useState(false);
    const [history,setHistory]=React.useState([]),[next,setNext]=React.useState(null);
    const [draft,setDraft]=React.useState(""),[notice,setNotice]=React.useState("");
    const [busy,setBusy]=React.useState(""), lock=React.useRef(false), id=React.useRef(null);
    const [phone,setPhone]=React.useState(""),[contactNote,setContactNote]=React.useState("");
    const [maxLink,setMaxLink]=React.useState("");
    const [opening,setOpening]=React.useState(()=>isOpening(row.title));
    const [selection,setSelection]=React.useState(null);
    const panel=React.useRef(null);
    const botPanel=React.useRef(null);
    const focusAdvice=React.useRef(showAdvice);
    React.useEffect(()=>{
      if (ready && !busy && focusAdvice.current) {
        botPanel.current?.scrollIntoView({block:"center"});
        focusAdvice.current=false;
      }
    },[ready,busy]);
    React.useEffect(()=>{panel.current?.scrollIntoView({block:"nearest"});},[row.key]);
    const sendKey=React.useRef(null);
    const call=(mode,extra={})=>request("avitoInbox",{mode,chatId:row.chatId,proof:row.proof,...extra});
    async function load(offset=0) {
      setReady(false);
      const result=await call("history",{offset});
      setHistory(old=>{
        const merged=new Map((offset?old:[]).map(m=>[m.id,m]));
        for(const m of result.messages) merged.set(m.id,m);
        return [...merged.values()].sort((a,b)=>a.at-b.at);
      });
      setNext(result.next ?? null);
      setReady(true);
    }
    async function analyze() {
      setReady(false);
      const messages = await readConversationForAnalysis(
        offset => call("history",{offset}), () => id.current === row.key
      );
      if (messages === null) return;
      setHistory(messages);
      setNext(null);
      focusAdvice.current = true;
      setReady(true);
      const last=messages.at(-1);
      const previewMissing=last && Number(row.at)>Number(last.at) && row.text?.trim()!==last.text?.trim();
      if(saveVisit && !previewMissing && last && !isServiceEvent(last) && !messages.some(m=>m.direction==="in" && (noContact.test(m.text)||refusal.test(m.text)))) {
        const visit=confirmedVisit(messages.filter(m=>!isServiceEvent(m)),acknowledgement);
        if(visit) {
          await saveVisit(row,visit);
          setNotice("Мой день · Ждём на встречу · "+visit.label+" МСК");
          return;
        }
      }
      setNotice(messages.length ? "Переписка проанализирована." : "В переписке пока нет сообщений.");
    }
    async function perform(label,fn){
      if(lock.current)return;
      lock.current=true;setBusy(label);setNotice("");
      try{await fn();}catch(e){setNotice(e.message);}finally{setBusy("");lock.current=false;}
    }
    React.useEffect(()=>{id.current=row.key;perform(showAdvice?"analysis":"history",showAdvice?analyze:()=>load());return ()=>{id.current=null;};},[row.key]);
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
    const latest=history.findLast(message => !isServiceEvent(message));
    const context=history.length ? history : [row];
    const advice=conversationReply(row,context,avitoQuestions,true);
    const lastEvent=context.at(-1);
    const unsupported=isServiceEvent(lastEvent) && !lastEvent.confirmed && !/кандидат откликнул|новый отклик/i.test(lastEvent.text||"");
    const samePreview = row.direction==="out" && row.type==="text" && lastEvent.type==="text" && row.direction===lastEvent.direction &&
      Boolean(row.text?.trim()) && row.text.trim()===lastEvent.text?.trim();
    const stale=Number(row.at)>Number(lastEvent.at) && !samePreview;
    // Follow the inbox's existing refresh cycle. Fetch once per new incoming event.
    const checked=React.useRef("");
    React.useEffect(()=>{
      const event=[row.key,row.at,row.text].join("|");
      if (!ready || busy || !stale || row.direction!=="in" || checked.current===event) return;
      checked.current=event;
      perform("history",()=>load());
    },[ready,busy,stale,row.at,row.direction,row.key,row.text]);
    const reviewRequired=!ready || !history.length || next!==null || unsupported || stale;
    const reviewNote=!ready || stale ? "Обновите переписку для анализа." :
      !history.length ? "В переписке пока нет сообщений." :
      next!==null ? "Нажмите «Анализировать переписку», чтобы учесть всю историю." :
      "Последнее событие Авито не содержит текста. Проверьте его в мессенджере.";
    const reminder=latest && !advice.stop && !advice.directReply && overdue(latest) ? followUp(row,history.filter(message => !isServiceEvent(message))) : null;
    const suggestion=busy ? {note:"Обновляем диалог…"} : reviewRequired ? {note:reviewNote} : reminder || advice;
    const standard=suggestion.text;
    const waiting=latest?.direction==="out" && !reminder;
    const chat=history.filter(m=>!isServiceEvent(m));
    const paused=busy || reviewRequired || advice.directReply || advice.stop || !latest || latest.type!=="text" ||
      !latest.text?.trim() || meetingContext(chat) || reminder || overdue(latest) ||
      chat.some(m=>stopFollowUp.test(m.text) || /не нужно писать|не хочу работать|не подходит вакансия|набор закрыт|вам отказано|не готовы предложить|отказ по вакансии|прошу не писать/i.test(m.text)) ||
      /встреч|собеседован|созвон|позвон|перезвон|звоните|по телефону|свяж|опаздыва|перенос|перенести|не смогу прийти|напишу|на месте|отменя/i.test(latest?.text);
    // Direct requests and agreed next steps keep their original priority.
    const turn=chat.slice(chat.findLastIndex(m=>m.direction==="out")+1).map(m=>m.text).join(" ");
    const insight=paused ? null : interestAdvice(row,chat,opening);
    const proposed=insight?.answer || standard;
    const direct=!waiting && (insight?.answer || /\?|сколько |где |какой |какие |подскажите|хотел[а]? бы узнать|адрес|можно ли|во сколько|как добраться/i.test(turn) ||
      proposed && /\[|пиццерия находится|продолжим здесь|созвон|собеседован|уточню детали|передам коллег|удобно подойти|рассмотрим и сообщим/i.test(proposed));
    const signature=latest && [latest.id,latest.at,history.length,opening].join(":");
    const pick=insight && (insight.choices.find(v=>selection?.signature===signature && v.id===selection.id)||insight.choices[0]);
    const needsDetails=incompleteReply(draft);
    async function send(){
      const text=draft.trim();if(!text || needsDetails)return;
      if(sendKey.current?.text!==text)sendKey.current={text,id:crypto.randomUUID()};
      await call("send",{text,requestId:sendKey.current.id});
      setDraft("");sendKey.current=null;setNotice("Отправлено в Авито.");onSent(text);
      try{await load();}catch{setNotice("Отправлено. Обновите историю для просмотра.");}
    }
    return h("section",{ref:panel,className:"avito-conversation","aria-label":"Переписка с "+row.name},
      h("h4",null,"Переписка с "+profileTitle(row.name,row.age)),
      busy==="history" && h("p",{role:"status"},"Загружаем переписку…"),
      btn(busy==="analysis"?"Анализируем переписку…":"Анализировать переписку",()=>perform("analysis",analyze),!!busy),
      btn("Обновить переписку",()=>perform("history",()=>load()),!!busy),
      next!==null && btn("Ранее",()=>perform("history",()=>load(next)),!!busy),
      h("div",{style:{maxHeight:"18rem",overflowY:"auto"}},...history.map(m=>h("p",{key:m.id},
        h("b",null,m.type==="system"?"Авито":m.direction==="out"?(m.text?.trim().endsWith("С уважением, Амина, HR Dodokommuharka")?"Амина · HR-бот":"Мы"):row.name),
        " · "+new Date(m.at*1000).toLocaleString("ru-RU",{timeZone:"Europe/Moscow"})+" МСК",
        h("br"),m.text||({image:"Изображение",voice:"Голосовое сообщение",appCall:"Звонок"}[m.type]||"Вложение")))),
      h("label",{className:"field"},h("span",null,"Шаблоны сообщений"),
        h("select",{value:"",onChange:e=>{if(templates[e.target.value])setDraft(templates[e.target.value][1]);}},
          h("option",{value:""},"Выбрать шаблон"),...Object.entries(templates).map(([key,[label]])=>h("option",{key,value:key},label)))),
      h("div",{ref:botPanel,className:"field avito-coach","aria-live":"polite"},
        h("div",{className:"coach-head"},h("strong",null,"HR-бот Авито"),
          ready && latest && h("span",null,latest.direction==="out"?"Последнее сообщение от команды":"Последнее сообщение от кандидата")),
        !insight?.answer && (!insight || waiting || direct) && suggestion.note && h("span",{className:"coach-note"},suggestion.note),
        insight && h("div",{className:"coach-insight"},
          insight.history && h(React.Fragment,null,h("strong",null,"Опыт кандидата"),h("q",null,insight.history)),
          insight.questionText && h(React.Fragment,null,h("strong",null,"О чём спрашивает"),h("q",null,insight.questionText)),
          h("strong",null,"Что может заинтересовать"),
          insight.quote && h("q",null,insight.quote),h("div",null,insight.why)),
        proposed && (!insight || direct) && h(React.Fragment,null,h("strong",null,insight?.answer?"Рекомендую написать":"Предлагаемый ответ"),
          insight?.answer && incompleteReply(proposed) && h("span",{className:"coach-note"},"Перед отправкой укажите проверенные условия вместо скобок."),
          h("div",{className:"coach-draft"},proposed),
          btn("Вставить предложенный ответ",()=>setDraft(proposed),!!draft.trim())),
        insight && h(direct?"details":"div",{className:"coach-reply"},
          h(direct?"summary":"strong",null,waiting?"Рекомендую написать после ответа кандидата":direct?"Другие варианты для продолжения разговора":"Рекомендую написать"),
          h("div",{className:"coach-body"},
            h("label",{className:"coach-opening"},h("input",{type:"checkbox",checked:opening,onChange:e=>{setOpening(e.target.checked);setSelection(null);}}),"Вакансия в новой пиццерии"),
            h("div",{className:"coach-options",role:"group","aria-label":"На чём сделать акцент"},
              ...insight.choices.map(v=>h("button",{key:v.id,type:"button","aria-pressed":v.id===pick.id,onClick:()=>setSelection({signature,id:v.id})},v.label))),
            h("div",{className:"coach-draft"},pick.draft),
            !waiting && !direct && h("button",{className:"btn coach-use",type:"button",disabled:!!draft.trim(),onClick:()=>setDraft(pick.draft)},"Вставить в сообщение"))),
        insight && !direct && proposed && h("details",null,h("summary",null,"Стандартный ответ"),
          h("p",null,suggestion.note),h("p",null,proposed),btn("Вставить предложенный ответ",()=>setDraft(proposed),!!draft.trim())),
        draft.trim() && (proposed || insight && !waiting) && draft!==proposed && draft!==pick?.draft &&
          h("small",null,"Очистите поле, чтобы вставить предложенный ответ.")),
      h("label",{className:"field"},h("span",null,"Сообщение"),h("textarea",{value:draft,maxLength:1000,rows:3,onChange:e=>setDraft(e.target.value)})),
      needsDetails && h("p",{role:"status"},"Перед отправкой заполните поля в квадратных скобках."),
      btn("Отправить в Авито",()=>perform("send",send),!!busy||!draft.trim()||needsDetails),
      notice&&h("p",{role:"status"},notice),
      h("details",null,h("summary",null,"Перейти в мессенджер или SMS"),
        btn("Получить телефон из Авито",()=>perform("phone",contact),!!busy),
        contactNote&&h("p",{role:"status"},contactNote),
        ...numbers.map(n=>h("button",{className:"btn",type:"button",key:n,onClick:()=>{setPhone(n);setContactNote("Выбран номер из сообщения кандидата.");}},"Из переписки: "+n)),
        h("label",{className:"field"},h("span",null,"Номер кандидата"),h("input",{type:"tel",value:phone,placeholder:"+7…",onChange:e=>setPhone(e.target.value)})),
        !needsDetails&&num&&h("div",{className:"toolbar"},link("SMS","sms:"+num+(encoded?"?body="+encoded:"")),link("WhatsApp","https://wa.me/"+num.slice(1)+(encoded?"?text="+encoded:"")),link("Telegram","https://t.me/"+num+(encoded?"?text="+encoded:""))),
        h("label",{className:"field"},h("span",null,"Ссылка на профиль MAX"),h("input",{value:maxLink,placeholder:"https://max.ru/u/…",onChange:e=>setMaxLink(e.target.value)})),
        ...maxLinks.map(url=>btn("Выбрать профиль MAX из переписки",()=>setMaxLink(url))),
        safeMax?link("Открыть профиль MAX",safeMax):h("div",{className:"toolbar"},num&&btn("Скопировать номер для MAX",()=>perform("copy",async()=>{await navigator.clipboard.writeText(num);setNotice("Номер скопирован для поиска в MAX.");})),link("Открыть MAX","https://web.max.ru/")),
        !needsDetails&&draft.trim()&&btn("Скопировать текст",()=>perform("copy",async()=>{await navigator.clipboard.writeText(draft.trim());setNotice("Текст скопирован.");}))
      ));
  };
}

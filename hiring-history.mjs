const stages = ["Отклик", "Встреча", "Медкнижка и документы", "1-й день", "Обучение", "В команде"];
const stageIndex = [0, 0, 1, 1, 2, 4, 4, 5];

function recordedStage(label) {
  const name = label.replace(/^Переход:\s*/, "").trim();
  if (/^В команде/.test(name)) return 5;
  if (/^(Стажировка|Обучение|Проверка знаний|Дообучить)/.test(name)) return 4;
  if (/^(Вывод на первый день|Первый день|1-й день)/.test(name)) return 3;
  if (/^(Направлен[а]? на медкнижку|Медкнижка|Оформление)/.test(name)) return 2;
  if (/^(Встреча|Собеседование|Согласование условий|Не понравился)/.test(name)) return 1;
  return 0;
}

function progress(card, now) {
  const calls = card.callPlan?.attempts || [];
  const reason = (card.reason || "").toLowerCase().trim();
  const closed = ["closed", "archived"].includes(card.status);
  const history = (card.history || []).flatMap(event => {
    const text = event.text || "";
    return text.includes(" → ") || text.startsWith("Переход:") ? text.split(" → ") : [];
  });
  const status = closed || card.status === "reserve" ? card.resumeStatus : card.status;
  const scheduled = Boolean(card.meeting);
  const arrived = card.lead?.step === 4;
  const missed = !arrived && /неявк|не приш[её]л|не пришла|не явил/.test(reason) && !/смен|стажиров|первый день/.test(reason);
  const furthest = Math.max(
    stageIndex[card.stage] || 0,
    scheduled || arrived || missed || status === "interview" || card.workFollowUp?.kind === "considering" ? 1 : 0,
    card.workFollowUp?.kind === "medical_referral" ? 2 : 0,
    status === "first_day" || (card.startDate && card.startDate <= now.slice(0,10)) ? 3 : 0,
    status === "internship" || card.workFollowUp?.kind === "retraining" ? 4 : 0,
    card.hireOutcome?.completed ? 5 : 0,
    ...history.map(recordedStage)
  );
  const contact = calls.some(call => ["reached","declined"].includes(call.result)) ||
    card.lead?.step > 0 || card.stage >= 1 || furthest > 0;
  const unanswered = calls.some(call => ["no_answer","busy","unavailable"].includes(call.result));
  const lost = /пропал|перестал[аи]? отвечать|не выходит на связь|прекратил[аи]? общение/.test(reason);
  const noReply = /не ответил|не отвечает|не дозвон|нет связи/.test(reason);
  return {
    card, furthest, closed, scheduled, arrived, missed,
    failed: !contact && !lost && (unanswered || noReply),
    lost: lost || (contact && noReply),
    unresolved: scheduled && card.meeting < now && !arrived && !missed && furthest <= 1,
    declined: card.status === "closed" || calls.some(call => call.result === "declined")
  };
}

export function hiringReport(cards, now) {
  const people = cards.map(card => progress(card, now));
  const group = (label, test) => ({label, cards:people.filter(test).map(row => row.card)});
  const metrics = [
    group("Всего кандидатов", () => true),
    group("Не дозвонились", row => row.failed),
    group("Пропали", row => row.lost),
    group("Отказы", row => row.declined),
    group("Назначили встречу", row => row.scheduled),
    group("Отметили приход", row => row.arrived),
    group("Не пришли", row => row.missed),
    group("Итог не отмечен", row => row.unresolved)
  ];
  const rows = stages.map((label, index) => ({
    label,
    reached:group(label, row => row.furthest >= index),
    stopped:group(label, row => row.closed && row.furthest === index)
  }));
  return {metrics, rows};
}

export function monthlyActivity(cards, month, now) {
  const meetings = cards.filter(card => card.meeting?.startsWith(month + "-"));
  const calls = cards.map(card => ({
    card,
    attempts: (card.callPlan?.attempts || []).filter(call =>
      call.calledAt?.startsWith(month + "-") && call.result !== "message_sent")
  })).filter(row => row.attempts.length);
  const answered = row => row.attempts.some(call => ["reached","declined"].includes(call.result));
  return [
    {label:"Звонили", cards:calls.map(row => row.card)},
    {label:"Без ответа за месяц", cards:calls.filter(row => !answered(row)).map(row => row.card)},
    {label:"Встречи на месяц", cards:meetings},
    {label:"Встречи впереди", cards:meetings.filter(card => card.meeting >= now && !["closed","archived"].includes(card.status))}
  ];
}

export function createHiringHistory(React, title, status) {
  const h = React.createElement;
  return function HiringHistory({cards, allCards, month, now, open}) {
    const [selected, select] = React.useState("");
    const activity = monthlyActivity(allCards, month, now);
    const {metrics, rows} = hiringReport(cards, now);
    let detail;
    function count(key, group, label, caption) {
      const number = group.cards.length;
      if (selected === key) detail = {label, cards:group.cards};
      return h("button", {type:"button", key, disabled:!number, "aria-expanded":selected === key,
        "aria-label":label + " · " + number, onClick:()=>select(selected === key ? "" : key)},
        caption && h("span", null, caption), h("b", null, number));
    }
    return h("section", {className:"card hiring-report"},
      h("h2", null, "Путь кандидатов за месяц"),
      h("p", {className:"lead-caption"}, "Все, кто откликнулся в выбранном месяце, включая резерв, отказы и архив. Нажмите на число, чтобы увидеть имена."),
      h("div", {className:"hiring-metrics"}, metrics.map(group => count(group.label, group, group.label, group.label))),
      h("table", null,
        h("thead", null, h("tr", null, ...["Этап","Дошли","От всех","Выбыли"].map(label => h("th",{key:label},label)))),
        h("tbody", null, rows.map(({label,reached,stopped}) => {
          const percent = cards.length ? Math.round(100 * reached.cards.length / cards.length) : 0;
          return h("tr",{key:label},
            h("th",{scope:"row"},label),
            h("td",null,count("reach"+label,reached,"Дошли · "+label)),
            h("td",null,h("div",{className:"hiring-rate"},h("i",{style:{width:percent+"%"}}),h("span",null,cards.length ? percent+"%" : "—"))),
            h("td",null,count("stop"+label,stopped,"Выбыли · "+label)));
        }))),
      h("h3",null,"Звонки и встречи за месяц"),
      h("p",{className:"lead-caption"},"По дате звонка или встречи, включая кандидатов прошлых месяцев. Считаем людей, повторные звонки одному человеку учитываем один раз."),
      h("div",{className:"hiring-metrics hiring-activity"},activity.map(group => count(group.label,group,group.label,group.label))),
      detail && h("div",{className:"hiring-detail"},h("strong",null,detail.label),
        h("div",{className:"funnel-stage-candidates"},detail.cards.map(card =>
          h("button",{key:card.id,className:"funnel-stage-candidate",type:"button",onClick:()=>open(card)},
            title(card)," · ",status(card))))),
      h("details",null,h("summary",null,"Как считаются показатели"),
        h("p",null,"В каждой группе человек учтён один раз. Группы могут пересекаться. Учитываем весь путь после отклика. Дату создания используем, если дата отклика отсутствует."),
        h("p",null,"Дошли — до этого этапа или дальше по карточке и истории переходов. Пропущенные ступени включены. Выбыли — отказ или архив на самом дальнем известном этапе."),
        h("p",null,"Не дозвонились — есть неудачный звонок или причина «Не ответил» без последующего контакта. Пропали — это указано в причине или человек перестал отвечать после контакта."),
        h("p",null,"Встречи считаются по сохранённой дате, приход — по отметке «Пришёл», неявка — по причине в карточке. Если встреча прошла без отметки и дальнейших этапов, итог требует проверки.")));
  };
}

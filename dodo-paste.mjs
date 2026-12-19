const rolePatterns = [
  ["pm", /пиццамейкер|пиццмейкер|пиццайоло|^пм$/i],
  ["cashier", /кассир/i], ["courier", /курьер/i],
  ["manager", /менеджер|управляющ/i], ["parttime", /подработ/i]
];

function phoneKey(value) {
  const digits = String(value || "").replace(/\D/g, "");
  if (/^[78]\d{10}$/.test(digits)) return digits.slice(1);
  return /^\d{10}$/.test(digits) ? digits : "";
}

function nameKey(value) {
  return String(value || "").toLowerCase().replace(/ё/g, "е").trim().split(/\s+/).sort().join(" ");
}

export function matchingCards(candidates, row) {
  const phone = phoneKey(row.contact);
  const name = nameKey(row.name);
  return candidates.filter(card => (phone && phoneKey(card.contact) === phone) ||
    (name.includes(" ") && nameKey(card.name) === name));
}

function receiptDate(line, now) {
  const relative = line.match(/вчера|сегодня/i);
  if (relative) {
    const offset = relative[0].toLowerCase() === "вчера" ? -86400000 : 0;
    return new Date(now.getTime() + 10800000 + offset).toISOString().slice(0, 10);
  }
  const absolute = line.match(/(\d{2})\.(\d{2})\.(\d{4})/);
  return absolute ? [absolute[3], absolute[2], absolute[1]].join("-") : "";
}

export function parseDodoLead(raw, now = new Date()) {
  const lines = raw.replace(/\u00a0/g, " ").split(/[\r\n\t]+/).map(line => line.trim()).filter(Boolean);
  const row = {source:"Анкеты Додо", name:"", age:"", unit:"", contact:"", projectRole:"", vacancy:"", date:"", residence:"", metro:""};
  const unknown = [];
  for (const line of lines) {
    const value = line.replace(/^(?:фио|имя(?: кандидата)?|возраст|пиццерия|телефон|должность|вакансия|роль|город|район|метро)\s*:\s*/i, "").trim();
    const phone = value.match(/^(?:тел\.?\s*)?((?:\+?[78][\s()-]*)?(?:\d[\s()-]*){9}\d)$/i);
    const age = value.match(/^(\d{1,3})(?:\s*(?:лет|года?|год))$/i);
    const role = rolePatterns.find(([, pattern]) => pattern.test(value));
    const unit = value.match(/^(.+?[-–—]\s*\d+)(?:\s|$)/);
    if (/^(?:фио|имя(?: кандидата)?)\s*:/i.test(line)) row.name = value;
    else if (/^(?:город|район)\s*:/i.test(line)) row.residence = value;
    else if (/^метро\s*:/i.test(line)) row.metro = value;
    else if (phone && phoneKey(phone[1])) row.contact = "+7" + phoneKey(phone[1]);
    else if (age || (/^возраст\s*:/i.test(line) && /^\d{1,3}$/.test(value))) row.age = Number(age ? age[1] : value);
    else if (/сегодня|вчера|поступил|^\d{2}\.\d{2}\.\d{4}/i.test(value)) row.date ||= receiptDate(value, now);
    else if (/^пиццерия\s*:/i.test(line) || unit) row.unit = unit ? unit[1] : value;
    else if (role || /^(?:должность|вакансия|роль)\s*:/i.test(line)) {
      row.projectRole = role?.[0] || "";
      row.vacancy = value;
    } else unknown.push(value);
  }
  if (!row.name) row.name = unknown.find(line => /^[\p{L}][\p{L}'’ -]*$/u.test(line)) || "";
  return row;
}

export function makePasteForm(React) {
  const h = React.createElement;
  return function PasteForm({candidates, roles, openCandidate, prepare, busy}) {
    const [raw, setRaw] = React.useState("");
    const [nameEdit, setName] = React.useState(null);
    const [roleEdit, setRole] = React.useState(null);
    const row = parseDodoLead(raw);
    row.name = (nameEdit ?? row.name).trim();
    row.projectRole = roleEdit ?? row.projectRole;
    const matches = raw.trim() ? matchingCards(candidates, row) : [];
    return h("section", {className:"response-card", style:{display:"grid", gap:"0.8rem", margin:"1rem 0", padding:"1rem", border:"2px solid #e98027", borderRadius:"12px"}},
      h("h2", null, "Создать лид"),
      h("label", null, "Текст анкеты из Додо ИС",
        h("textarea", {rows:5, style:{display:"block",width:"100%",boxSizing:"border-box"}, value:raw,
          placeholder:"Скопируйте одну анкету целиком и вставьте сюда",
          onChange:e=>{setRaw(e.target.value);setName(null);setRole(null);}})),
      raw.trim() && h(React.Fragment, null,
        h("label", null, "Имя кандидата", h("input", {value:nameEdit ?? row.name, onChange:e=>setName(e.target.value)})),
        h("label", null, "Должность", h("select", {value:row.projectRole, onChange:e=>setRole(e.target.value)},
          h("option", {value:""}, "Выберите должность"), Object.entries(roles).map(([key,label])=>h("option",{key,value:key},label)))),
        h("div", {"aria-live":"polite"}, [["Возраст",row.age],["Пиццерия",row.unit],["Телефон",row.contact],["Дата отклика",row.date]].filter(([,value])=>value).map(([label,value])=>h("div",{key:label},label," · ",value))),
        matches.length > 0 ? h("div", {role:"status"},
          h("strong", null, "Есть совпадение в кандидатах"),
          matches.map(card=>h("div",{key:card.id},
            h("span",null,[card.name,roles[card.role],card.unit].filter(Boolean).join(" · ")," "),
            h("button",{type:"button",className:"btn secondary",disabled:busy,onClick:()=>openCandidate(card)},"Открыть карточку"))))
          : h("button",{type:"button",className:"btn primary",disabled:busy || !row.name || !row.projectRole,
              onClick:()=>prepare(row)},"Создать лид")
      ));
  };
}

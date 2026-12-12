export const partTimeTitle = "Подработчик (меньше 40 ч в неделю) — 320 ₽/ч";
export const kitchenRole = role => role === "parttime" ? "pm" : role;

// Apps Script validates four training profiles. Keep the vacancy separate
// from the training profile, including on campaigns and monthly goals.
export function toStorage(key, value) {
  if (value?.role === "parttime") return {...value, role:"pm", partTimeVacancy:true};
  if (value?.targets && Object.hasOwn(value.targets,"parttime")) {
    const {parttime,...targets}=value.targets;
    return {...value,targets,partTimeTarget:parttime};
  }
  return value;
}
export function fromStorage(key, value) {
  if (value?.partTimeVacancy === true && value.role === "pm") {
    const {partTimeVacancy,...record}=value;
    return {...record,role:"parttime"};
  }
  if (value?.targets && Object.hasOwn(value,"partTimeTarget")) {
    const {partTimeTarget,...record}=value;
    return {...record,targets:{...record.targets,parttime:partTimeTarget}};
  }
  return value;
}

export function documentList(items, route) {
  if (route !== "residence") return items;
  return items.map(item => {
    switch(item.id) {
      case "identity": return {...item,title:"Паспорт иностранного гражданина или другой документ, удостоверяющий личность",hint:"У лица без гражданства личность может удостоверять сам ВНЖ. Номера и копии сюда не вносите."};
      case "foreign": return {...item,title:"Действующий вид на жительство в РФ",optional:false,hint:"Сверьте данные с документом, удостоверяющим личность. Проверьте срок действия, если он указан."};
      case "snils": return {...item,title:"СНИЛС / АДИ-РЕГ"};
      default: return item;
    }
  });
}

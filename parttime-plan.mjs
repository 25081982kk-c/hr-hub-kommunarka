// Match the kitchen checklist by stable source ID. Public examples use short prompts.
// Only use entire shift plans when all of that shift belongs to this station.
export const blocks = [
 [
  [0,"Гигиена на линии",["a16","a46","d17"],["Показать мытьё рук","Соблюдать гигиену при работе с продуктами","Тест по безопасности пищи"],
   "Покажите, когда нужно снова вымыть руки при переходе от грязной зоны к чистой. Разберите риск загрязнения вместе с наставником.",
   "Стажёр демонстрирует мытьё рук и объясняет, что делать, если коснулся загрязнённой поверхности."]
 ],
 [
  [2,"Мойка и чистота рабочих зон",["a17","a18","a19","a20","a22","a24"],["Надеть защитный фартук","Подготовить и сложить грязную посуду","Вымыть посуду","Высушить посуду","Разобрать зоны уборки и подобрать инвентарь","Подготовить растворы по инструкции"],
   "Повторите цикл от приёма грязной посуды до сушки. Отработайте смену фартука, уборку и дезинфекцию по инструкции.",
   "Стажёр соблюдает последовательность действий и разделяет инвентарь для разных зон."]
 ],
 [
  [9,"Схемы и рецепты",["a53","a54","a55","d22"],["Найти схему в планшете","Выложить ингредиенты в нужном порядке","Сверить начинение со стандартом","Тест по рецептам"],
   "Соберите несколько разных продуктов по схемам. Проверьте порядок, дозировки и распределение ингредиентов перед печью.",
   "Стажёр сам находит нужную рецептуру и замечает ошибки до отправки в печь."],
  [10,"Завершение сборки и печь",["a56","a57","d41","a58"],["Закончить сборку и привести линию в порядок","Поставить продукт в печь","Снять продукт с печи","Проверить пиццу и сытные палочки"],
   "Под наблюдением наставника завершите сборку, верните ингредиенты на места и проверьте продукт после печи.",
   "Стажёр безопасно работает у печи и отличает качественный продукт от брака."],
  [0,"Повторение в потоке заказов",["d54","d55","d56","d57"],["Отреагировать на новый заказ","Сохранить чистоту при нагрузке","Проверить скорость по нормативу","Оценить готовую пиццу"],
   "Повторите начинение на нескольких заказах подряд. Сверьте скорость и качество с действующими нормативами. Повторите операции, в которых были ошибки.",
   "Наставник проверяет стабильность результата, гигиену и взаимодействие с командой при росте нагрузки."]
 ],
 [
  [3,"Овощи и заготовки",["a21","a26","a27","a32","a34"],["Подготовить оборудование для нарезки","Вымыть овощи","Нарезать ингредиенты","Подобрать инвентарь для фасовки","Обработать и открыть банки, удалить отходы"],
   "После показа наставника подготовьте оборудование, обработайте овощи и выполните нарезку. Разберите работу с упаковками и банками.",
   "Проверить чистоту, безопасность работы и качество нарезки."],
  [4,"Фасовка, хранение и маркировка",["a28","a35","a36","a37","a38","d19"],["Выбрать тару и расфасовать продукты","Показать размораживание по стандарту","Взвесить продукты","Проверить маркировки","Применить FIFO","Тест по маркировке"],
   "Подберите тару, взвесьте и промаркируйте заготовки. Разместите продукты в порядке использования. Режимы и сроки проверьте в стандартах.",
   "Дать стажёру пример с ошибкой хранения или маркировки и попросить её найти."],
  [5,"Салаты и полный цикл холодного цеха",["a43","a39","d18"],["Собрать салат в контейнере","Убрать рабочее место после заготовок","Тест по холодному цеху"],
   "Выполните цикл от подготовки рабочего места до сборки салата, проверки остатков и уборки.",
   "Проверить весь цикл и повторить действия, которые потребовали подсказки."]
 ],
 [
  [6,"Приготовление закусок",["a41","a40","d40","a42"],["Найти закуску на трекинге","Собрать закуски и поставить в печь","Показать работу с микроволновой печью","Сверить внешний вид с образцом"],
   "Разберите заказ на трекинге. По актуальным схемам приготовьте разные закуски под наблюдением наставника. Сверьте готовый продукт с образцом.",
   "Проверить последовательность сборки, работу с горячим оборудованием и качество каждой закуски."],
  [0,"Проверка и передача закусок",["d41","d48","d49","d50","d51","d20"],["Снять закуску с печи","Упаковать горячую закуску","Разобрать действия при браке","Отметить готовность на трекинге","Подписать готовый продукт","Тест по горячему цеху"],
   "Отработайте снятие закуски с печи, проверку, упаковку и передачу заказа. Разберите пример брака и повторите проблемные действия.",
   "Стажёр правильно обращается с горячей посудой, проверяет закуску, упаковку и маркировку до выдачи."]
 ]
];
const ids=blocks.map(group=>group.flatMap(section=>section[2]));
export function progress(card,index){
 const checks=card.partTimeSkills?.[index]?.checks;
 const total=ids[index].length;
 const done=ids[index].filter(id=>checks?.[id]===true).length;
 return {done,total,complete:done===total};
}
export function countStations(card){
 return blocks.filter((_,i)=>progress(card,i).complete).length;
}
export function renderPlan(d, titles, {candidate,busy,onChange,template}){
 const labels=new Map((template?.groups||[]).flatMap(group=>group.items.map(item=>[item.id,item.label])));
 const update=(index,patch)=>onChange(prev=>{
  const skills=prev.partTimeSkills||{}, station=skills[index]||{};
  return {...prev,partTimeSkills:{...skills,[index]:{...station,...patch(station)}}};
 });
 const totals=blocks.map((_,i)=>progress(candidate,i));
 const sum=key=>totals.reduce((n,row)=>n+row[key],0);
 return d.jsxs("section",{className:"pt-plan",children:[
  d.jsx("h3",{children:"Обучение · "+countStations(candidate)+" из 5 станций"}),
  d.jsx("p",{children:"Отмечено навыков — "+sum("done")+" из "+sum("total")+". Откройте станцию, чтобы посмотреть задания и проверку наставника."}),
  ...blocks.map((group,i)=>{
   const station=candidate.partTimeSkills?.[i]||{}, {done,total,complete}=totals[i];
   return d.jsxs("details",{className:"pt-station",children:[
    d.jsxs("summary",{children:[d.jsx("span",{children:titles[i]}),d.jsx("b",{children:(complete?"✓ ":"")+done+" / "+total})]}),
    candidate.partTimeChecks?.[titles[i]]===true&&!complete&&d.jsx("p",{children:"Ранее станция была отмечена целиком. Уточните, какие навыки проверены."}),
    ...group.map(([day,title,keys,examples,practice,review])=>{
     const plan=day&&template?.planDays?.find(row=>row.day===day&&row.checkIds?.length&&row.checkIds.every(id=>keys.includes(id.replace(/^pm_/,""))));
     return d.jsxs("section",{children:[
      d.jsx("h4",{children:title}),
      plan?.goal&&d.jsx("p",{children:plan.goal}),
      plan?.practice?.length?d.jsx("ol",{children:plan.practice.map((step,n)=>d.jsx("li",{children:step},n))}):d.jsx("p",{children:practice}),
      plan?.safetyFocus&&d.jsx("p",{className:"pt-safe",children:plan.safetyFocus}),
      ...keys.map((id,n)=>d.jsxs("label",{className:"pt-skill",children:[
       d.jsx("input",{type:"checkbox",checked:station.checks?.[id]===true,disabled:busy,onChange:event=>{
        const checked=event.target.checked;
        update(i,prev=>({checks:{...prev.checks,[id]:checked}}));
       }}),d.jsx("span",{children:labels.get("pm_"+id)||examples[n]})
      ]},id)),
      d.jsxs("p",{className:"pt-review",children:[d.jsx("strong",{children:"Проверка наставника"}),plan?.mentorCheck||review]})
     ]},title);
    }),
    d.jsxs("label",{className:"field",children:[d.jsx("span",{children:"Что повторить и результат повторной проверки"}),d.jsx("textarea",{value:station.note||"",disabled:busy,maxLength:800,rows:2,onChange:event=>{const note=event.target.value;update(i,()=>({note}))}})]})
   ]},titles[i]);
  })
 ]});
}

const ageForms = {one:"год", few:"года", many:"лет"};
const ageRules = new Intl.PluralRules("ru");

export function profileAge(value) {
  const match = String(value ?? "").trim().match(/^(\d{1,3})(?:\s*(?:год|года|лет))?$/i);
  const age = Number(match?.[1]);
  return age >= 1 && age <= 120 ? age : undefined;
}

export function profileTitle(title, value) {
  const age = profileAge(value);
  if (!age || profileAge(String(title).split(/[,·]/).at(-1)) === age) return title;
  return title + " · " + age + " " + ageForms[ageRules.select(age)];
}

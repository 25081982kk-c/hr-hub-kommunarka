// The composer supplies its own validation results, so the hints and send actions stay in sync.
const fields = {
  'имя для обращения': ['name', 'Введите имя для обращения без фамилии.'],
  'дату и время первого выхода': ['schedule', 'Выберите дату и время в поле «План первого выхода · Москва».'],
  'дату и время собеседования': ['schedule', 'Выберите дату и время в поле «Время собеседования · Москва».'],
  'адрес встречи': ['address', 'Заполните поле «Адрес встречи».']
};

export const phoneHint = {
  field: 'phone',
  message: 'Для СМС, WhatsApp и Telegram введите полный номер телефона кандидата.'
};

export function messageHints(missing, stale, text) {
  const hints = missing.map(label => {
    const [field, message] = fields[label] || ['text', 'Укажите ' + label + '.'];
    return { field, message };
  });
  if (stale) hints.push({ field: 'reset', message: 'Данные карточки изменились. Проверьте правки и нажмите «Обновить по шаблону».' });
  if (!text.trim()) hints.push({ field: 'text', message: 'Введите текст сообщения.' });
  return hints;
}

export function focusMessageHint(event, hint) {
  const composer = event.currentTarget.closest('.message-composer');
  const input = composer?.querySelector('[data-message-field="' + hint.field + '"]');
  if (input) {
    input.focus({ preventScroll: true });
    input.scrollIntoView({ block: 'center', inline: 'nearest' });
  }
}

export function MessageHints({ react, hints, phone, contact, changeContact, id }) {
  const h = react.createElement;
  // Keep a partially entered international number editable after the first ten digits.
  const [editingPhone, setEditingPhone] = react.useState(false);
  const issues = phone ? hints : [...hints, phoneHint];
  if (!issues.length && !editingPhone) return null;
  return h('aside', { className: 'message-hints', 'aria-label': 'Подсказки к отправке' },
    h('div', { id, 'aria-live': 'polite', 'aria-atomic': 'true' },
      issues.length > 0 && h('strong', null, 'Что нужно заполнить'),
      issues.length > 0 && h('ul', null, issues.map(issue =>
        h('li', { key: issue.field },
          h('button', { type: 'button', className: 'message-hint-link',
            onClick: event => focusMessageHint(event, issue) }, issue.message))))),
    (!phone || editingPhone) && h('label', { className: 'field' },
      h('span', null, 'Телефон кандидата для сообщения'),
      h('input', { type: 'tel', 'data-message-field': 'phone', value: contact || '',
        onFocus: () => setEditingPhone(true), onBlur: () => setEditingPhone(false),
        onChange: event => changeContact(event.target.value) })));
}

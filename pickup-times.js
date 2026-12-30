export const times = ['11:00', '15:00', '18:00'];
export function dates(now = Date.now()) {
  const day = new Intl.DateTimeFormat('sv-SE', { timeZone: 'Asia/Tehran' });
  return Array.from({ length: 14 }, (_, i) => day.format(new Date(now + (i + 1) * 86400000)));
}
export function digits(input) {
  return input.replace(/[۰-۹٠-٩]/g, (d) => String(d.charCodeAt(0) % 16));
}
export function validContact(name, mobile) {
  return (
    typeof name === 'string' &&
    name.trim().length >= 2 &&
    name.length <= 52 &&
    typeof mobile === 'string' &&
    /^09\d{9}$/.test(mobile)
  );
}
export function dateLabel(date) {
  return new Date(date + 'T12:00:00Z').toLocaleDateString('fa-IR', {
    timeZone: 'Asia/Tehran',
    weekday: 'short',
    day: 'numeric',
    month: 'long',
  });
}
export function slotText(slot) {
  return (
    dateLabel(slot.slice(0, 10)) +
    '، ساعت ' +
    slot.slice(11).replace(/\d/g, (d) => Number(d).toLocaleString('fa-IR'))
  );
}

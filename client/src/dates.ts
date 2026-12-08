const AY = ['yanvar', 'fevral', 'mart', 'aprel', 'may', 'iyun', 'iyul', 'avqust', 'sentyabr', 'oktyabr', 'noyabr', 'dekabr'];
const DAY = ['bazar', 'bazar ertəsi', 'çərşənbə axşamı', 'çərşənbə', 'cümə axşamı', 'cümə', 'şənbə'];
// Bakı vaxtı ilə: "25 dekabr 2026, cümə · 14:00"
export function fmtBaku(iso?: string) {
  if (!iso) return '';
  const parts = Object.fromEntries(new Intl.DateTimeFormat('en-GB', { timeZone: 'Asia/Baku', year: 'numeric', month: 'numeric', day: 'numeric', hour: '2-digit', minute: '2-digit', hour12: false, weekday: 'short' })
    .formatToParts(new Date(iso)).map(p => [p.type, p.value]));
  const dow = new Date(Date.UTC(+parts.year, +parts.month - 1, +parts.day)).getUTCDay();
  return `${+parts.day} ${AY[+parts.month - 1]} ${parts.year}, ${DAY[dow]} · ${parts.hour === '24' ? '00' : parts.hour}:${parts.minute}`;
}
// <input type="datetime-local"> üçün yerli vaxt (UTC-yə sürüşmədən)
export const toLocalInput = (iso?: string) => { if (!iso) return ''; const d = new Date(iso), p = (n: number) => String(n).padStart(2, '0'); return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}T${p(d.getHours())}:${p(d.getMinutes())}`; };

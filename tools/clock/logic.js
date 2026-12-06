// NSE session times in India time. Exchange holidays are not known here, so check the NSE holiday list yourself.
const ZONE = 'Asia/Kolkata';
const OPEN = 9 * 60 + 15;
const CLOSE = 15 * 60 + 30;
const DAY = 1440;
const NAMES = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const ALERTS = [[9 * 60 + 10, 'Market opens in 5 minutes'], [OPEN, 'Market is open'], [15 * 60, 'Thirty minutes to close'],
  [15 * 60 + 15, 'Square off your intraday positions'], [CLOSE, 'Market is closed']];

const formatter = new Intl.DateTimeFormat('en-GB', { timeZone: ZONE, weekday: 'short', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' });

export function istParts(now) {
  const parts = Object.fromEntries(formatter.formatToParts(now).map((p) => [p.type, p.value]));
  return { weekday: ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].indexOf(parts.weekday), minutes: Number(parts.hour) * 60 + Number(parts.minute) };
}

const tradingDay = (weekday) => weekday >= 1 && weekday <= 5;
const clock = (minutes) => `${String(Math.floor(minutes / 60)).padStart(2, '0')}:${String(minutes % 60).padStart(2, '0')}`;

export function sessionState(now) {
  const { weekday, minutes } = istParts(now);
  return { open: tradingDay(weekday) && minutes >= OPEN && minutes < CLOSE, weekday, minutes };
}

// The alert whose minute is now, if any.
export function dueAlert(now) {
  const { weekday, minutes } = istParts(now);
  const hit = tradingDay(weekday) ? ALERTS.find(([at]) => at === minutes) : null;
  return hit ? { at: hit[0], text: hit[1] } : null;
}

export function nextAlert(now) {
  const { weekday, minutes } = istParts(now);
  const today = tradingDay(weekday) ? ALERTS.find(([at]) => at > minutes) : null;
  if (today) return { text: today[1], inMinutes: today[0] - minutes, label: `${clock(today[0])} ${today[1]}` };
  let ahead = 1;
  while (!tradingDay((weekday + ahead) % 7)) ahead += 1;
  const [at, text] = ALERTS[0];
  return { text, inMinutes: ahead * DAY - minutes + at, label: `${NAMES[(weekday + ahead) % 7]} ${clock(at)} ${text}` };
}

export default { id: 'clock', title: 'Market clock', summary: () => 'NSE session and alerts' };

import { dueAlert, istParts, nextAlert, sessionState } from './logic.js';
import { button, el, say } from '../../ui.js';

const TICK_MS = 1000;
const hours = (m) => (m >= 120 ? `${Math.floor(m / 60)} h ${m % 60} min` : `${m} min`);

function speak(text) {
  if (!('speechSynthesis' in window)) {
    say('This browser cannot speak. The alert is shown on screen.');
    return;
  }
  speechSynthesis.cancel();
  speechSynthesis.speak(new SpeechSynthesisUtterance(text));
}

export async function mount(screen) {
  const time = el('p', { className: 'total' });
  const state = el('p', { className: 'panel pre' });
  const alerts = el('p', { className: 'panel', hidden: true });
  let lock = null;
  let on = false;
  let last = '';

  const draw = () => {
    const now = new Date();
    const { minutes } = istParts(now);
    const s = sessionState(now);
    const next = nextAlert(now);
    time.textContent = `${String(Math.floor(minutes / 60)).padStart(2, '0')}:${String(minutes % 60).padStart(2, '0')} IST`;
    state.textContent = `${s.open ? 'Market is open' : 'Market is closed'}\nNext: ${next.label} (in ${hours(next.inMinutes)})`;
    const due = on ? dueAlert(now) : null;
    const key = due ? `${now.toDateString()}${due.at}` : '';
    if (due && key !== last) {
      last = key;
      speak(due.text);
      alerts.hidden = false;
      alerts.textContent = `${time.textContent}: ${due.text}`;
    }
  };

  const toggle = button('Start spoken alerts', async () => {
    on = !on;
    toggle.textContent = on ? 'Stop spoken alerts' : 'Start spoken alerts';
    if (on) {
      speak('Alerts are on');
      try {
        lock = await navigator.wakeLock?.request('screen');
      } catch (err) {
        say(`Could not keep the screen awake: ${err.message}`);
      }
    } else {
      await lock?.release();
      lock = null;
    }
  }, 'go');

  const timer = setInterval(() => {
    if (!document.body.contains(time)) clearInterval(timer);
    else draw();
  }, TICK_MS);
  screen.append(el('small', { textContent: 'Alerts speak only while this screen is open. The app cannot wake your phone when closed. Check NSE holidays yourself.' }), time, state, toggle, alerts);
  draw();
}

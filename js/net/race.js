// Races: everybody plays alone, a bar above the game shows the points of all live.
import { locale, t } from '../i18n.js';
import { button, el } from './ui.js';

const SCORE_TYPE = '_race.score';
const SCORE_INTERVAL = 250;

/**
 * container   player stage; the bar goes on top of the game mount
 * net         players(), selfId, send, on
 * canRestart  shows "Neue Runde"
 * onRestart   its action
 */
export function createRaceBar({ container, net, round, canRestart, onRestart }) {
  const bar = el('div', 'net-bar');
  const board = el('ol', 'net-scores');
  board.setAttribute('aria-label', t('Punktestand'));
  const again = button(t('Neue Runde'), 'btn-secondary', (e) => {
    onRestart();
    if (e.detail) container.focus?.({ preventScroll: true });
  });
  bar.append(board, again);
  container.prepend(bar);
  container.classList.add('net-with-bar');

  const scores = new Map(); // player id -> best score in the current round
  let current = round;
  let myScore = 0;
  let myBest = 0;
  let timer = 0;

  const off = net.on(SCORE_TYPE, (data, from) => {
    const best = Math.floor(Number(data?.best));
    if (data?.round !== current || !(best >= 0 && best < 1e12)) return;
    scores.set(from, best);
    render();
  });

  function render() {
    const { selfId } = net;
    const rows = net
      .players()
      .map((p, order) => ({ ...p, order, best: p.id === selfId ? myBest : scores.get(p.id) || 0 }))
      .sort((a, b) => b.best - a.best || a.order - b.order);
    const scroll = board.scrollLeft;
    board.replaceChildren(
      ...rows.map((row, i) => {
        const classes = ['net-score'];
        if (row.id === selfId) classes.push('is-self');
        if (!row.connected) classes.push('is-away');
        const item = el('li', classes.join(' '));
        item.append(
          el('span', 'net-rank', `${i + 1}.`),
          el('span', 'net-name', row.id === selfId ? t('Du') : row.name),
          el('strong', 'net-points', row.best.toLocaleString(locale())),
        );
        return item;
      }),
    );
    board.scrollLeft = scroll;
    again.hidden = !canRestart();
  }

  // Scores can change every frame: draw and send at most four times a second.
  function schedule() {
    timer ||= setTimeout(() => {
      timer = 0;
      render();
      net.send(SCORE_TYPE, { round: current, score: myScore, best: myBest });
    }, SCORE_INTERVAL);
  }

  render();

  return {
    report(score) {
      myScore = Math.max(0, Math.floor(Number(score) || 0));
      myBest = Math.max(myBest, myScore);
      schedule();
    },
    /** Somebody came, went or returned: they need my score. */
    playersChanged() {
      render();
      schedule();
    },
    newRound(next) {
      current = next;
      scores.clear();
      myScore = 0;
      myBest = 0;
      render();
    },
    remove() {
      clearTimeout(timer);
      off();
      bar.remove();
      container.classList.remove('net-with-bar');
    },
  };
}

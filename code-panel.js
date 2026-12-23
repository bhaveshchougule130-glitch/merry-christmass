/* Shows the real source of python/christmas_tree.py and walks through it in
   step with the film: each @stage function is on screen while its particles appear. */
window.createCodePanel = function (win, list, status, born) {
  const { source, cues } = window.TREE_DATA;
  const rows = source.map((runs, i) => {
    const row = document.createElement('div'), no = document.createElement('i'), code = document.createElement('span');
    row.className = 'ln'; no.textContent = i + 1; row.append(no, code);
    for (const [cls, text] of runs) {
      if (!cls) { code.append(text); continue; }
      const s = document.createElement('span'); s.className = cls; s.textContent = text; code.append(s);
    }
    list.append(row); return row;
  });
  const filled = source.map(runs => runs.length > 0);

  // time -> line number
  const marks = cues.map(c => [c.start, c.first]);
  marks.push([cues[cues.length - 1].end, cues[cues.length - 1].last + 3], [cues[cues.length - 1].end + 1, rows.length]);
  function lineAt(t) {
    for (let i = marks.length - 1; i >= 0; i--) if (t >= marks[i][0]) {
      if (i === marks.length - 1) return rows.length;
      const [a, x] = marks[i], [b, y] = marks[i + 1];
      return x + (y - x) * (t - a) / (b - a);
    }
    return marks[0][1];
  }
  let height = 1, line = 1, shown = 0, now = null, scroll = null, said = '';
  function resize() { height = win.clientHeight; line = rows[0].getBoundingClientRect().height || 15; scroll = null; }
  function count(t) { let a = 0, b = born.length; while (a < b) { const m = (a + b) >> 1; born[m] <= t ? a = m + 1 : b = m; } return a; }

  function update(t, dt) {
    const at = lineAt(t);
    let k = Math.min(rows.length, Math.floor(at));
    while (k > 1 && !filled[k - 1]) k--;
    if (k !== shown) {
      if (k > shown) for (let i = shown; i < k; i++) rows[i].classList.add('on');
      else for (let i = k; i < shown; i++) rows[i].classList.remove('on');
      if (now) now.classList.remove('now');
      now = rows[k - 1]; now.classList.add('now'); shown = k;
    }
    const goal = Math.max(0, at * line - height * .84);
    scroll = scroll === null || Math.abs(goal - scroll) > height * 2 ? goal : scroll + (goal - scroll) * (1 - Math.exp(-dt * 7));
    list.style.transform = `translate3d(0,${(-scroll).toFixed(2)}px,0)`;

    const cue = cues.filter(c => c.start <= t).pop() || cues[0], done = t > marks[marks.length - 1][0];
    const text = `${done ? 'running' : cue.name + '()'}  ${count(t).toLocaleString('en-US')} particles`;
    if (text !== said) status.textContent = said = text;
  }
  return { update, resize };
};

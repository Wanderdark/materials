(() => {
  'use strict';
  const WRONG_KEY = 'word_duel_difficult_words_v2';
  const WINS_KEY = 'word_duel_wins';
  let storageProblem = false;
  let screen, title, subtitle, summary, filters, content, notice, back, tabs;
  let mode = 'hall';

  function el(tag, className, text) {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (text !== undefined) node.textContent = text;
    return node;
  }
  function read(key, fallback) {
    try { return JSON.parse(localStorage.getItem(key) || 'null') || fallback; }
    catch { storageProblem = true; return fallback; }
  }
  function wrongs() {
    const saved = read(WRONG_KEY, { records: [] });
    return Array.isArray(saved.records) ? saved.records.filter(row => row && typeof row.word === 'string') : [];
  }
  function writeWrongs(records) {
    try { localStorage.setItem(WRONG_KEY, JSON.stringify({ version: 2, records })); return true; }
    catch { storageProblem = true; return false; }
  }
  function nameKey(name) {
    return String(name || '').trim().replace(/\s+/g, ' ').toLocaleUpperCase('tr-TR').replace(/İ/g, 'I');
  }
  function recordAnswer(entry, answers, classroomId = '') {
    if (!Array.isArray(entry) || !entry[2]) return;
    const people = [...new Map((answers || [])
      .filter(answer => answer && typeof answer.correct === 'boolean' && nameKey(answer.name))
      .map(answer => [nameKey(answer.name), { name:String(answer.name).trim(), correct:answer.correct }])).values()];
    if (!people.length) return;
    const records = wrongs();
    const key = JSON.stringify([Number(entry[3]), Number(entry[5]), String(entry[2]).toLowerCase()]);
    let row = records.find(item => item.key === key);
    if (!row) {
      row = { key, word: String(entry[2]), meaning: String(entry[8] || ''), grade: Number(entry[3]),
        unit: Number(entry[5]), difficulty: Number(entry[4]), image: String(entry[6] || ''), count: 0, exposures: 0, students: [] };
      records.push(row);
    }
    if (!Array.isArray(row.students)) row.students = [];
    people.forEach(({ name, correct }) => {
      let student = row.students.find(item => item.classroomId === classroomId && nameKey(item.name) === nameKey(name));
      if (!student) { student = { name, classroomId, count: 0, exposures: 0 }; row.students.push(student); }
      student.exposures++;
      if (!correct) student.count++;
    });
    const wrongCount = people.filter(answer => !answer.correct).length;
    row.exposures = (Number(row.exposures) || 0) + people.length;
    row.count = (Number(row.count) || 0) + wrongCount;
    row.lastAnsweredAt = Date.now();
    if (wrongCount) row.lastWrongAt = row.lastAnsweredAt;
    if (!Array.isArray(row.reviewedClassroomIds)) {
      row.reviewedClassroomIds = row.reviewed ? [...new Set(row.students.map(student => student.classroomId))] : [];
    }
    if (wrongCount) {
      row.reviewedClassroomIds = row.reviewedClassroomIds.filter(id => id !== classroomId);
      row.reviewed = false;
    }
    writeWrongs(records);
  }
  function classrooms() { return window.TeacherControl?.getClassrooms?.() || []; }
  function select(label, values, initial = '') {
    const wrap = el('label', 'records-filter');
    wrap.append(el('span', '', label));
    const input = document.createElement('select');
    values.forEach(([value, text]) => {
      const option = el('option', '', text);
      option.value = String(value);
      input.append(option);
    });
    input.value = initial;
    wrap.append(input);
    filters.append(wrap);
    return input;
  }
  function ensureScreen() {
    if (screen) return;
    screen = el('section', 'records-screen');
    screen.hidden = true;
    screen.setAttribute('aria-labelledby', 'records-title');
    const panel = el('div', 'records-panel');
    const head = el('header', 'records-head');
    back = el('button', 'records-back', '← ANA MENÜ');
    back.type = 'button';
    back.onclick = close;
    tabs = el('nav', 'records-tabs');
    tabs.setAttribute('aria-label', 'Oyun kayıtları');
    [['hall', 'HALL OF FAME'], ['wrong', 'DIFFICULT WORDS']].forEach(([value, label]) => {
      const button = el('button', '', label);
      button.type = 'button';
      button.dataset.mode = value;
      button.onclick = () => open(value);
      tabs.append(button);
    });
    head.append(back, tabs);
    const hero = el('div', 'records-hero');
    title = el('h1'); title.id = 'records-title';
    subtitle = el('p');
    summary = el('div', 'records-summary');
    hero.append(title, subtitle, summary);
    filters = el('div', 'records-filters');
    notice = el('p', 'records-notice');
    notice.setAttribute('role', 'status');
    content = el('div', 'records-content');
    panel.append(head, hero, filters, notice, content);
    screen.append(panel);
    document.body.append(screen);
    document.addEventListener('keydown', event => {
      if (event.key === 'Escape' && !screen.hidden) close();
    });
  }
  function close() {
    screen.hidden = true;
    document.querySelector('[data-records-menu="' + mode + '"]')?.focus();
  }
  function open(nextMode) {
    if (!document.fullscreenElement && document.documentElement.requestFullscreen) {
      document.documentElement.requestFullscreen().catch(() => {});
    }
    ensureScreen();
    mode = nextMode === 'wrong' ? 'wrong' : 'hall';
    screen.dataset.mode = mode;
    screen.hidden = false;
    [...tabs.children].forEach(button => button.setAttribute('aria-pressed', String(button.dataset.mode === mode)));
    filters.replaceChildren();
    title.textContent = mode === 'hall' ? 'HALL OF FAME' : 'DIFFICULT WORDS';
    subtitle.hidden = mode === 'hall';
    summary.hidden = mode === 'hall';
    filters.style.display = mode === 'hall' ? 'none' : '';
    subtitle.textContent = mode === 'hall' ? ''
      : 'Yanlış cevaplanan kelimeleri bulun, tekrar edin ve tamamladıklarınızı işaretleyin.';
    if (mode === 'hall') setupHall();
    else setupWrongWords();
    back.focus();
  }
  function finishRender() {
    notice.textContent = storageProblem ? 'Tarayıcı kayıtlarına erişilemedi. Kayıtların kalıcılığını kontrol edin.' : '';
  }
  function portrait(name) {
    const frame = el('div', 'hof-portrait');
    const img = document.createElement('img');
    img.alt = name;
    const fallback = el('span', 'hof-avatar-fallback', name.trim()[0] || '?');
    frame.append(img, fallback);
    if (typeof _applyTournamentAvatar === 'function') _applyTournamentAvatar(img, fallback, name);
    else { img.hidden = true; }
    return frame;
  }
  function setupHall() {
    const rooms = classrooms();
    const lockedId = window.TeacherControl?.isActiveClassroomLocked?.()
      ? window.TeacherControl.getActiveClassroomId() : '';
    const render = () => {
      content.replaceChildren();
      const saved = read(WINS_KEY, {});
      const totals = new Map();
      Object.entries(saved && typeof saved === 'object' && !Array.isArray(saved) ? saved : {}).forEach(([name, value]) => {
        const wins = Math.max(0, Math.floor(Number(value) || 0));
        if (!nameKey(name) || !Number.isFinite(wins)) return;
        const key = nameKey(name);
        const prior = totals.get(key);
        totals.set(key, { name: prior?.name || name, wins: (prior?.wins || 0) + wins });
      });
      const roster = rooms.find(item => item.id === lockedId)?.roster || [];
      roster.forEach(student => {
        const key = nameKey(student.name);
        if (!key) return;
        const prior = totals.get(key);
        totals.set(key, { name: student.name, wins: prior?.wins || 0 });
      });
      const allowed = new Set(roster.map(student => nameKey(student.name)));
      const ranked = [...totals.entries()].filter(([key]) => allowed.has(key))
        .map(([, value]) => value).sort((a, b) => b.wins - a.wins || a.name.localeCompare(b.name, 'tr'));
      let rank = 0;
      ranked.forEach((student, i) => { if (!i || student.wins !== ranked[i - 1].wins) rank = i + 1; student.rank = rank; });
      if (!ranked.length) content.append(el('p', 'records-empty', lockedId
        ? 'Henüz maç kazanma kaydı yok.' : 'Teacher HUD’da sınıfı kilitleyin.'));
      const podium = el('div', 'hof-podium');
      const list = el('div', 'hof-list');
      ranked.forEach((student, index) => {
        const card = el('article', index < 3 ? 'hof-card hof-place-' + index : 'hof-row');
        card.append(el('div', 'hof-rank', '#' + student.rank), portrait(student.name),
          el('h2', 'hof-name', student.name), el('div', 'hof-wins', student.wins + ' WINS'));
        (index < 3 ? podium : list).append(card);
      });
      content.append(podium, list);
      finishRender();
    };
    render();
  }
  function setupWrongWords() {
    const lockedId = window.TeacherControl?.isActiveClassroomLocked?.()
      ? window.TeacherControl.getActiveClassroomId() : '';
    const recordsForClass = () => wrongs().map(row => {
      const students = (row.students || []).filter(student => lockedId && student.classroomId === lockedId);
      const reviewed = Array.isArray(row.reviewedClassroomIds) ? row.reviewedClassroomIds.includes(lockedId) : row.reviewed;
      const count = students.reduce((sum, student) => sum + student.count, 0);
      const exposures = students.reduce((sum, student) => sum + student.exposures, 0);
      return { ...row, students, reviewed, count, exposures, ratio:exposures ? count / exposures : 0 };
    }).filter(row => row.exposures >= 5 && row.count * 10 >= row.exposures * 7);
    const records = recordsForClass();
    const units = [...new Set(records.map(row => row.unit))].sort((a, b) => a - b);
    const unit = select('ÜNİTE', [['', 'Tüm üniteler'], ...units.map(n => [n, n + '. ünite'])]);
    const status = select('DURUM', [['pending', 'Tekrar bekleyen'], ['all', 'Tüm kelimeler'], ['done', 'Tekrar edilen']], 'pending');
    const search = el('input', 'records-search');
    search.type = 'search';
    search.placeholder = 'Kelime veya öğrenci ara…';
    search.setAttribute('aria-label', 'Kelime veya öğrenci ara');
    filters.append(search);
    const render = () => {
      content.replaceChildren();
      const all = recordsForClass();
      const query = search.value.trim().toLocaleLowerCase('tr-TR');
      const rows = all.filter(row => (!unit.value || row.unit === Number(unit.value))
        && (status.value === 'all' || Boolean(row.reviewed) === (status.value === 'done'))
        && (!query || [row.word, row.meaning, ...(row.students || []).map(student => student.name)]
          .join(' ').toLocaleLowerCase('tr-TR').includes(query)))
        .sort((a, b) => b.ratio - a.ratio || b.exposures - a.exposures || b.lastAnsweredAt - a.lastAnsweredAt);
      summary.textContent = rows.length + ' kelime';
      if (!rows.length) content.append(el('p', 'records-empty', all.length
        ? 'Bu filtrelerde kelime yok.' : lockedId
          ? 'Henüz en az 5 maruziyet ve %70 yanlış ölçütlerini karşılayan kelime yok.' : 'Teacher HUD’da sınıfı kilitleyin.'));
      const list = el('div', 'wrong-list');
      rows.forEach(row => {
        const card = el('article', 'wrong-card');
        const info = el('div', 'wrong-info');
        info.append(el('div', 'wrong-meta', row.unit + '. ÜNİTE · %' + (row.ratio * 100).toLocaleString('tr-TR', { maximumFractionDigits:1 })
          + ' YANLIŞ · ' + row.count + ' / ' + row.exposures + ' MARUZİYET'),
          el('h2', '', row.word), el('p', 'wrong-meaning', row.meaning),
          el('p', 'wrong-students', (row.students || []).map(student => student.name + ' ' + student.count + '/' + student.exposures).join(' · ')));
        if (row.image) {
          const details = el('details', 'wrong-image');
          details.append(el('summary', '', 'Görseli göster'));
          const img = document.createElement('img');
          img.src = row.image; img.alt = row.word; img.loading = 'lazy';
          img.onerror = () => details.hidden = true;
          details.append(img); info.append(details);
        }
        const done = el('button', 'records-review', row.reviewed ? 'TEKRAR LİSTESİNE AL' : 'TEKRAR EDİLDİ');
        done.type = 'button';
        done.onclick = () => {
          const current = wrongs();
          const item = current.find(value => value.key === row.key);
          if (item) {
            if (!Array.isArray(item.reviewedClassroomIds)) {
              item.reviewedClassroomIds = item.reviewed ? [...new Set(item.students.map(student => student.classroomId))] : [];
            }
            item.reviewedClassroomIds = row.reviewed
              ? item.reviewedClassroomIds.filter(id => id !== lockedId)
              : [...new Set([...item.reviewedClassroomIds, lockedId])];
          }
          writeWrongs(current); render();
        };
        card.append(info, done); list.append(card);
      });
      content.append(list);
      finishRender();
    };
    [unit, status].forEach(input => input.onchange = render);
    search.oninput = render;
    render();
  }
  window.WordDuelRecords = { open, recordAnswer };
})();

(() => {
  const board = document.querySelector('.jc-board');
  if (board) {
    const filters = board.querySelector('.jc-tabs');
    const input = board.querySelector('input');
    const total = board.querySelector('[data-jc-total]');
    const empty = board.querySelector('.jc-empty');
    const normalize = s => s.normalize('NFC').replace(/[\s,.·]/g, '').toLowerCase();
    const rows = Array.from(board.querySelectorAll('[data-tags]'), el => ({
      el, tags: el.dataset.tags.split(' '), text: normalize(el.textContent + ' ' + (el.dataset.search || ''))
    }));
    let current = 'all';
    function update() {
      let count = 0;
      const terms = input.value.trim().split(/\s+/).map(normalize).filter(Boolean);
      const joined = normalize(input.value);
      rows.forEach(({el, tags, text}) => {
        el.hidden = !(current === 'all' || tags.includes(current)) || !(text.includes(joined) || terms.every(t => text.includes(t)));
        if (!el.hidden) count++;
      });
      total.textContent = count + '건';
      empty.hidden = count !== 0;
      for (const button of filters.querySelectorAll('button')) {
        button.setAttribute('aria-pressed', String(button.dataset.filter === current));
      }
    }
    filters.addEventListener('click', e => {
      const button = e.target.closest('button');
      if (!button) return;
      current = button.dataset.filter;
      update();
    });
    input.addEventListener('input', update);
    empty.querySelector('button').addEventListener('click', () => {
      input.value = '';
      current = 'all';
      update();
      input.focus();
    });
    filters.hidden = input.parentElement.hidden = false;
    update();

    // Keep an accessible two-case table in the HTML even when scripting is off.
    const panel = board.querySelector('.jc-contrast');
    const selectors = Array.from(panel.querySelectorAll('select'));
    const links = panel.querySelectorAll('thead a');
    const records = new Map(rows.map(({el}, i) => [el.dataset.case, {
      url: el.getAttribute('href'), no: String(i + 1).padStart(2, '0'),
      facts: JSON.parse(el.dataset.facts)
    }]));
    const announcement = document.createElement('p');
    announcement.className = 'jc-announcement';
    announcement.setAttribute('role', 'status');
    panel.append(announcement);
    function compare() {
      selectors.forEach((select, i) => {
        const other = selectors[1-i].value;
        for (const option of select.options) option.disabled = option.value === other;
        const {url, no, facts} = records.get(select.value);
        links[i].href = url;
        links[i].firstChild.textContent = '사례 ' + no + ' 보기 ';
        panel.querySelectorAll('tbody tr').forEach((tr, j) => {
          tr.cells[i + 1].textContent = facts[j];
        });
      });
      announcement.textContent = selectors.map(s => records.get(s.value).facts[0]).join(', ') + ' 판결 비교';
    }
    selectors.forEach(select => select.addEventListener('change', compare));
    compare();
    panel.querySelector('.jc-pickers').hidden = false;
  }

  const link = document.querySelector('[data-enlarge]');
  const dialog = document.querySelector('.jc-zoom');
  if (!link || !dialog?.showModal) return;
  const pane = dialog.querySelector('section');
  const button = dialog.querySelector('[data-size]');
  link.addEventListener('click', e => {
    if (e.ctrlKey || e.metaKey || e.shiftKey || e.altKey) return;
    e.preventDefault();
    if (!pane.firstChild) pane.append(link.querySelector('img').cloneNode());
    pane.classList.remove('is-big');
    button.textContent = '더 크게';
    dialog.showModal();
    pane.scrollTo(0,0);
  });
  button.addEventListener('click', () => {
    const big = pane.classList.toggle('is-big');
    button.textContent = big ? '폭 맞춤' : '더 크게';
  });
  dialog.addEventListener('click', e => {
    if (e.target === dialog) dialog.close();
  });
})();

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
      const term = normalize(input.value);
      rows.forEach(({el, tags, text}) => {
        el.hidden = !(current === 'all' || tags.includes(current)) || !text.includes(term);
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

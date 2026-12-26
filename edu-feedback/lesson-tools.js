(() => {
  const tools = document.querySelector('[data-lesson-tools]');
  if (!tools) return;

  const narrow = matchMedia('(max-width: 640px)');
  const toggle = document.createElement('button');
  toggle.type = 'button';
  toggle.className = 'lesson-tools-toggle';
  toggle.textContent = tools.dataset.lessonTools || '設定・メモ';
  toggle.setAttribute('aria-controls', tools.id);
  tools.before(toggle);

  const setExpanded = (expanded) => {
    tools.hidden = !expanded;
    toggle.setAttribute('aria-expanded', String(expanded));
  };
  const update = () => {
    const hadFocus = tools.contains(document.activeElement);
    toggle.hidden = !narrow.matches;
    setExpanded(!narrow.matches);
    if (narrow.matches && hadFocus) toggle.focus();
  };
  toggle.addEventListener('click', () => setExpanded(tools.hidden));
  document.addEventListener('click', (event) => {
    if (!narrow.matches || !event.target.closest('#btnNext, #btnNextQ, #btn-next-step')) return;
    requestAnimationFrame(() => {
      const prompt = [...document.querySelectorAll('#qPrompt, #quizPrompt, .think-prompt, .q-prompt')]
        .find(element => element.getClientRects().length);
      if (!prompt) return;
      prompt.tabIndex = -1;
      prompt.focus({preventScroll: true});
      prompt.scrollIntoView({block: 'start'});
    });
  });
  narrow.addEventListener('change', update);
  update();
})();

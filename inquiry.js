/* JANGWORKS 교육 문의. 사이트 밖에서 실제 수신이 확인될 때까지 클릭은 의향으로만 집계한다. */
(() => {
  const byId = id => document.getElementById(id);
  const dialog = byId('ask');
  const isAx = document.body.classList.contains('ax');
  const params = new URLSearchParams(location.search);
  const paid = ['cpc','ppc','paid_search'].includes((params.get('utm_medium') || '').toLowerCase());
  const label = (isAx ? 'JW-AX' : 'JW-HOME') + (paid ? '-CPC' : '');
  // 분석 도구에 양식, 주소, 검색어, 사용자 식별값을 전달하지 않는다.
  function record(name, placement) {
    if (window.jwInternalVisit || location.hostname !== 'jang-works.vercel.app') return;
    const fields = {send_to:'G-KZ7PRWMQH8', contact_placement:placement, training_page:isAx?'ax':'home'};
    try {
      window.dataLayer = window.dataLayer || [];
      function send(){ window.dataLayer.push(arguments); }
      send('event', name, fields);
    } catch {}
    try { if (typeof window.clarity === 'function') window.clarity('event', name); } catch {}
  }
  const template = byId('cpB');
  template.textContent = template.textContent.replace(/^\[JW-(?:AX|HOME)\]/, '['+label+']');
  const draft = 'mailto:jangworksbiz@gmail.com?subject=' + encodeURIComponent(template.textContent.split('\n')[0])
    + '&body=' + encodeURIComponent(template.textContent.split('\n').slice(1).join('\r\n'));
  byId('compose').href = draft;
  byId('mail').href = draft;
  document.querySelectorAll('.faq-mail').forEach(a => a.href = draft);
  const buttons = [...dialog.querySelectorAll('[data-copy]')];
  const msg = byId('askP');
  buttons.forEach(b => b.dataset.original = b.textContent);
  function reset() {
    buttons.forEach(b => b.textContent = b.dataset.original);
    msg.textContent = '';
  }
  byId('mail').addEventListener('click', event => {
    if (!dialog.showModal || event.ctrlKey || event.metaKey || event.shiftKey) return;
    event.preventDefault();
    reset();
    dialog.showModal();
    record('inquiry_open','contact');
  });
  byId('askX').onclick = () => dialog.close();
  dialog.addEventListener('click', e => { if (e.target === dialog) dialog.close(); });
  buttons.forEach(button => button.addEventListener('click', async () => {
    const box = byId(button.dataset.copy);
    let ok = false;
    try {
      await navigator.clipboard.writeText(box.textContent);
      ok = true;
    } catch {
      try { getSelection().selectAllChildren(box); ok = document.execCommand('copy'); } catch {}
    }
    reset();
    button.textContent = ok ? '복사했습니다' : '직접 선택해 복사해 주세요';
    msg.textContent = button.textContent;
    if (ok) record(box.id === 'cpA' ? 'inquiry_address_copy' : 'inquiry_template_copy','dialog');
  }));
  document.addEventListener('click', e => {
    const a = e.target.closest?.('a[href]');
    if (!a || e.defaultPrevented) return;
    if (a.hash === '#contact' && a.origin === location.origin) {
      record('inquiry_cta_click', a.closest('nav') ? 'nav' : a.closest('header') ? 'hero' : 'content');
    } else if (a.matches('#mail,#compose,.faq-mail')) {
      record('inquiry_email_click', a.closest('dialog') ? 'dialog' : a.closest('.faq') ? 'faq' : 'contact');
    } else if (a.matches('#contact .kakao')) {
      record('inquiry_kakao_click','contact');
    } else if (a.matches('.room a[href^="mailto:"]')) {
      record('schedule_email_click','hero');
    } else if (a.matches('.rooms a[target="_blank"],.ways a[target="_blank"]')) {
      record('resource_click', a.closest('.rooms') ? 'tools' : 'footer');
    }
  });
})();

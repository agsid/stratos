// Stratos' look for Schoology: the page stays Schoology's own (every material, folder and
// assignment it shows is still there); theme.css restyles it, put in by Stratos before the
// page draws. This adds what CSS can't do:
//  - any box Schoology still paints white (or text it paints dark) is evened out
//  - on the home page, the class you're in now (from your schedule) goes first, with a chip
//  - a "Classic view" button for Schoology's own look in this tab
'use strict';
(() => {
  const bridge = window.stratosClasses;
  if (!bridge || window.__stratosSc) return;
  window.__stratosSc = true;
  document.documentElement.classList.add('stratos-sc');

  // ------------------------------------------------------------ white boxes, dark text
  const rgb = (s) => { const m = /rgba?\((\d+),\s*(\d+),\s*(\d+)(?:,\s*([\d.]+))?\)/.exec(s || ''); return m ? { r: +m[1], g: +m[2], b: +m[3], a: m[4] == null ? 1 : +m[4] } : null; };
  const lum = (c) => (0.299 * c.r + 0.587 * c.g + 0.114 * c.b) / 255;
  function even(root) {
    for (const el of root.querySelectorAll('#body, #body *')) {
      if (el.closest('.sgy-card, .fc-event, svg, img, #stratos-sc-pill') || el.dataset.sx) continue;
      const c = getComputedStyle(el);
      if (c.display === 'none') continue;
      const bg = rgb(c.backgroundColor);
      if (bg && bg.a > 0.5 && lum(bg) > 0.82) {
        const r = el.getBoundingClientRect();
        if (r.width >= 12 && r.height >= 10) { el.style.setProperty('background-color', r.width > 400 ? 'transparent' : 'rgba(255,255,255,.07)', 'important'); el.dataset.sx = '1'; }
      }
      const fg = rgb(c.color);
      if (fg && el.childNodes.length && [...el.childNodes].some((n) => n.nodeType === 3 && n.nodeValue.trim()) && lum(fg) < 0.35) {
        const own = rgb(getComputedStyle(el).backgroundColor);
        if (!own || own.a < 0.5 || lum(own) < 0.5) { el.style.setProperty('color', '#eeedf3', 'important'); el.dataset.sx = '1'; }
      }
    }
  }
  let evenT = 0;
  const evenSoon = () => { clearTimeout(evenT); evenT = setTimeout(() => even(document), 250); };

  // ------------------------------------------------------------ the home page's classes
  // Each card says which section it is (data-key ".$<id>"). Stratos keeps the list, so the
  // buddy and these cards can follow your schedule.
  let fed = '';
  async function classes() {
    const items = [...document.querySelectorAll('.course-dashboard .sgy-grid-layout__item')];
    if (!items.length) return;
    const list = items.map((li) => {
      const id = (/\$(\d+)/.exec(li.getAttribute('data-key') || '') || [])[1];
      const title = li.querySelector('.course-dashboard__card-context-title')?.textContent.trim() || '';
      const sub = li.querySelector('.sgy-card-subcontext')?.textContent.trim() || '';
      return { li, id, title, section: sub };
    }).filter((x) => x.id && x.title);
    const key = list.map((x) => x.id).join(',');
    let st;
    if (key !== fed) {
      fed = key;
      st = await bridge.feed({ sections: list.map((x) => ({ id: x.id, title: x.title, section: x.section, due: [] })) });
    } else st = await bridge.state();
    if (!st?.cards) return;
    const by = new Map(st.cards.map((c) => [c.id, c]));
    const ul = items[0].parentElement;
    const rank = (x) => { const c = by.get(x.id); return c?.now ? 0 : c?.next ? 1 : 2; };
    const sorted = [...list].sort((a, b) => rank(a) - rank(b));
    sorted.forEach((x, i) => {
      const c = by.get(x.id);
      const card = x.li.querySelector('.sgy-card');
      if (!card) return;
      if (c?.cls?.color) card.style.setProperty('--sx-c', c.cls.color);
      card.classList.toggle('sx-now', !!c?.now);
      card.querySelector('.sx-chip')?.remove();
      if (c?.now || c?.next) {
        const chip = document.createElement('span');
        chip.className = `sx-chip${c.now ? '' : ' next'}`;
        chip.textContent = c.now ? 'Now' : 'Up next';
        card.append(chip);
      }
      if (ul.children[i] !== x.li) ul.insertBefore(x.li, ul.children[i] || null);
    });
  }

  // ------------------------------------------------------------ Classic view
  function classicButton() {
    if (document.getElementById('stratos-sc-pill')) return;
    const host = document.createElement('div');
    host.id = 'stratos-sc-pill';
    const root = host.attachShadow({ mode: 'closed' });
    root.innerHTML = '<style>button{position:fixed;right:18px;bottom:18px;z-index:2147483646;height:34px;padding:0 14px;border:0;border-radius:17px;background:rgba(28,27,34,.92);color:rgba(238,237,243,.75);font:600 12px/1 Inter,system-ui,sans-serif;box-shadow:0 0 0 1px rgba(255,255,255,.1),0 8px 24px -6px rgba(0,0,0,.6);cursor:pointer;backdrop-filter:blur(10px);transition:transform .3s cubic-bezier(.2,1.3,.4,1),color .15s}button:hover{transform:scale(1.05);color:#fff}</style><button title="See Schoology\'s own look in this tab">Classic view</button>';
    root.querySelector('button').onclick = () => { location.hash = 'stratos-classic'; location.reload(); };
    document.body.append(host);
  }

  // Schoology keeps drawing (React parts, "load more"): look again when it does.
  let busy = false;
  const mo = new MutationObserver(() => {
    evenSoon();
    if (!busy && document.querySelector('.course-dashboard .sgy-grid-layout__item:not([data-sx-seen])')) {
      busy = true;
      document.querySelectorAll('.course-dashboard .sgy-grid-layout__item').forEach((li) => { li.dataset.sxSeen = '1'; });
      classes().catch(() => {}).finally(() => { busy = false; });
    }
  });
  mo.observe(document.body, { childList: true, subtree: true });
  bridge.onChange(() => classes().catch(() => {}));
  classicButton();
  even(document);
  classes().catch(() => {});
})();

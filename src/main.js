const cfg = window.DFIL_CONFIG || {};
const $ = (s) => document.querySelector(s);
const clamp01 = (v) => Math.min(1, Math.max(0, v));
const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
const phoneLayout = matchMedia('(max-width: 760px)');

let scene = null;
let logo = null;
let mini = null;
let activeWhy = -1;

const waUrl = (text) => `https://wa.me/${cfg.whatsapp || ''}?text=${encodeURIComponent(text)}`;

function renderContact() {
  document.querySelectorAll('[data-wa]').forEach((el) => {
    const url = waUrl(el.dataset.wa);
    // Product cards are buttons, so hovering a whole card does not flash the address in the corner
    if (el.tagName === 'BUTTON') el.addEventListener('click', () => window.open(url, '_blank', 'noopener'));
    else el.href = url;
  });
  const add = (list, label, text, href, ltr) => {
    const li = document.createElement('li');
    const small = document.createElement('small');
    small.textContent = label;
    const value = document.createElement(href ? 'a' : 'span');
    value.textContent = text;
    if (href) value.href = href;
    // Keeps "+971 52 …" in reading order inside the right-to-left page
    if (ltr) value.dir = 'ltr';
    li.append(small, value);
    list.append(li);
  };
  // The contact section already shows the number on its WhatsApp card, so its list starts at email
  const contact = $('#contactList');
  const foot = $('#footContact');
  $('#waNumber').textContent = cfg.phone || '';
  if (cfg.phone) add(foot, 'الهاتف وواتساب', cfg.phone, `tel:${cfg.phone.replace(/[^+\d]/g, '')}`, true);
  for (const list of [contact, foot]) {
    if (cfg.email) add(list, 'البريد الإلكتروني', cfg.email, `mailto:${cfg.email}`, true);
    if (cfg.address) add(list, list === contact ? 'مكتب دبي' : 'العنوان', cfg.address);
  }
  const networks = { facebook: 'فيسبوك', instagram: 'إنستغرام', tiktok: 'تيك توك' };
  for (const [name, url] of Object.entries(cfg.social || {})) if (url) add(contact, networks[name] || name, url, url);
}

function setupForm() {
  const form = $('#contactForm');
  const msg = $('#formMsg');
  const labels = { name: 'الاسم', phone: 'الهاتف', city: 'المدينة', message: 'الرسالة' };
  const isValid = (field) => (field.name === 'phone' ? (field.value.match(/[\d\u0660-\u0669]/g) || []).length >= 7 : Boolean(field.value.trim()));

  form.addEventListener('submit', (e) => {
    e.preventDefault();
    let ok = true;
    for (const field of form.querySelectorAll('[required]')) {
      const valid = isValid(field);
      field.parentElement.classList.toggle('bad', !valid);
      if (!valid) ok = false;
    }
    if (!ok) {
      msg.textContent = 'من فضلك اكتب الاسم ورقم هاتف صحيح.';
      return;
    }
    const rows = [...new FormData(form)].filter(([, v]) => String(v).trim()).map(([k, v]) => `${labels[k]}: ${String(v).trim()}`);
    open(waUrl(rows.join('\n')), '_blank', 'noopener');
    msg.textContent = 'تم تجهيز طلبك في واتساب. اضغط إرسال هناك ليصلنا.';
    form.reset();
  });
}

function setupPrivacy() {
  const privacy = $('#privacy');
  document.querySelectorAll('[data-privacy]').forEach((b) => b.addEventListener('click', () => privacy.showModal()));
}

// Word-level masks only: splitting Arabic by letter would break the joined script
function splitWords() {
  for (const el of document.querySelectorAll('[data-split]')) {
    let i = 0;
    for (const node of [...el.childNodes]) {
      if (node.nodeType !== Node.TEXT_NODE) continue;
      const frag = document.createDocumentFragment();
      for (const word of node.textContent.trim().split(/\s+/)) {
        const outer = document.createElement('span');
        const inner = document.createElement('span');
        outer.className = 'w';
        inner.style.setProperty('--i', i++);
        inner.textContent = word;
        outer.append(inner);
        frag.append(outer, ' ');
      }
      node.replaceWith(frag);
    }
  }
  for (const el of document.querySelectorAll('[data-words]')) {
    const words = el.textContent.trim().split(/\s+/);
    const keys = (el.dataset.key || '').split('|').filter(Boolean);
    el.textContent = '';
    words.forEach((word) => {
      const span = document.createElement('span');
      span.textContent = word;
      if (keys.includes(word.replace(/[،.]/g, ''))) span.className = 'key';
      el.append(span, ' ');
    });
  }
  document.querySelectorAll('.vicon *').forEach((shape) => shape.setAttribute('pathLength', 1));
}

function countUp(el) {
  const target = Number(el.dataset.count);
  const decimals = el.dataset.count.includes('.') ? 1 : 0;
  const suffix = el.dataset.suffix || '';
  const started = performance.now();
  const step = (now) => {
    const t = clamp01((now - started) / 1400);
    el.textContent = (target * (1 - (1 - t) ** 3)).toFixed(decimals) + suffix;
    if (t < 1) requestAnimationFrame(step);
  };
  requestAnimationFrame(step);
}

// Elements re-arm once they drop below the viewport, so scrolling back down plays them again
function setupReveals() {
  const io = new IntersectionObserver((entries) => {
    for (const e of entries) {
      const counter = e.target.querySelector('[data-count]');
      if (e.isIntersecting) {
        e.target.classList.add('in');
        if (counter && !reduced) countUp(counter);
      } else if (e.boundingClientRect.top > 0) {
        e.target.classList.remove('in');
      }
    }
  }, { rootMargin: '0px 0px -8% 0px' });
  document.querySelectorAll('[data-in]').forEach((el) => io.observe(el));
}

function setupCards() {
  if (!matchMedia('(hover: hover)').matches || reduced) return;
  for (const card of document.querySelectorAll('.vcard')) {
    card.addEventListener('pointermove', (e) => {
      const r = card.getBoundingClientRect();
      const x = (e.clientX - r.left) / r.width;
      const y = (e.clientY - r.top) / r.height;
      card.style.setProperty('--mx', `${x * 100}%`);
      card.style.setProperty('--my', `${y * 100}%`);
      card.style.setProperty('--ry', `${(x - 0.5) * 12}deg`);
      card.style.setProperty('--rx', `${(0.5 - y) * 12}deg`);
    });
    card.addEventListener('pointerleave', () => {
      card.style.setProperty('--rx', '0deg');
      card.style.setProperty('--ry', '0deg');
    });
  }
}

function setupWhy() {
  const items = [...document.querySelectorAll('#whyList li')];
  const setActive = (i) => {
    activeWhy = i;
    items.forEach((li, j) => li.classList.toggle('is-on', j === i));
    scene?.setFocus(i);
  };
  const io = new IntersectionObserver((entries) => {
    for (const e of entries) if (e.isIntersecting) setActive(items.indexOf(e.target));
  }, { rootMargin: '-45% 0px -45% 0px' });
  items.forEach((li, i) => {
    io.observe(li);
    li.addEventListener('pointerenter', () => setActive(i));
    li.addEventListener('focus', () => setActive(i));
  });
  new IntersectionObserver(([e]) => {
    if (e.isIntersecting) return;
    activeWhy = -1;
    scene?.setFocus(-1);
  }).observe($('#why'));
}

function setupScroll() {
  const top = $('#top');
  const about = $('#about');
  const why = $('#why');
  const paper = $('.paper');
  const products = $('#products');
  const track = $('#track');
  const canvas = $('#gl');
  const wordBlocks = [...document.querySelectorAll('[data-words]')].map((el) => ({ el, words: [...el.children] }));
  const curtains = [...document.querySelectorAll('[data-curtain]')];
  const hub = setupHub();
  const progress = $('#progress');
  const navLinks = [...document.querySelectorAll('.top__nav a')].map((a) => ({ a, section: $(a.getAttribute('href')) }));

  const measure = () => {
    const travel = phoneLayout.matches ? 0 : Math.max(0, track.scrollWidth - innerWidth);
    products.style.setProperty('--travel', `${travel}px`);
    track.style.transform = '';
  };

  let queued = false;
  let lastY = 0;
  let lastWidth = innerWidth;
  const update = () => {
    queued = false;
    const vh = innerHeight;
    const paperTop = paper.getBoundingClientRect().top;
    const paperBottom = paper.getBoundingClientRect().bottom;
    const edge = top.offsetHeight / 2;

    top.classList.toggle('scrolled', scrollY > 40);
    // On phones the header steps aside while reading down and returns on the way up
    top.classList.toggle('hide', phoneLayout.matches && scrollY > lastY && scrollY > 240);
    lastY = scrollY;
    top.classList.toggle('on-paper', paperTop <= edge && paperBottom > edge);

    const scrollable = document.documentElement.scrollHeight - vh;
    progress.style.setProperty('--p', scrollable > 0 ? clamp01(scrollY / scrollable) : 0);

    // The section filling the upper part of the screen is the one marked in the menu
    let current = navLinks[0];
    for (const link of navLinks) if (link.section.getBoundingClientRect().top <= vh * 0.35) current = link;
    for (const link of navLinks) link.a.classList.toggle('is-on', link === current);

    hub.update(vh);

    for (const el of curtains) {
      const t = el.getBoundingClientRect().top;
      if (t > vh * 1.1 || t < -vh) continue;
      el.style.setProperty('--curtain', reduced ? 0 : clamp01((t - vh * 0.1) / (vh * 0.8)).toFixed(3));
    }

    if (!phoneLayout.matches) {
      const r = products.getBoundingClientRect();
      const span = r.height - vh;
      track.style.transform = span > 0 ? `translateX(${clamp01(-r.top / span) * span}px)` : '';
    }

    // Mission text lights up word by word as it crosses the screen
    for (const { el, words } of wordBlocks) {
      const r = el.getBoundingClientRect();
      if (r.bottom < -vh || r.top > vh * 2) continue;
      const p = clamp01((vh * 0.9 - r.top) / (vh * 0.5 + r.height));
      words.forEach((w, i) => w.classList.toggle('lit', reduced || i / words.length < p));
    }

    if (scene) {
      const start = about.offsetTop * 0.15;
      const end = why.offsetTop - vh * 0.2;
      scene.setBuild(clamp01((scrollY - start) / (end - start)));
      scene.setHidden(paperTop <= 0);
      // Behind text on a phone the filter dims, then returns for the "why" cards
      if (phoneLayout.matches) {
        const leaveHero = clamp01(scrollY / (vh * 0.65));
        const reachWhy = clamp01((vh * 0.15 - why.getBoundingClientRect().top) / (vh * 0.35));
        canvas.style.opacity = 1 - 0.74 * leaveHero + 0.5 * reachWhy;
      } else {
        canvas.style.opacity = '';
      }
    }
  };
  const request = () => {
    if (queued) return;
    queued = true;
    requestAnimationFrame(update);
  };

  addEventListener('scroll', request, { passive: true });
  addEventListener('resize', () => {
    // Phone browsers fire resize when the address bar slides; only a real width change matters
    if (phoneLayout.matches && innerWidth === lastWidth) return;
    lastWidth = innerWidth;
    measure();
    scene?.resize();
    mini?.resize();
    hub.layout();
    logo?.resize();
    request();
  });
  addEventListener('pointermove', (e) => {
    const x = (e.clientX / innerWidth) * 2 - 1;
    const y = (e.clientY / innerHeight) * 2 - 1;
    scene?.setPointer(x, y);
  }, { passive: true });
  document.fonts?.ready.then(measure);
  measure();
  return request;
}

function noScene() {
  $('#gl').remove();
  document.documentElement.classList.add('no-3d');
}

// The 3D bundle is the only heavy file, so it loads after the page is already usable
function loadScene() {
  return new Promise((done) => {
    const script = document.createElement('script');
    script.src = 'assets/scene.js';
    script.onerror = () => {
      noScene();
      done();
    };
    script.onload = () => {
      try {
        scene = window.DFIL_createScene($('#gl'), { still: reduced });
        if (activeWhy >= 0) scene.setFocus(activeWhy);
        // On a slow connection the loader may already have let the visitor in
        if (document.documentElement.classList.contains('ready')) scene.intro();
        setupLogo();
        setupMini();
      } catch (err) {
        console.error(err);
        noScene();
      }
      done();
    };
    document.head.append(script);
  });
}

// The filter at the centre of section 4 has its own small canvas, built only as the visitor nears it
function setupMini() {
  const core = $('.hub__core');
  new IntersectionObserver(([e], observer) => {
    if (!e.isIntersecting) return;
    mini = window.DFIL_createMini($('#mini3d'), { still: reduced });
    observer.disconnect();
    new IntersectionObserver(([v]) => mini.setActive(v.isIntersecting)).observe(core);
  }, { rootMargin: '150% 0px' }).observe(core);
}

// Gold lines run from the filter to each field of use; each field lights up when its line arrives
function setupHub() {
  const section = $('#uses');
  const box = $('#hub');
  const svg = $('#hubLines');
  const core = $('.hub__core');
  const nodes = [...box.querySelectorAll('.hub__nodes li')];
  const paths = nodes.map(() => {
    const path = document.createElementNS('http://www.w3.org/2000/svg', 'path');
    path.setAttribute('pathLength', 1);
    svg.append(path);
    return path;
  });
  let laidOut = false;

  const layout = () => {
    const b = box.getBoundingClientRect();
    const c = core.getBoundingClientRect();
    const cx = c.left + c.width / 2 - b.left;
    const cy = c.top + c.height / 2 - b.top;
    svg.setAttribute('viewBox', `0 0 ${b.width} ${b.height}`);
    nodes.forEach((node, i) => {
      const d = node.querySelector('.hub__dot').getBoundingClientRect();
      const x = d.left + d.width / 2 - b.left;
      const y = d.top + d.height / 2 - b.top;
      if (phoneLayout.matches) {
        // From under the filter, curve across to the start edge, then straight down to this field
        const start = c.bottom - b.top - c.height * 0.12;
        paths[i].setAttribute('d', `M${cx} ${start} C ${cx} ${start + 34}, ${x} ${start + 14}, ${x} ${start + 56} L ${x} ${y}`);
      } else {
        paths[i].setAttribute('d', `M${cx} ${cy} C ${(cx + x) / 2} ${cy}, ${(cx + x) / 2} ${y}, ${x} ${y}`);
      }
    });
    laidOut = true;
  };

  return {
    layout,
    update(vh) {
      const r = section.getBoundingClientRect();
      if (r.bottom < -vh || r.top > vh * 1.5) return;
      if (!laidOut) layout();
      const p = reduced
        ? 1
        : phoneLayout.matches
          ? clamp01((vh * 0.8 - r.top) / (r.height * 0.85))
          : clamp01(-r.top / (r.height - vh));
      nodes.forEach((node, i) => {
        // On a phone each line completes as its own field reaches the lower part of the screen
        const k = phoneLayout.matches && !reduced
          ? clamp01((vh * 0.92 - node.getBoundingClientRect().top) / (vh * 0.3))
          : clamp01(p * 5.2 - i * 1.1 - 0.35);
        paths[i].style.strokeDashoffset = 1 - k;
        node.classList.toggle('on', k > 0.97);
      });
      mini?.setProgress(p);
    }
  };
}

// The closing logo has its own small canvas too
function setupLogo() {
  const stage = $('#logoStage');
  // Built well ahead of arrival so its shaders are ready; the entrance only starts once it is in view
  new IntersectionObserver(([e], observer) => {
    if (!e.isIntersecting) return;
    logo = window.DFIL_createLogo($('#logo3d'), { still: reduced });
    observer.disconnect();
    new IntersectionObserver(([v]) => logo.setActive(v.isIntersecting), { threshold: 0.3 }).observe(stage);
  }, { rootMargin: '150% 0px' }).observe(stage);
}

// Counter runs from 000 to 100 and finishes once fonts and the 3D scene are in, or the time cap passes
function runLoader(ready) {
  const el = $('#loader');
  const count = $('#loaderCount');
  const line = $('#loaderLine');
  const minTime = reduced ? 300 : 1300;
  let isReady = false;
  ready.then(() => (isReady = true));
  let elapsed = 0;
  let last = performance.now();

  const step = (now) => {
    // Capped per frame so a blocking 3D setup can't make the counter jump straight to 100
    elapsed += Math.min(now - last, 50);
    last = now;
    const t = clamp01(elapsed / minTime);
    // Holds at 90 if loading runs longer than the minimum time
    const value = isReady ? t : Math.min(t, 0.9);
    count.textContent = String(Math.round(value * 100)).padStart(3, '0');
    line.style.transform = `scaleX(${value})`;
    if (value < 1) {
      requestAnimationFrame(step);
      return;
    }
    el.classList.add('done');
    document.documentElement.classList.add('ready');
    scene?.intro();
    setTimeout(() => el.remove(), 700);
  };
  requestAnimationFrame(step);
}

scrollTo({ top: 0, behavior: 'instant' });
renderContact();
setupForm();
splitWords();
setupReveals();
setupCards();
setupWhy();
setupPrivacy();
const refresh = setupScroll();
$('#year').textContent = new Date().getFullYear();

const fontsReady = Promise.race([document.fonts.ready, new Promise((r) => setTimeout(r, 2500))]);
// Nobody waits on the loader for more than 3 seconds; a late 3D scene simply builds itself on arrival
const atMost = new Promise((r) => setTimeout(r, 3000));
runLoader(Promise.race([Promise.all([fontsReady, loadScene().then(refresh)]), atMost]));

if (location.search.includes('debug')) window.__dfil = { get scene() { return scene; }, get logo() { return logo; } };

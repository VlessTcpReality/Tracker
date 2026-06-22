(() => {
'use strict';

const ICONS_POOL = ['🍎','🌙','😊','💪','📚','💧','☕','🧘','🏃','🎵','✏️','💼','🌿','🔥','🌊','⭐','🎨','💤','🥗','🚶'];
const COLORS_POOL = ['#ffb3b3','#ffd6a5','#fdffb6','#caffbf','#9bf6ff','#a0c4ff','#bdb2ff','#ffc6ff','#ffadad','#a8e6cf','#dcedc1','#ffd3b6'];
const COLOR_NAMES = ['Розовый','Персиковый','Лимонный','Мятный','Голубой','Синий','Сиреневый','Лавандовый','Коралловый','Нефритовый','Фисташковый','Абрикосовый'];
const THEMES = [
  { id: 'light', label: 'Светлая', swatch: ['#f5f3ef','#b8a8ff','#22223b'] },
  { id: 'dark', label: 'Тёмная', swatch: ['#1f1d29','#a896ff','#f5f3ef'] },
  { id: 'summer', label: 'Лето', swatch: ['#fff8d6','#5bc0d6','#1a4d5c'] },
  { id: 'autumn', label: 'Осень', swatch: ['#f4e3c4','#d97a3c','#4a2a1a'] },
  { id: 'winter', label: 'Зима', swatch: ['#e6eef7','#5a8ec6','#1a2940'] },
  { id: 'spring', label: 'Весна', swatch: ['#e8f5d6','#5cb874','#1a4530'] }
];
const DB_NAME = 'tracker-db';
const DB_VERSION = 1;
const MAX_CATEGORIES = 12;
const MAX_TEXT = 700;
const MAX_RADIO_LABEL = 100;
const MAX_NAME = 50;
const DAILY_QUOTES = [
  'Маленькие шаги каждый день складываются в большой путь.',
  'Заметить своё состояние — уже половина дела.',
  'Прогресс важнее идеала.',
  'Сегодняшние данные — завтрашняя ясность.',
  'То, что измеряешь, тем и управляешь.',
  'Привычка строится не силой воли, а повторением.',
  'Хороший день начинается с честного взгляда на себя.',
  'Спокойствие — тоже результат, который стоит отмечать.',
  'Маленькая запись сегодня экономит большое раздумье завтра.',
  'Динамика важнее моментального снимка.',
  'Забота о себе начинается с внимания к мелочам.',
  'Каждое событие — кусочек общей картины.',
  'Отдых — такая же часть прогресса, как и действие.',
  'Лучшее время для заметки — сразу, пока свежо.',
  'Регулярность побеждает интенсивность.'
];

const BUILTIN = [
  {
    id: 'builtin-food',
    name: 'Еда',
    type: 'built-in',
    icon: '🍎',
    color: '#ffd6a5',
    hasTextField: true, hasRadio: false, hasSlider: false, hasDuration: false,
    radioOptions: [], sliderLabel: '',
    createdAt: '2020-01-01T00:00:00.000Z'
  },
  {
    id: 'builtin-mood',
    name: 'Настроение',
    type: 'built-in',
    icon: '😊',
    color: '#bdb2ff',
    hasTextField: true, hasRadio: true, hasSlider: true, hasDuration: false,
    radioOptions: ['Позитивные эмоции', 'Негативные эмоции'],
    sliderLabel: 'Интенсивность',
    createdAt: '2020-01-01T00:00:00.000Z'
  },
  {
    id: 'builtin-sleep',
    name: 'Сон',
    type: 'built-in',
    icon: '🌙',
    color: '#a0c4ff',
    hasTextField: true, hasRadio: false, hasSlider: true, hasDuration: true,
    radioOptions: [],
    sliderLabel: 'Качество сна',
    createdAt: '2020-01-01T00:00:00.000Z'
  }
];

class Bus extends EventTarget {
  on(name, fn) { this.addEventListener(name, fn); return () => this.removeEventListener(name, fn); }
  emit(name, detail) { this.dispatchEvent(new CustomEvent(name, { detail })); }
}
const bus = new Bus();

const uid = () => (crypto.randomUUID ? crypto.randomUUID() : 'id-' + Date.now() + '-' + Math.random().toString(36).slice(2, 10));
const eh = (s) => String(s ?? '').replace(/[&<>"']/g, c => ({ '&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;' }[c]));
const ea = (s) => eh(s);
const clamp = (n, mi, ma) => Math.max(mi, Math.min(ma, n));
const todayISO = () => new Date().toISOString();
const isoDay = (iso) => iso.slice(0, 10);
const parseDuration = (str) => {
  if (!str) return null;
  const m = String(str).split(/[,.:]/);
  const h = parseInt(m[0], 10);
  const mi = parseInt(m[1] ?? '0', 10);
  if (Number.isNaN(h) || Number.isNaN(mi)) return null;
  const totalMin = Math.max(0, h) * 60 + Math.max(0, mi);
  return totalMin;
};
const durationToHours = (str) => {
  const tot = parseDuration(str);
  return tot == null ? null : tot / 60;
};
const formatDateLabel = (dayIso) => {
  const d = new Date(dayIso + 'T00:00:00');
  const today = new Date(); today.setHours(0,0,0,0);
  const yest = new Date(today); yest.setDate(yest.getDate() - 1);
  if (d.getTime() === today.getTime()) return 'Сегодня';
  if (d.getTime() === yest.getTime()) return 'Вчера';
  return d.toLocaleDateString('ru-RU', { day: 'numeric', month: 'long', weekday: 'short' });
};
const formatTime = (iso) => new Date(iso).toLocaleTimeString('ru-RU', { hour: '2-digit', minute: '2-digit' });
const formatDateRu = (dayIso) => new Date(dayIso + 'T00:00:00').toLocaleDateString('ru-RU', { day:'numeric', month:'long', year:'numeric' });
const localDayKey = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};
const quoteForDate = (isoDate) => {
  let sum = 0;
  for (let i = 0; i < isoDate.length; i++) sum += isoDate.charCodeAt(i);
  return DAILY_QUOTES[sum % DAILY_QUOTES.length];
};

const syncTabSelection = (buttons, activeBtn) => {
  buttons.forEach(b => {
    const active = b === activeBtn;
    b.setAttribute('aria-selected', active ? 'true' : 'false');
    b.tabIndex = active ? 0 : -1;
  });
};
const wireTablistKeyboard = (container, getButtons, onActivate) => {
  container.addEventListener('keydown', (e) => {
    if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return;
    e.preventDefault();
    const buttons = getButtons();
    const from = buttons.indexOf(document.activeElement);
    if (from === -1) return;
    const dir = e.key === 'ArrowRight' ? 1 : -1;
    const next = buttons[(from + dir + buttons.length) % buttons.length];
    next.focus();
    onActivate(next);
  });
};

class DB {
  #db = null;
  #ready = null;

  open() {
    if (this.#ready) return this.#ready;
    this.#ready = new Promise((resolve, reject) => {
      const req = indexedDB.open(DB_NAME, DB_VERSION);
      req.onupgradeneeded = (e) => {
        const db = e.target.result;
        if (!db.objectStoreNames.contains('categories')) db.createObjectStore('categories', { keyPath: 'id' });
        if (!db.objectStoreNames.contains('events')) {
          const st = db.createObjectStore('events', { keyPath: 'id' });
          st.createIndex('byTimestamp', 'timestamp');
          st.createIndex('byCategory', 'categoryId');
        }
        if (!db.objectStoreNames.contains('settings')) db.createObjectStore('settings', { keyPath: 'key' });
      };
      req.onsuccess = () => { this.#db = req.result; resolve(this.#db); };
      req.onerror = () => reject(req.error);
    });
    return this.#ready;
  }

  async #tx(store, mode = 'readonly') {
    const db = await this.open();
    return db.transaction(store, mode).objectStore(store);
  }

  #wrap(req) {
    return new Promise((resolve, reject) => {
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error);
    });
  }

  async getAll(store) {
    const st = await this.#tx(store);
    return this.#wrap(st.getAll());
  }
  async put(store, value) {
    const st = await this.#tx(store, 'readwrite');
    return this.#wrap(st.put(value));
  }
  async putMany(store, values) {
    const db = await this.open();
    return new Promise((resolve, reject) => {
      const tx = db.transaction(store, 'readwrite');
      const st = tx.objectStore(store);
      values.forEach(v => st.put(v));
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  }
  async delete(store, key) {
    const st = await this.#tx(store, 'readwrite');
    return this.#wrap(st.delete(key));
  }
  async deleteWhere(store, predicate) {
    const db = await this.open();
    return new Promise((resolve, reject) => {
      const tx = db.transaction(store, 'readwrite');
      const st = tx.objectStore(store);
      const req = st.openCursor();
      let removed = 0;
      req.onsuccess = () => {
        const cur = req.result;
        if (cur) {
          if (predicate(cur.value)) { cur.delete(); removed++; }
          cur.continue();
        } else { resolve(removed); }
      };
      req.onerror = () => reject(req.error);
      tx.onerror = () => reject(tx.error);
    });
  }
  async runTx(storeNames, mode, fn) {
    const db = await this.open();
    return new Promise((resolve, reject) => {
      const tx = db.transaction(storeNames, mode);
      const stores = Object.fromEntries(storeNames.map(name => [name, tx.objectStore(name)]));
      let result;
      try {
        result = fn(stores);
      } catch (err) {
        tx.abort();
        reject(err);
        return;
      }
      tx.oncomplete = () => resolve(result);
      tx.onerror = () => reject(tx.error);
      tx.onabort = () => reject(tx.error ?? new Error('transaction aborted'));
    });
  }
}
const db = new DB();

class Store {
  #categories = [];
  #events = [];
  #settings = { theme: 'light', onboardingSeen: false, lastFilters: null, dailyQuote: null };
  #ready = null;

  init() {
    if (this.#ready) return this.#ready;
    this.#ready = (async () => {
      try {
        await db.open();
        const cats = await db.getAll('categories');
        if (!cats.length) {
          await db.putMany('categories', BUILTIN.map(c => structuredClone(c)));
          this.#categories = structuredClone(BUILTIN);
        } else {
          this.#categories = cats;
        }
        this.#events = await db.getAll('events');
        const sRaw = await db.getAll('settings');
        const map = Object.fromEntries(sRaw.map(s => [s.key, s.value]));
        this.#settings = { ...this.#settings, ...map };
      } catch (err) {
        bus.emit('app:toast', { msg: 'Не удалось загрузить данные' });
      }
    })();
    return this.#ready;
  }

  get categories() { return this.#categories.slice(); }
  get events() { return this.#events.slice(); }
  get settings() { return { ...this.#settings }; }

  categoryById(id) { return this.#categories.find(c => c.id === id) ?? null; }

  async addCategory(cat) {
    if (this.#categories.length >= MAX_CATEGORIES) throw new Error('limit');
    await db.put('categories', cat);
    this.#categories.push(cat);
    bus.emit('app:data-changed', { kind: 'categories' });
  }

  async deleteCategory(id, keepHistory) {
    if (this.#categories.length <= 1) throw new Error('min');
    const affected = this.#events.filter(e => e.categoryId === id);
    await db.runTx(['categories', 'events'], 'readwrite', (stores) => {
      stores.categories.delete(id);
      affected.forEach(e => {
        if (keepHistory) stores.events.put({ ...e, categoryDeleted: true });
        else stores.events.delete(e.id);
      });
    });
    this.#events = keepHistory
      ? this.#events.map(e => e.categoryId === id ? { ...e, categoryDeleted: true } : e)
      : this.#events.filter(e => e.categoryId !== id);
    this.#categories = this.#categories.filter(c => c.id !== id);
    bus.emit('app:data-changed', { kind: 'categories' });
    bus.emit('app:data-changed', { kind: 'events' });
  }

  async addEvent(ev) {
    await db.put('events', ev);
    this.#events.push(ev);
    bus.emit('app:data-changed', { kind: 'events' });
  }

  async deleteEvent(id) {
    await db.delete('events', id);
    this.#events = this.#events.filter(e => e.id !== id);
    bus.emit('app:data-changed', { kind: 'events' });
  }

  async updateCategory(cat) {
    await db.put('categories', cat);
    const idx = this.#categories.findIndex(c => c.id === cat.id);
    if (idx !== -1) this.#categories[idx] = cat;
    bus.emit('app:data-changed', { kind: 'categories' });
  }

  async updateEvent(ev) {
    await db.put('events', ev);
    const idx = this.#events.findIndex(e => e.id === ev.id);
    if (idx !== -1) this.#events[idx] = ev;
    bus.emit('app:data-changed', { kind: 'events' });
  }

  async setSetting(key, value) {
    await db.put('settings', { key, value });
    this.#settings = { ...this.#settings, [key]: value };
    if (key === 'theme') bus.emit('app:theme-changed', { theme: value });
  }

  async clearAll() {
    const customs = this.#categories.filter(c => c.type !== 'built-in');
    const missing = BUILTIN.filter(b => !this.#categories.find(c => c.id === b.id)).map(b => structuredClone(b));
    await db.runTx(['categories', 'events'], 'readwrite', (stores) => {
      customs.forEach(c => stores.categories.delete(c.id));
      missing.forEach(m => stores.categories.put(m));
      stores.events.clear();
    });
    this.#categories = this.#categories.filter(c => c.type === 'built-in').concat(missing);
    this.#events = [];
    bus.emit('app:data-changed', { kind: 'categories' });
    bus.emit('app:data-changed', { kind: 'events' });
  }

  async clearBefore(dayIso) {
    const cutoff = new Date(dayIso + 'T00:00:00').toISOString();
    const removed = await db.deleteWhere('events', e => e.timestamp < cutoff);
    this.#events = this.#events.filter(e => e.timestamp >= cutoff);
    bus.emit('app:data-changed', { kind: 'events' });
    return removed;
  }

  async importBundle(bundle) {
    const incomingCats = Array.isArray(bundle.categories) ? bundle.categories : [];
    const incomingEvents = Array.isArray(bundle.events) ? bundle.events : [];
    const byName = new Map(this.#categories.map(c => [c.name.toLowerCase(), c]));
    const toReplace = [];
    const toAdd = [];
    for (const c of incomingCats) {
      const existing = byName.get(String(c.name ?? '').toLowerCase());
      if (existing) toReplace.push({ existing, incoming: c });
      else toAdd.push(c);
    }
    const finalCount = this.#categories.length + toAdd.length;
    if (finalCount > MAX_CATEGORIES) throw new Error('limit');

    const idMap = new Map();
    const allIncoming = [...toReplace.map(r => r.incoming), ...toAdd];
    const fixedCats = allIncoming.map(c => {
      const newId = c.id || uid();
      if (c.id) idMap.set(c.id, newId);
      return { ...c, id: newId, createdAt: c.createdAt || todayISO() };
    });
    const fixedEvents = incomingEvents
      .map(ev => ({ ev, newCatId: idMap.get(ev.categoryId) }))
      .filter(({ newCatId }) => newCatId)
      .map(({ ev, newCatId }) => ({ ...ev, id: ev.id || uid(), categoryId: newCatId }));

    await db.runTx(['categories', 'events'], 'readwrite', (stores) => {
      toReplace.forEach(({ existing }) => {
        stores.categories.delete(existing.id);
        this.#events.filter(e => e.categoryId === existing.id).forEach(e => stores.events.delete(e.id));
      });
      fixedCats.forEach(c => stores.categories.put(c));
      fixedEvents.forEach(e => stores.events.put(e));
    });

    this.#categories = this.#categories
      .filter(c => !toReplace.find(r => r.existing.id === c.id))
      .concat(fixedCats);
    this.#events = this.#events
      .filter(e => !toReplace.find(r => r.existing.id === e.categoryId))
      .concat(fixedEvents);
    bus.emit('app:data-changed', { kind: 'categories' });
    bus.emit('app:data-changed', { kind: 'events' });
  }

  buildExport(fromIso, toIso) {
    let evs = this.#events;
    if (fromIso) evs = evs.filter(e => e.timestamp >= fromIso + 'T00:00:00.000Z');
    if (toIso) evs = evs.filter(e => e.timestamp <= toIso + 'T23:59:59.999Z');
    return {
      version: 1,
      exportedAt: todayISO(),
      categories: structuredClone(this.#categories),
      events: structuredClone(evs)
    };
  }
}
const store = new Store();

class ToastBlock {
  #host;
  #queue = [];
  constructor(host) {
    this.#host = host;
    bus.on('app:toast', (e) => this.#show(e.detail));
  }
  #show({ msg, dur = 2400 }) {
    const el = document.createElement('div');
    el.className = 'toast';
    el.setAttribute('role', 'status');
    el.textContent = msg;
    this.#host.appendChild(el);
    bus.emit('app:announce', { msg });
    setTimeout(() => {
      el.classList.add('is-leaving');
      el.addEventListener('animationend', () => el.remove(), { once: true });
    }, dur);
  }
}

class AnnounceBlock {
  #polite;
  #assertive;
  constructor() {
    this.#polite = document.getElementById('aria-live-polite');
    this.#assertive = document.getElementById('aria-live-assertive');
    bus.on('app:announce', (e) => this.#say(this.#polite, e.detail.msg));
    bus.on('app:announce-assertive', (e) => this.#say(this.#assertive, e.detail.msg));
  }
  #say(region, msg) {
    if (!region) return;
    region.textContent = '';
    queueMicrotask(() => { region.textContent = msg; });
  }
}

class ConfirmBlock {
  #dlg;
  #title;
  #text;
  #yesBtn;
  #cancelBtn;
  #checkWrap;
  #checkbox;
  #checkLabel;
  #onYes = null;
  #returnFocusId = null;

  constructor() {
    this.#dlg = document.getElementById('confirm-dialog');
    this.#title = this.#dlg.querySelector('#confirm-title');
    this.#text = this.#dlg.querySelector('[data-confirm-text]');
    this.#yesBtn = this.#dlg.querySelector('[data-confirm-yes]');
    this.#cancelBtn = this.#dlg.querySelector('[data-confirm-cancel]');
    this.#checkWrap = this.#dlg.querySelector('[data-confirm-check]');
    this.#checkbox = this.#dlg.querySelector('[data-confirm-checkbox]');
    this.#checkLabel = this.#dlg.querySelector('[data-confirm-check-label]');
    this.#yesBtn.addEventListener('click', () => this.#confirm());
    this.#cancelBtn.addEventListener('click', () => this.#close());
    this.#dlg.addEventListener('close', () => this.#restoreFocus());
    this.#dlg.addEventListener('cancel', (e) => { e.preventDefault(); this.#close(); });
    bus.on('app:confirm', (e) => this.#open(e.detail));
  }

  #open({ title, text, yesText = 'Удалить', cancelText = 'Отмена', danger = true, check = null, returnFocusId = null, onYes }) {
    this.#title.textContent = title;
    this.#text.textContent = text;
    this.#yesBtn.textContent = yesText;
    this.#cancelBtn.textContent = cancelText;
    this.#yesBtn.classList.toggle('btn-danger', danger);
    this.#yesBtn.classList.toggle('btn-primary', !danger);
    if (check) {
      this.#checkWrap.hidden = false;
      this.#checkbox.checked = !!check.defaultChecked;
      this.#checkLabel.textContent = check.label;
    } else {
      this.#checkWrap.hidden = true;
      this.#checkbox.checked = false;
    }
    this.#onYes = onYes;
    this.#returnFocusId = returnFocusId;
    document.getElementById('main-content').setAttribute('inert', '');
    this.#dlg.showModal();
    setTimeout(() => this.#cancelBtn.focus(), 50);
  }

  #confirm() {
    const checked = this.#checkbox.checked;
    const fn = this.#onYes;
    this.#close();
    if (typeof fn === 'function') fn(checked);
  }

  #close() {
    document.getElementById('main-content').removeAttribute('inert');
    if (this.#dlg.open) this.#dlg.close();
  }

  #restoreFocus() {
    if (this.#returnFocusId) {
      const el = document.getElementById(this.#returnFocusId);
      el?.focus?.();
    }
  }
}

class NavigationBlock {
  #screens = new Map();
  #tabs;
  #tabBar;
  #current = 'home';
  #depth = 0;
  #screensRoot;
  static #TAB_SCREENS = new Set(['home', 'history', 'charts']);

  constructor() {
    this.#screensRoot = document.getElementById('main-content');
    document.querySelectorAll('.screen').forEach(el => {
      const id = el.id.replace('screen-', '');
      this.#screens.set(id, el);
    });
    this.#tabBar = document.querySelector('.tab-bar');
    this.#tabs = Array.from(this.#tabBar.querySelectorAll('.tab-btn'));
    this.#tabs.forEach(btn => btn.addEventListener('click', () => this.go(btn.dataset.tab)));
    wireTablistKeyboard(this.#tabBar, () => this.#tabs, (btn) => this.go(btn.dataset.tab));
    document.addEventListener('click', this.#handleDelegated);
    window.addEventListener('popstate', (e) => {
      this.#depth = Math.max(0, this.#depth - 1);
      const scr = e.state?.screen ?? 'home';
      this.#render(scr, null);
    });
    bus.on('app:navigate', (e) => this.go(e.detail.screen, e.detail.payload, e.detail.force));
  }

  #handleDelegated = (e) => {
    const t = e.target.closest('[data-action]');
    if (!t) return;
    const action = t.dataset.action;
    if (action === 'back') { e.preventDefault(); this.back(); }
  };

  initial(screen) {
    this.#render(screen, null, true);
  }

  go(screen, payload = null, force = false) {
    if (screen === this.#current && !force) {
      if (payload) bus.emit('app:screen-payload', { screen, payload });
      return;
    }
    history.pushState({ screen }, '', '#' + screen);
    this.#depth++;
    this.#render(screen, payload);
  }

  back() {
    if (this.#depth > 0) {
      history.back();
    } else {
      this.go('home');
    }
  }

  #render(screen, payload, replace = false) {
    const run = () => {
      this.#screens.forEach((el, id) => { el.hidden = id !== screen; });
      this.#current = screen;
      syncTabSelection(this.#tabs, this.#tabs.find(btn => btn.dataset.tab === screen) ?? null);
      this.#tabBar.hidden = !NavigationBlock.#TAB_SCREENS.has(screen);
      this.#screensRoot.focus({ preventScroll: true });
      window.scrollTo({ top: 0, behavior: 'instant' });
      bus.emit('app:screen-enter', { screen, payload });
    };
    if (document.startViewTransition && !replace) {
      document.startViewTransition(() => run());
    } else {
      run();
    }
  }
}

class OnboardingBlock {
  #root;
  #index = 0;
  #prevBtn;
  #nextBtn;
  #finishBtn;
  #slides = [
    { ico: '✨', title: 'Привет', text: 'Это твой трекер состояний. Здесь ты в пару касаний фиксируешь, что произошло, и видишь, как меняется твоё состояние со временем.' },
    { ico: '➕', title: 'Зафиксируй событие за пару секунд', text: 'На Главной нажми на плитку категории — откроется форма с уже выбранной категорией. Или жми «Добавить событие» и выбери категорию вручную.' },
    { ico: '🎨', title: 'Создавай свои категории', text: 'На Главной есть кнопка «Создать категорию». Включай нужные поля: текст, варианты выбора, шкалу 1–5 или длительность.' },
    { ico: '≡', title: 'Смотри историю и фильтруй', text: 'Вкладка «История» — все твои события по датам. Жми на иконку фильтров справа сверху, чтобы выбрать категорию, период или сортировку.' },
    { ico: '◊', title: 'Анализируй динамику', text: 'Вкладка «Графики» покажет, как меняются твои состояния. Переключай период: день, неделя, месяц или всё время.' },
    { ico: '⚙', title: 'Настрой под себя', text: 'В Настройках — 6 тем оформления, экспорт и импорт данных, а ещё очистка истории.' }
  ];

  constructor(root) {
    this.#root = root;
    this.#render();
    this.#prevBtn = this.#root.querySelector('[data-onb="prev"]');
    this.#nextBtn = this.#root.querySelector('[data-onb="next"]');
    this.#finishBtn = this.#root.querySelector('[data-onb="finish"]');
    this.#root.addEventListener('click', this.#onClick);
    this.#root.addEventListener('keydown', this.#onKey);
    this.#attachSwipe();
    this.#update();
    bus.on('app:screen-enter', (e) => {
      if (e.detail.screen === 'onboarding') {
        this.#index = 0;
        this.#update();
      }
    });
  }

  #render() {
    const slides = this.#slides.map((s, i) => `
      <article class="onb-slide ${i === 0 ? 'is-active' : ''}" data-slide="${i}" aria-hidden="${i === 0 ? 'false' : 'true'}">
        <div class="onb-slide-ico" aria-hidden="true">${eh(s.ico)}</div>
        <h2 class="onb-slide-title">${eh(s.title)}</h2>
        <p class="onb-slide-text">${eh(s.text)}</p>
      </article>
    `).join('');
    this.#root.innerHTML = `
      <div class="onb-stage">
        <div class="onb-track" role="region" aria-label="Шаг знакомства" data-track>${slides}</div>
      </div>
      <div class="onb-nav">
        <button class="icon-btn" type="button" data-onb="prev" aria-label="Предыдущий">←</button>
        <div class="onb-dots" data-dots aria-hidden="true">
          ${this.#slides.map((_, i) => `<span class="onb-dot ${i === 0 ? 'is-active' : ''}" data-dot="${i}"></span>`).join('')}
        </div>
        <button class="icon-btn" type="button" data-onb="next" aria-label="Следующий">→</button>
      </div>
      <div class="onb-final">
        <button class="btn btn-primary" type="button" data-onb="finish" disabled>Начать использование</button>
      </div>
    `;
  }

  #onClick = (e) => {
    const t = e.target.closest('[data-onb]');
    if (!t) return;
    const k = t.dataset.onb;
    if (k === 'prev') this.prev();
    else if (k === 'next') this.next();
    else if (k === 'finish') this.finish();
  };

  #onKey = (e) => {
    if (e.key === 'ArrowLeft') this.prev();
    else if (e.key === 'ArrowRight') this.next();
  };

  #attachSwipe() {
    let startX = 0, dx = 0, active = false;
    this.#root.addEventListener('touchstart', (e) => {
      startX = e.touches[0].clientX; active = true; dx = 0;
    }, { passive: true });
    this.#root.addEventListener('touchmove', (e) => {
      if (!active) return; dx = e.touches[0].clientX - startX;
    }, { passive: true });
    this.#root.addEventListener('touchend', () => {
      if (!active) return; active = false;
      if (Math.abs(dx) > 48) { if (dx < 0) this.next(); else this.prev(); }
    });
  }

  prev() { if (this.#index > 0) { this.#index--; this.#update(); } }
  next() { if (this.#index < this.#slides.length - 1) { this.#index++; this.#update(); } }

  #update() {
    this.#root.querySelectorAll('.onb-slide').forEach((el, i) => {
      const active = i === this.#index;
      el.classList.toggle('is-active', active);
      el.setAttribute('aria-hidden', active ? 'false' : 'true');
    });
    this.#root.querySelectorAll('.onb-dot').forEach((el, i) => {
      el.classList.toggle('is-active', i === this.#index);
    });
    const isLast = this.#index === this.#slides.length - 1;
    this.#prevBtn.disabled = this.#index === 0;
    this.#nextBtn.disabled = isLast;
    this.#finishBtn.disabled = !isLast;
    bus.emit('app:announce', { msg: `Шаг ${this.#index + 1} из ${this.#slides.length}: ${this.#slides[this.#index].title}` });
  }

  async finish() {
    if (this.#finishBtn.disabled) return;
    await store.setSetting('onboardingSeen', true);
    bus.emit('app:navigate', { screen: 'home' });
  }
}

class HomeBlock {
  #grid;
  #screen;
  #greeting;

  constructor() {
    this.#screen = document.getElementById('screen-home');
    this.#grid = this.#screen.querySelector('[data-home-grid]');
    this.#greeting = document.getElementById('home-title');
    this.#screen.addEventListener('click', this.#onClick);
    bus.on('app:screen-enter', (e) => { if (e.detail.screen === 'home') { this.render(); this.#updateGreeting(); } });
    bus.on('app:data-changed', () => { if (!this.#screen.hidden) this.render(); });
    bus.on('app:theme-changed', () => { if (!this.#screen.hidden) this.render(); });
    this.#updateGreeting();
  }

  async #updateGreeting() {
    const day = localDayKey();
    const cached = store.settings.dailyQuote;
    const text = cached?.date === day ? cached.text : quoteForDate(day);
    this.#greeting.textContent = text;
    if (cached?.date !== day) {
      try { await store.setSetting('dailyQuote', { date: day, text }); } catch (_) {}
    }
  }

  #onClick = (e) => {
    const tile = e.target.closest('[data-tile-cat]');
    if (tile) {
      const id = tile.dataset.tileCat;
      if (id === '__empty__') {
        if (store.categories.length >= MAX_CATEGORIES) {
          bus.emit('app:toast', { msg: 'Достигнут лимит в 12 категорий. Удали одну, чтобы создать новую' });
        } else {
          bus.emit('app:navigate', { screen: 'constructor' });
        }
        return;
      }
      bus.emit('app:navigate', { screen: 'add', payload: { categoryId: id }, force: true });
      return;
    }
    const act = e.target.closest('[data-action]');
    if (!act) return;
    const a = act.dataset.action;
    if (a === 'add-event') bus.emit('app:navigate', { screen: 'add', payload: { categoryId: null }, force: true });
    else if (a === 'create-category') {
      if (store.categories.length >= MAX_CATEGORIES) {
        bus.emit('app:toast', { msg: 'Достигнут лимит в 12 категорий. Удали одну, чтобы создать новую' });
        return;
      }
      bus.emit('app:navigate', { screen: 'constructor' });
    }
    else if (a === 'open-settings') bus.emit('app:navigate', { screen: 'settings' });
  };

  render() {
    const cats = store.categories;
    const now = Date.now();
    const cutoff = now - 30 * 24 * 60 * 60 * 1000;
    const counts = new Map();
    store.events.forEach(ev => {
      if (new Date(ev.timestamp).getTime() >= cutoff) {
        counts.set(ev.categoryId, (counts.get(ev.categoryId) ?? 0) + 1);
      }
    });
    const sorted = cats.slice().sort((a, b) => {
      const ca = counts.get(a.id) ?? 0;
      const cb = counts.get(b.id) ?? 0;
      if (cb !== ca) return cb - ca;
      return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
    });
    const visible = sorted.slice(0, 9);
    const emptyCount = Math.max(0, 9 - visible.length);
    const html = [
      ...visible.map(c => this.#tile(c, counts.get(c.id) ?? 0)),
      ...Array.from({ length: emptyCount }, () => this.#emptyTile())
    ].join('');
    this.#grid.innerHTML = html;
  }

  #tile(c, count) {
    return `<button class="bento-tile" type="button" data-tile-cat="${eh(c.id)}" style="--tile-color: ${eh(c.color)}33">
      <span class="bento-tile-ico" aria-hidden="true">${eh(c.icon)}</span>
      <span class="bento-tile-name">${eh(c.name)}</span>
      <span class="bento-tile-count">${count} за 30 дн.</span>
    </button>`;
  }

  #emptyTile() {
    return `<button class="bento-tile is-empty" type="button" data-tile-cat="__empty__" aria-label="Создать категорию">
      <span class="bento-tile-ico" aria-hidden="true">＋</span>
      <span class="bento-tile-name">Создать категорию</span>
      <span class="bento-tile-count">пусто</span>
    </button>`;
  }
}

class AddEventBlock {
  #screen;
  #form;
  #selectCat;
  #fieldsHost;
  #saveBtn;
  #currentCatId = null;
  #busy = false;

  constructor() {
    this.#screen = document.getElementById('screen-add');
    this.#form = this.#screen.querySelector('[data-add-form]');
    this.#selectCat = this.#form.querySelector('[data-field="category"]');
    this.#fieldsHost = this.#form.querySelector('[data-fields-host]');
    this.#saveBtn = this.#form.querySelector('[data-action="save-event"]');
    this.#form.addEventListener('submit', this.#onSubmit);
    this.#form.addEventListener('input', this.#onInput);
    this.#selectCat.addEventListener('change', () => {
      this.#currentCatId = this.#selectCat.value || null;
      this.#renderFields();
      this.#updateSaveState();
    });
    bus.on('app:screen-enter', (e) => {
      if (e.detail.screen === 'add') {
        this.#currentCatId = e.detail.payload?.categoryId ?? null;
        this.#renderCategorySelect();
        this.#renderFields();
        this.#updateSaveState();
      }
    });
  }

  #renderCategorySelect() {
    const cats = store.categories;
    const opts = ['<option value="">— Выбери категорию —</option>']
      .concat(cats.map(c => `<option value="${eh(c.id)}" ${c.id === this.#currentCatId ? 'selected' : ''}>${eh(c.icon)} ${eh(c.name)}</option>`));
    this.#selectCat.innerHTML = opts.join('');
  }

  #renderFields() {
    const cat = this.#currentCatId ? store.categoryById(this.#currentCatId) : null;
    if (!cat) {
      this.#fieldsHost.innerHTML = `<p class="hint">Выбери категорию, чтобы появились поля</p>`;
      return;
    }
    const parts = [];
    if (cat.hasTextField) {
      parts.push(`
        <label class="field-label" for="ev-text">Заметка</label>
        <textarea class="input" id="ev-text" maxlength="${MAX_TEXT}" data-ev="text" placeholder="Опционально"></textarea>
        <div class="char-counter" data-ev-counter>0 / ${MAX_TEXT}</div>
      `);
    }
    if (cat.hasRadio && cat.radioOptions?.length) {
      parts.push(`<span class="field-label">${eh(cat.name === 'Настроение' ? 'Тип' : 'Вариант')}</span>`);
      parts.push(`<div class="chips" role="radiogroup" aria-label="Вариант" data-ev-radio>`);
      cat.radioOptions.forEach((opt, i) => {
        parts.push(`<label class="chip"><input type="radio" name="ev-radio" value="${eh(opt)}"> ${eh(opt)}</label>`);
      });
      parts.push(`</div>`);
    }
    if (cat.hasSlider) {
      const lbl = cat.sliderLabel || 'Шкала';
      parts.push(`
        <div class="slider-control">
          <label class="field-label" for="ev-slider">${eh(lbl)}: <output data-ev-slider-out>3</output></label>
          <input type="range" id="ev-slider" min="1" max="5" step="1" value="3" data-ev="slider">
          <div class="slider-marks"><span>1</span><span>2</span><span>3</span><span>4</span><span>5</span></div>
        </div>
      `);
    }
    if (cat.hasDuration) {
      parts.push(`
        <span class="field-label">Длительность</span>
        <div class="duration-row">
          <label><span class="sub-label">Часы</span><input class="input" type="number" min="0" max="48" inputmode="numeric" data-ev="dur-h" placeholder="0"></label>
          <label><span class="sub-label">Минуты</span><input class="input" type="number" min="0" max="59" inputmode="numeric" data-ev="dur-m" placeholder="0"></label>
        </div>
      `);
    }
    this.#fieldsHost.innerHTML = parts.join('');
  }

  #onInput = (e) => {
    const t = e.target;
    if (t.dataset.ev === 'text') {
      const c = this.#fieldsHost.querySelector('[data-ev-counter]');
      if (c) c.textContent = `${t.value.length} / ${MAX_TEXT}`;
    } else if (t.dataset.ev === 'slider') {
      const out = this.#fieldsHost.querySelector('[data-ev-slider-out]');
      if (out) out.textContent = t.value;
    }
  };

  #updateSaveState() {
    this.#saveBtn.disabled = !this.#currentCatId || this.#busy;
  }

  #onSubmit = async (e) => {
    e.preventDefault();
    if (this.#busy) return;
    if (!this.#currentCatId) {
      bus.emit('app:toast', { msg: 'Выбери категорию' });
      this.#selectCat.focus();
      return;
    }
    const cat = store.categoryById(this.#currentCatId);
    if (!cat) return;
    this.#busy = true;
    this.#saveBtn.disabled = true;
    try {
      const ev = {
        id: uid(),
        categoryId: cat.id,
        categorySnapshot: { name: cat.name, icon: cat.icon, color: cat.color },
        categoryDeleted: false,
        timestamp: todayISO()
      };
      if (cat.hasTextField) {
        const t = this.#fieldsHost.querySelector('[data-ev="text"]')?.value?.trim() ?? '';
        if (t) ev.text = t.slice(0, MAX_TEXT);
      }
      if (cat.hasRadio) {
        const r = this.#fieldsHost.querySelector('[data-ev-radio] input:checked')?.value;
        if (r) ev.radioValue = r;
      }
      if (cat.hasSlider) {
        const s = parseInt(this.#fieldsHost.querySelector('[data-ev="slider"]')?.value ?? '', 10);
        if (!Number.isNaN(s)) ev.sliderValue = clamp(s, 1, 5);
      }
      if (cat.hasDuration) {
        const h = parseInt(this.#fieldsHost.querySelector('[data-ev="dur-h"]')?.value ?? '', 10);
        const m = parseInt(this.#fieldsHost.querySelector('[data-ev="dur-m"]')?.value ?? '', 10);
        if (!Number.isNaN(h) || !Number.isNaN(m)) {
          const totalMin = Math.max(0, Number.isFinite(h) ? h : 0) * 60 + Math.max(0, Number.isFinite(m) ? m : 0);
          if (totalMin > 0) ev.durationValue = `${Math.floor(totalMin / 60)},${totalMin % 60}`;
        }
      }
      await store.addEvent(ev);
      bus.emit('app:toast', { msg: 'Событие добавлено' });
      this.#form.reset();
      bus.emit('app:navigate', { screen: 'home' });
    } catch (err) {
      bus.emit('app:toast', { msg: 'Не удалось сохранить' });
    } finally {
      this.#busy = false;
      this.#updateSaveState();
    }
  };
}

class CategoryConstructorBlock {
  #screen;
  #form;
  #nameInput;
  #iconGrid;
  #colorGrid;
  #radioToggle;
  #radioBuilder;
  #sliderToggle;
  #sliderSub;
  #sliderLabelInput;
  #durToggle;
  #selectedIcon = ICONS_POOL[0];
  #selectedColor = COLORS_POOL[0];
  #radioItems = ['', ''];
  #busy = false;

  constructor() {
    this.#screen = document.getElementById('screen-constructor');
    this.#form = this.#screen.querySelector('[data-ctor-form]');
    this.#nameInput = this.#form.querySelector('#ctor-name');
    this.#iconGrid = this.#form.querySelector('[data-icon-grid]');
    this.#colorGrid = this.#form.querySelector('[data-color-grid]');
    this.#radioToggle = this.#form.querySelector('[data-toggle="radio"]');
    this.#radioBuilder = this.#form.querySelector('[data-radio-builder]');
    this.#sliderToggle = this.#form.querySelector('[data-toggle="slider"]');
    this.#sliderSub = this.#form.querySelector('[data-slider-sub]');
    this.#sliderLabelInput = this.#form.querySelector('#ctor-slider-label');
    this.#durToggle = this.#form.querySelector('[data-toggle="duration"]');
    this.#renderIcons();
    this.#renderColors();
    this.#bind();
    bus.on('app:screen-enter', (e) => { if (e.detail.screen === 'constructor') this.#reset(); });
  }

  #renderIcons() {
    this.#iconGrid.innerHTML = ICONS_POOL.map((ic, i) =>
      `<button class="icon-pick ${i === 0 ? 'is-active' : ''}" type="button" data-icon="${eh(ic)}" role="radio" aria-checked="${i === 0}" aria-label="Иконка ${eh(ic)}">${eh(ic)}</button>`
    ).join('');
  }
  #renderColors() {
    this.#colorGrid.innerHTML = COLORS_POOL.map((c, i) =>
      `<button class="color-pick ${i === 0 ? 'is-active' : ''}" type="button" data-color="${eh(c)}" role="radio" aria-checked="${i === 0}" aria-label="${eh(COLOR_NAMES[i])}" style="--c: ${eh(c)}"></button>`
    ).join('');
  }
  #renderRadioBuilder() {
    const rows = this.#radioItems.map((v, i) => `
      <div class="radio-builder-row">
        <input class="input" type="text" maxlength="${MAX_RADIO_LABEL}" value="${ea(v)}" data-radio-idx="${i}" placeholder="Вариант ${i + 1}" aria-label="Вариант ${i + 1}">
        ${this.#radioItems.length > 2 ? `<button class="icon-btn" type="button" data-radio-remove="${i}" aria-label="Удалить вариант">✕</button>` : ''}
      </div>
    `).join('');
    const addBtn = this.#radioItems.length < 5 ? `<button class="btn btn-ghost" type="button" data-radio-add>＋ Добавить вариант</button>` : '';
    this.#radioBuilder.innerHTML = rows + addBtn;
  }

  #bind() {
    this.#iconGrid.addEventListener('click', (e) => {
      const b = e.target.closest('[data-icon]');
      if (!b) return;
      this.#selectedIcon = b.dataset.icon;
      this.#iconGrid.querySelectorAll('.icon-pick').forEach(el => {
        const a = el.dataset.icon === this.#selectedIcon;
        el.classList.toggle('is-active', a);
        el.setAttribute('aria-checked', a);
      });
    });
    this.#colorGrid.addEventListener('click', (e) => {
      const b = e.target.closest('[data-color]');
      if (!b) return;
      this.#selectedColor = b.dataset.color;
      this.#colorGrid.querySelectorAll('.color-pick').forEach(el => {
        const a = el.dataset.color === this.#selectedColor;
        el.classList.toggle('is-active', a);
        el.setAttribute('aria-checked', a);
      });
    });
    this.#radioToggle.addEventListener('change', () => {
      const on = this.#radioToggle.checked;
      this.#radioBuilder.hidden = !on;
      if (on) this.#renderRadioBuilder();
    });
    this.#sliderToggle.addEventListener('change', () => { this.#sliderSub.hidden = !this.#sliderToggle.checked; });
    this.#radioBuilder.addEventListener('click', (e) => {
      const add = e.target.closest('[data-radio-add]');
      const rm = e.target.closest('[data-radio-remove]');
      if (add && this.#radioItems.length < 5) { this.#radioItems.push(''); this.#renderRadioBuilder(); }
      else if (rm && this.#radioItems.length > 2) {
        const i = parseInt(rm.dataset.radioRemove, 10);
        this.#radioItems.splice(i, 1);
        this.#renderRadioBuilder();
      }
    });
    this.#radioBuilder.addEventListener('input', (e) => {
      const t = e.target.closest('[data-radio-idx]');
      if (!t) return;
      const i = parseInt(t.dataset.radioIdx, 10);
      this.#radioItems[i] = t.value.slice(0, MAX_RADIO_LABEL);
    });
    this.#form.addEventListener('submit', this.#onSubmit);
  }

  #reset() {
    this.#form.reset();
    this.#selectedIcon = ICONS_POOL[0];
    this.#selectedColor = COLORS_POOL[0];
    this.#radioItems = ['', ''];
    this.#renderIcons();
    this.#renderColors();
    this.#renderRadioBuilder();
    this.#radioBuilder.hidden = true;
    this.#sliderSub.hidden = true;
  }

  #onSubmit = async (e) => {
    e.preventDefault();
    if (this.#busy) return;
    const name = this.#nameInput.value.trim();
    if (!name) {
      this.#nameInput.setAttribute('aria-invalid', 'true');
      this.#nameInput.focus();
      bus.emit('app:announce-assertive', { msg: 'Введи название категории' });
      return;
    }
    this.#nameInput.removeAttribute('aria-invalid');
    if (store.categories.length >= MAX_CATEGORIES) {
      bus.emit('app:toast', { msg: 'Достигнут лимит в 12 категорий. Удали одну, чтобы создать новую' });
      return;
    }
    const hasRadio = this.#radioToggle.checked;
    let radioOptions = [];
    if (hasRadio) {
      radioOptions = this.#radioItems.map(v => v.trim()).filter(Boolean).slice(0, 5);
      if (radioOptions.length < 2) {
        bus.emit('app:announce-assertive', { msg: 'Заполни минимум 2 варианта радиокнопок' });
        bus.emit('app:toast', { msg: 'Нужно минимум 2 варианта' });
        return;
      }
    }
    const cat = {
      id: uid(),
      name: name.slice(0, MAX_NAME),
      type: 'custom',
      icon: this.#selectedIcon,
      color: this.#selectedColor,
      hasTextField: true,
      hasRadio,
      radioOptions,
      hasSlider: this.#sliderToggle.checked,
      sliderLabel: this.#sliderToggle.checked ? (this.#sliderLabelInput.value.trim().slice(0, 30) || 'Шкала') : '',
      hasDuration: this.#durToggle.checked,
      createdAt: todayISO()
    };
    this.#busy = true;
    try {
      await store.addCategory(cat);
      bus.emit('app:toast', { msg: 'Категория создана' });
      bus.emit('app:navigate', { screen: 'home' });
    } catch (err) {
      bus.emit('app:toast', { msg: 'Не удалось создать категорию' });
    } finally {
      this.#busy = false;
    }
  };
}

class HistoryBlock {
  #screen;
  #list;
  #summary;
  #filters = {
    categoryIds: [],
    from: '',
    to: '',
    polarity: '',
    sort: 'desc'
  };

  constructor() {
    this.#screen = document.getElementById('screen-history');
    this.#list = this.#screen.querySelector('[data-history-list]');
    this.#summary = this.#screen.querySelector('[data-history-summary]');
    this.#screen.addEventListener('click', this.#onClick);
    bus.on('app:screen-enter', (e) => {
      if (e.detail.screen === 'history') {
        if (!this.#filters.__loaded) this.#loadFilters();
        this.render();
      }
    });
    bus.on('app:data-changed', () => { if (!this.#screen.hidden) this.render(); });
    bus.on('app:filters-apply', (e) => { this.#filters = { ...this.#filters, ...e.detail }; this.#persistFilters(); this.render(); });
    bus.on('app:filters-reset', () => { this.#filters = { categoryIds: [], from: '', to: '', polarity: '', sort: 'desc' }; this.#persistFilters(); this.render(); });
  }

  #loadFilters() {
    const s = store.settings.lastFilters;
    if (s) Object.assign(this.#filters, s);
    this.#filters.__loaded = true;
  }
  #persistFilters() {
    const f = { ...this.#filters };
    delete f.__loaded;
    store.setSetting('lastFilters', f);
  }

  getFilters() { return { ...this.#filters }; }

  #onClick = (e) => {
    const act = e.target.closest('[data-action]');
    if (act?.dataset.action === 'open-filters') {
      bus.emit('app:navigate', { screen: 'filters' });
      return;
    }
    if (act?.dataset.action === 'reset-and-render') {
      this.#filters = { categoryIds: [], from: '', to: '', polarity: '', sort: 'desc' };
      this.#persistFilters();
      this.render();
      return;
    }
    const editEvt = e.target.closest('[data-edit-event]');
    if (editEvt) {
      bus.emit('app:navigate', { screen: 'edit-event', payload: { eventId: editEvt.dataset.editEvent } });
      return;
    }
    const del = e.target.closest('[data-del-event]');
    if (del) {
      const id = del.dataset.delEvent;
      bus.emit('app:confirm', {
        title: 'Удалить запись?',
        text: 'Это действие нельзя отменить',
        yesText: 'Удалить',
        cancelText: 'Отмена',
        danger: true,
        onYes: async () => {
          try {
            await store.deleteEvent(id);
            bus.emit('app:toast', { msg: 'Запись удалена' });
          } catch { bus.emit('app:toast', { msg: 'Не удалось удалить' }); }
        }
      });
    }
  };

  render() {
    const all = store.events.slice();
    const f = this.#filters;
    let filtered = all;
    if (f.categoryIds?.length) filtered = filtered.filter(e => f.categoryIds.includes(e.categoryId));
    if (f.from) filtered = filtered.filter(e => e.timestamp >= f.from + 'T00:00:00.000Z');
    if (f.to) filtered = filtered.filter(e => e.timestamp <= f.to + 'T23:59:59.999Z');
    if (f.polarity) {
      const moodCat = store.categories.find(c => c.id === 'builtin-mood');
      const polarityRelevant = !f.categoryIds?.length || f.categoryIds.includes('builtin-mood');
      if (moodCat && polarityRelevant) {
        const posLabel = moodCat.radioOptions[0];
        const negLabel = moodCat.radioOptions[1];
        filtered = filtered.filter(ev => {
          if (ev.categoryId !== 'builtin-mood') return true;
          if (f.polarity === 'pos') return ev.radioValue === posLabel;
          if (f.polarity === 'neg') return ev.radioValue === negLabel;
          return true;
        });
      }
    }
    filtered.sort((a, b) => f.sort === 'asc' ? a.timestamp.localeCompare(b.timestamp) : b.timestamp.localeCompare(a.timestamp));

    const hasAny = all.length > 0;
    const hasFilters = f.categoryIds?.length || f.from || f.to || f.polarity || f.sort !== 'desc';
    this.#summary.textContent = filtered.length ? `Записей: ${filtered.length}` : '';

    if (!filtered.length) {
      if (!hasAny) {
        this.#list.innerHTML = `<div class="empty-state"><div class="empty-state-ico" aria-hidden="true">✨</div><div class="empty-state-title">Здесь пока пусто</div><p>Добавь первое событие, чтобы начать отслеживать своё состояние</p></div>`;
      } else {
        this.#list.innerHTML = `<div class="empty-state"><div class="empty-state-ico" aria-hidden="true">∅</div><div class="empty-state-title">Ничего не найдено по заданным фильтрам</div><button class="btn btn-ghost" type="button" data-action="reset-and-render">Сбросить фильтры</button></div>`;
      }
      return;
    }

    const groups = new Map();
    filtered.forEach(ev => {
      const day = isoDay(ev.timestamp);
      if (!groups.has(day)) groups.set(day, []);
      groups.get(day).push(ev);
    });
    const days = Array.from(groups.keys());
    days.sort((a, b) => f.sort === 'asc' ? a.localeCompare(b) : b.localeCompare(a));
    const html = days.map(day => {
      const list = groups.get(day).map(ev => this.#eventCard(ev)).join('');
      return `<section class="history-day"><h2 class="history-day-title">${eh(formatDateLabel(day))}</h2>${list}</section>`;
    }).join('');
    this.#list.innerHTML = html;
  }

  #eventCard(ev) {
    const cat = store.categoryById(ev.categoryId);
    const name = cat?.name ?? ev.categorySnapshot?.name ?? 'Категория';
    const icon = cat?.icon ?? ev.categorySnapshot?.icon ?? '•';
    const color = cat?.color ?? ev.categorySnapshot?.color ?? '#ddd';
    const deletedMark = ev.categoryDeleted ? `<span class="event-deleted-mark">Категория удалена</span>` : '';
    const meta = [];
    if (ev.radioValue) meta.push(`<span class="event-meta-item">${eh(ev.radioValue)}</span>`);
    if (Number.isFinite(ev.sliderValue)) {
      const lbl = cat?.sliderLabel || 'Шкала';
      meta.push(`<span class="event-meta-item">${eh(lbl)}: ${ev.sliderValue}/5</span>`);
    }
    if (ev.durationValue) {
      const mins = parseDuration(ev.durationValue) ?? 0;
      const hh = Math.floor(mins / 60); const mm = mins % 60;
      meta.push(`<span class="event-meta-item">⏱ ${hh}ч ${mm}м</span>`);
    }
    const textHtml = ev.text ? `<div class="event-text">${eh(ev.text)}</div>` : '';
    const metaHtml = meta.length ? `<div class="event-meta">${meta.join('')}</div>` : '';
    return `<article class="event-card">
      <div class="event-ico" style="--ev-c: ${eh(color)}55" aria-hidden="true">${eh(icon)}</div>
      <div class="event-body">
        <div class="event-title">
          <span class="event-cat-name">${eh(name)}</span>
          ${deletedMark}
          <time class="event-time">${eh(formatTime(ev.timestamp))}</time>
        </div>
        ${textHtml}
        ${metaHtml}
      </div>
      <div class="event-actions">
        <button class="event-edit" type="button" data-edit-event="${eh(ev.id)}" aria-label="Редактировать запись">✏</button>
        <button class="event-delete" type="button" data-del-event="${eh(ev.id)}" aria-label="Удалить запись">✕</button>
      </div>
    </article>`;
  }
}

class FiltersBlock {
  #screen;
  #form;
  #catsHost;
  #polarityCard;

  constructor(historyBlock) {
    this.history = historyBlock;
    this.#screen = document.getElementById('screen-filters');
    this.#form = this.#screen.querySelector('[data-filters-form]');
    this.#catsHost = this.#form.querySelector('[data-flt-categories]');
    this.#polarityCard = this.#form.querySelector('[data-flt-polarity-card]');
    this.#form.addEventListener('submit', this.#onSubmit);
    this.#form.addEventListener('click', this.#onClick);
    bus.on('app:screen-enter', (e) => { if (e.detail.screen === 'filters') this.#render(); });
  }

  #render() {
    const f = this.history.getFilters();
    const cats = store.categories;
    this.#catsHost.innerHTML = cats.map(c =>
      `<label class="chip"><input type="checkbox" name="flt-cat" value="${eh(c.id)}" ${f.categoryIds?.includes(c.id) ? 'checked' : ''}> ${eh(c.icon)} ${eh(c.name)}</label>`
    ).join('');
    this.#form.querySelector('[data-flt="from"]').value = f.from || '';
    this.#form.querySelector('[data-flt="to"]').value = f.to || '';
    this.#form.querySelectorAll('input[name="flt-pol"]').forEach(r => { r.checked = (r.value === (f.polarity || '')); });
    this.#form.querySelectorAll('input[name="flt-sort"]').forEach(r => { r.checked = (r.value === (f.sort || 'desc')); });
  }

  #onClick = (e) => {
    const act = e.target.closest('[data-action]');
    if (act?.dataset.action === 'reset-filters') {
      bus.emit('app:filters-reset');
      bus.emit('app:navigate', { screen: 'history' });
    }
  };

  #onSubmit = (e) => {
    e.preventDefault();
    const fd = new FormData(this.#form);
    const categoryIds = fd.getAll('flt-cat');
    const from = this.#form.querySelector('[data-flt="from"]').value;
    const to = this.#form.querySelector('[data-flt="to"]').value;
    const polarity = fd.get('flt-pol') || '';
    const sort = fd.get('flt-sort') || 'desc';
    if (from && to && from > to) {
      bus.emit('app:toast', { msg: 'Дата «с» позже даты «по»' });
      return;
    }
    bus.emit('app:filters-apply', { categoryIds, from, to, polarity, sort });
    bus.emit('app:navigate', { screen: 'history' });
  };
}

class ChartsBlock {
  #screen;
  #grid;
  #periodSwitch;
  #periodBtns;
  #period = 'week';

  static #RADIO_PALETTE = ['#a8e6cf','#ffadad','#a0c4ff','#bdb2ff','#ffd6a5','#ffc6ff','#caffbf','#9bf6ff'];

  constructor() {
    this.#screen = document.getElementById('screen-charts');
    this.#grid = this.#screen.querySelector('[data-charts-grid]');
    this.#periodSwitch = this.#screen.querySelector('[data-period-switch]');
    this.#periodBtns = Array.from(this.#periodSwitch.querySelectorAll('.period-btn'));
    this.#periodSwitch.addEventListener('click', this.#onPeriod);
    wireTablistKeyboard(this.#periodSwitch, () => this.#periodBtns, (btn) => this.#selectPeriod(btn));
    syncTabSelection(this.#periodBtns, this.#periodBtns.find(b => b.dataset.period === this.#period) ?? null);
    bus.on('app:screen-enter', (e) => { if (e.detail.screen === 'charts') this.render(); });
    bus.on('app:data-changed', () => { if (!this.#screen.hidden) this.render(); });
    bus.on('app:theme-changed', () => { if (!this.#screen.hidden) this.render(); });
  }

  #onPeriod = (e) => {
    const b = e.target.closest('[data-period]');
    if (!b) return;
    this.#selectPeriod(b);
  };

  #selectPeriod(btn) {
    this.#period = btn.dataset.period;
    syncTabSelection(this.#periodBtns, btn);
    this.render();
  }

  #periodRange() {
    const now = new Date();
    const end = new Date(now); end.setHours(23, 59, 59, 999);
    const start = new Date(end);
    if (this.#period === 'day') { start.setHours(0, 0, 0, 0); }
    else if (this.#period === 'week') { start.setDate(end.getDate() - 6); start.setHours(0, 0, 0, 0); }
    else if (this.#period === 'month') { start.setDate(end.getDate() - 29); start.setHours(0, 0, 0, 0); }
    else { return { start: null, end }; }
    return { start, end };
  }

  #daysList(start, end) {
    const out = [];
    const d = new Date(start); d.setHours(0, 0, 0, 0);
    const finish = new Date(end); finish.setHours(23, 59, 59, 999);
    while (d <= finish) { out.push(d.toISOString().slice(0, 10)); d.setDate(d.getDate() + 1); }
    return out;
  }

  #allDays(events) {
    if (!events.length) return [];
    const all = events.map(e => isoDay(e.timestamp));
    const min = all.reduce((a, b) => a < b ? a : b);
    const max = all.reduce((a, b) => a > b ? a : b);
    return this.#daysList(new Date(min + 'T00:00:00'), new Date(max + 'T00:00:00'));
  }

  #plural(n, one, few, many) {
    const m = n % 100;
    if (m >= 11 && m <= 19) return many;
    const r = n % 10;
    if (r === 1) return one;
    if (r >= 2 && r <= 4) return few;
    return many;
  }

  #buildStats(cat, evs) {
    if (!evs.length) return '0 записей';
    const parts = [`${evs.length}\u00a0${this.#plural(evs.length, 'запись', 'записи', 'записей')}`];
    if (cat.hasSlider) {
      const vals = evs.map(e => e.sliderValue).filter(v => Number.isFinite(v));
      if (vals.length) {
        const avg = vals.reduce((a, b) => a + b, 0) / vals.length;
        parts.push(`ср.\u00a0${avg.toFixed(1)}/5`);
      }
    }
    if (cat.hasDuration) {
      const mins = evs.map(e => parseDuration(e.durationValue) ?? 0).reduce((a, b) => a + b, 0);
      if (mins > 0) {
        const h = Math.floor(mins / 60), m = mins % 60;
        parts.push(`итого\u00a0${h > 0 ? `${h}ч` : ''}${m > 0 ? `\u00a0${m}м` : ''}`);
      }
    }
    if (cat.hasRadio) {
      const counts = new Map();
      evs.forEach(e => { if (e.radioValue) counts.set(e.radioValue, (counts.get(e.radioValue) ?? 0) + 1); });
      let maxK = null, maxV = 0;
      counts.forEach((v, k) => { if (v > maxV) { maxV = v; maxK = k; } });
      if (maxK) parts.push(`чаще: ${maxK.slice(0, 12)}`);
    }
    return parts.join(' · ');
  }

  render() {
    const { start, end } = this.#periodRange();
    const allEvts = store.events;
    const periodEvts = start
      ? allEvts.filter(e => { const t = new Date(e.timestamp); return t >= start && t <= end; })
      : allEvts;
    const cats = store.categories;

    if (!cats.length) {
      this.#grid.innerHTML = `<div class="empty-state"><div class="empty-state-title">Нет категорий</div></div>`;
      return;
    }
    if (!allEvts.length) {
      this.#grid.innerHTML = `<div class="empty-state"><div class="empty-state-ico" aria-hidden="true">◊</div><div class="empty-state-title">Добавь первые записи</div></div>`;
      return;
    }

    const days = start ? this.#daysList(start, end) : this.#allDays(allEvts);
    this.#grid.innerHTML = cats
      .map(cat => this.#cardForCategory(cat, periodEvts.filter(e => e.categoryId === cat.id), days))
      .join('');
  }

  #cardForCategory(cat, evs, days) {
    const stats = this.#buildStats(cat, evs);
    const head = `<div class="chart-card-head">
      <span class="chart-card-ico" style="--ch-c: ${eh(cat.color)}55" aria-hidden="true">${eh(cat.icon)}</span>
      <div style="min-inline-size:0;flex:1">
        <div class="chart-card-title">${eh(cat.name)}</div>
        <div class="chart-card-sub">${eh(stats)}</div>
      </div>
    </div>`;

    if (!evs.length) {
      return `<div class="chart-card">${head}<div class="chart-empty">Нет данных за выбранный период</div></div>`;
    }

    const hasCombined = cat.hasSlider && cat.hasDuration;
    const hasLine = cat.hasSlider && !hasCombined;
    const hasPie = cat.hasRadio && !cat.hasSlider;
    const hasDurBar = cat.hasDuration && !cat.hasSlider;

    let body = '';
    if (hasCombined) body = this.#chartCombined(evs, days, cat);
    else if (hasLine) body = this.#chartLine(evs, days, cat);
    else if (hasPie) body = this.#chartPie(evs, cat);
    else if (hasDurBar) body = this.#chartBarDuration(evs, days, cat);
    else body = this.#chartBarCount(evs, days, cat);

    return `<div class="chart-card">${head}${body}</div>`;
  }

  #svgWrap(inner, label) {
    return `<svg class="chart-svg" viewBox="0 0 320 160" role="img" aria-label="${eh(label)}" preserveAspectRatio="none">${inner}</svg>`;
  }

  #xFor(i, total, W, padX) {
    return total > 1 ? padX + i * (W - padX * 2) / (total - 1) : W / 2;
  }

  #chartLine(evs, days, cat) {
    const W = 320, H = 160, padX = 18, padY = 22;
    const byDay = new Map();
    evs.forEach(e => {
      if (!Number.isFinite(e.sliderValue)) return;
      const d = isoDay(e.timestamp);
      if (!byDay.has(d)) byDay.set(d, { vals: [], radios: [] });
      byDay.get(d).vals.push(e.sliderValue);
      if (e.radioValue) byDay.get(d).radios.push(e.radioValue);
    });

    const list = days.length ? days : Array.from(byDay.keys()).sort();
    const pts = list.map((d, i) => {
      const entry = byDay.get(d);
      const vals = entry?.vals ?? [];
      const avg = vals.length ? vals.reduce((a, b) => a + b, 0) / vals.length : null;
      return { i, d, avg, radios: entry?.radios ?? [] };
    });
    const valid = pts.filter(p => p.avg != null);
    if (!valid.length) return `<div class="chart-empty">Нет данных шкалы за период</div>`;

    const xOf = (i) => this.#xFor(i, list.length, W, padX);
    const yOf = (v) => H - padY - ((v - 1) / 4) * (H - padY * 2);

    const hasRadioCtx = cat.hasRadio && (cat.radioOptions?.length ?? 0) >= 2;
    const radioMap = hasRadioCtx
      ? new Map(cat.radioOptions.map((opt, i) => [opt, ChartsBlock.#RADIO_PALETTE[i % ChartsBlock.#RADIO_PALETTE.length]]))
      : null;

    const gridLines = [1, 2, 3, 4, 5].map(v => {
      const y = yOf(v).toFixed(1);
      return `<line x1="${padX}" x2="${W - padX}" y1="${y}" y2="${y}" stroke="var(--border)" stroke-width="0.8" opacity="0.5"/>`;
    }).join('');

    const pathD = valid.map((p, i) => `${i === 0 ? 'M' : 'L'}${xOf(p.i).toFixed(1)},${yOf(p.avg).toFixed(1)}`).join(' ');
    const areaD = valid.length > 1
      ? `M${xOf(valid[0].i).toFixed(1)},${H - padY} L${pathD.slice(1)} L${xOf(valid[valid.length - 1].i).toFixed(1)},${H - padY}Z`
      : '';

    const area = areaD ? `<path d="${areaD}" fill="${eh(cat.color)}" opacity="0.1"/>` : '';
    const line = `<path d="${pathD}" fill="none" stroke="${eh(cat.color)}" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"/>`;

    const dots = valid.map(p => {
      let fill = cat.color;
      if (hasRadioCtx && radioMap && p.radios.length) {
        const cnt = new Map();
        p.radios.forEach(r => cnt.set(r, (cnt.get(r) ?? 0) + 1));
        let maxV = 0, maxK = null;
        cnt.forEach((v, k) => { if (v > maxV) { maxV = v; maxK = k; } });
        if (maxK && radioMap.has(maxK)) fill = radioMap.get(maxK);
      }
      const cx = xOf(p.i).toFixed(1), cy = yOf(p.avg).toFixed(1);
      return `<circle cx="${cx}" cy="${cy}" r="5" fill="${eh(fill)}" stroke="var(--surface)" stroke-width="2"/>`;
    }).join('');

    const avgVal = valid.reduce((s, p) => s + p.avg, 0) / valid.length;
    const avgY = yOf(avgVal).toFixed(1);
    const avgLine = `<line x1="${padX}" x2="${W - padX}" y1="${avgY}" y2="${avgY}" stroke="${eh(cat.color)}" stroke-width="1.2" stroke-dasharray="5 3" opacity="0.55"/>`;

    const radioLegend = (hasRadioCtx && radioMap)
      ? Array.from(radioMap.entries()).map(([label, color], i) =>
        `<g transform="translate(${padX + i * 110},${H - 6})"><rect width="8" height="8" y="-7" rx="2" fill="${eh(color)}"/><text x="11" y="0" font-size="9" fill="var(--muted)">${eh(label.slice(0, 13))}</text></g>`
      ).join('')
      : '';

    return this.#svgWrap(`${gridLines}${area}${avgLine}${line}${dots}${radioLegend}`, `Динамика: ${cat.name}`);
  }

  #chartCombined(evs, days, cat) {
    const W = 320, H = 160, padX = 20, padY = 20;
    const byDay = new Map();
    evs.forEach(e => {
      const d = isoDay(e.timestamp);
      if (!byDay.has(d)) byDay.set(d, { durs: [], quals: [] });
      const entry = byDay.get(d);
      const h = durationToHours(e.durationValue);
      if (h != null) entry.durs.push(h);
      if (Number.isFinite(e.sliderValue)) entry.quals.push(e.sliderValue);
    });

    const list = days.length ? days : Array.from(byDay.keys()).sort();
    if (!list.length) return `<div class="chart-empty">Нет данных за период</div>`;

    const allDurs = list.flatMap(d => byDay.get(d)?.durs ?? []);
    const maxDur = allDurs.length > 0 ? Math.ceil(Math.max(...allDurs) * 1.25) || 1 : 12;
    const bw = (W - padX * 2) / Math.max(list.length, 1);
    const usableH = H - padY * 2;

    const bars = list.map((d, i) => {
      const entry = byDay.get(d);
      const sumDur = (entry?.durs ?? []).reduce((a, b) => a + b, 0);
      const barH = (sumDur / maxDur) * usableH;
      const x = padX + i * bw + bw * 0.12;
      return barH > 0
        ? `<rect x="${x.toFixed(1)}" y="${(H - padY - barH).toFixed(1)}" width="${(bw * 0.76).toFixed(1)}" height="${barH.toFixed(1)}" rx="3" fill="${eh(cat.color)}" opacity="0.75"/>`
        : '';
    }).join('');

    const xOf = (i) => padX + i * bw + bw / 2;
    const yOf = (v) => padY + (1 - (v - 1) / 4) * usableH;

    const qualPts = list.map((d, i) => {
      const arr = byDay.get(d)?.quals ?? [];
      const avg = arr.length ? arr.reduce((a, b) => a + b, 0) / arr.length : null;
      return { i, avg };
    }).filter(p => p.avg != null);

    const qualPath = qualPts.map((p, i) =>
      `${i === 0 ? 'M' : 'L'}${xOf(p.i).toFixed(1)},${yOf(p.avg).toFixed(1)}`
    ).join(' ');

    const qualDots = qualPts.map(p =>
      `<circle cx="${xOf(p.i).toFixed(1)}" cy="${yOf(p.avg).toFixed(1)}" r="4" fill="var(--accent)" stroke="var(--surface)" stroke-width="1.5"/>`
    ).join('');

    const qualLine = qualPts.length > 1
      ? `<path d="${qualPath}" fill="none" stroke="var(--accent)" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>`
      : '';

    const lbl = cat.sliderLabel || 'Качество';
    const legend = `<g transform="translate(${padX},${H - 6})"><rect width="8" height="8" y="-7" rx="2" fill="${eh(cat.color)}"/><text x="11" y="0" font-size="9" fill="var(--muted)">Длительность</text><rect x="105" width="8" height="8" y="-7" rx="2" fill="var(--accent)"/><text x="116" y="0" font-size="9" fill="var(--muted)">${eh(lbl)}</text></g>`;

    return this.#svgWrap(`${bars}${qualLine}${qualDots}${legend}`, `${eh(cat.name)}: длительность и качество`);
  }

  #chartPie(evs, cat) {
    const counts = new Map();
    evs.forEach(e => { if (e.radioValue) counts.set(e.radioValue, (counts.get(e.radioValue) ?? 0) + 1); });
    const total = Array.from(counts.values()).reduce((a, b) => a + b, 0);
    if (!total) return `<div class="chart-empty">Нет выбранных вариантов за период</div>`;

    const entries = Array.from(counts.entries()).sort((a, b) => b[1] - a[1]);
    const pal = ChartsBlock.#RADIO_PALETTE;
    const W = 320, H = 160, cx = 80, cy = H / 2, R = 60, innerR = 30;
    let acc = 0;

    const slices = entries.map(([, v], i) => {
      const startA = (acc / total) * Math.PI * 2 - Math.PI / 2;
      acc += v;
      const endA = (acc / total) * Math.PI * 2 - Math.PI / 2;
      const fill = pal[i % pal.length];
      if (entries.length === 1) {
        return `<circle cx="${cx}" cy="${cy}" r="${R}" fill="${eh(fill)}" stroke="var(--surface)" stroke-width="2"/>
                <circle cx="${cx}" cy="${cy}" r="${innerR}" fill="var(--surface)"/>`;
      }
      const large = endA - startA > Math.PI ? 1 : 0;
      const x1 = cx + R * Math.cos(startA), y1 = cy + R * Math.sin(startA);
      const x2 = cx + R * Math.cos(endA), y2 = cy + R * Math.sin(endA);
      const xi1 = cx + innerR * Math.cos(endA), yi1 = cy + innerR * Math.sin(endA);
      const xi2 = cx + innerR * Math.cos(startA), yi2 = cy + innerR * Math.sin(startA);
      return `<path d="M${x1.toFixed(2)},${y1.toFixed(2)} A${R},${R} 0 ${large} 1 ${x2.toFixed(2)},${y2.toFixed(2)} L${xi1.toFixed(2)},${yi1.toFixed(2)} A${innerR},${innerR} 0 ${large} 0 ${xi2.toFixed(2)},${yi2.toFixed(2)}Z" fill="${eh(fill)}" stroke="var(--surface)" stroke-width="2"/>`;
    }).join('');

    const legend = entries.map(([k, v], i) => {
      const pct = Math.round((v / total) * 100);
      const y = 20 + i * 24;
      return `<g transform="translate(160,${y})">
        <rect width="10" height="10" rx="3" fill="${eh(pal[i % pal.length])}"/>
        <text x="15" y="9" font-size="11" fill="var(--text)" font-weight="500">${eh(k.slice(0, 16))}</text>
        <text x="15" y="20" font-size="9.5" fill="var(--muted)">${v}\u00a0${this.#plural(v,'раз','раза','раз')} · ${pct}%</text>
      </g>`;
    }).join('');

    const totalLabel = `<text x="${cx}" y="${cy + 4}" text-anchor="middle" font-size="14" font-weight="700" fill="var(--text)">${total}</text>`;
    return this.#svgWrap(`${slices}${totalLabel}${legend}`, `Распределение вариантов: ${cat.name}`);
  }

  #chartBarDuration(evs, days, cat) {
    const byDay = new Map();
    evs.forEach(e => {
      const h = durationToHours(e.durationValue);
      if (h == null) return;
      const d = isoDay(e.timestamp);
      byDay.set(d, (byDay.get(d) ?? 0) + h);
    });
    const list = days.length ? days : Array.from(byDay.keys()).sort();
    const arr = list.map(d => ({ d, v: byDay.get(d) ?? 0 }));
    if (!arr.some(p => p.v > 0)) return `<div class="chart-empty">Нет данных о длительности за период</div>`;
    return this.#barsSvg(arr, cat, `Длительность: ${cat.name}`);
  }

  #chartBarCount(evs, days, cat) {
    const byDay = new Map();
    evs.forEach(e => { const d = isoDay(e.timestamp); byDay.set(d, (byDay.get(d) ?? 0) + 1); });
    const list = days.length ? days : Array.from(byDay.keys()).sort();
    return this.#barsSvg(list.map(d => ({ d, v: byDay.get(d) ?? 0 })), cat, `Частота: ${cat.name}`);
  }

  #barsSvg(arr, cat, ariaLabel) {
    const W = 320, H = 160, padX = 18, padY = 18;
    const max = Math.max(...arr.map(p => p.v), 1);
    const nonEmpty = arr.filter(p => p.v > 0);
    const avg = nonEmpty.length ? nonEmpty.reduce((a, b) => a + b.v, 0) / nonEmpty.length : 0;
    const bw = (W - padX * 2) / Math.max(arr.length, 1);
    const usableH = H - padY * 2;

    const bars = arr.map((p, i) => {
      const h = (p.v / max) * usableH;
      const x = (padX + i * bw + bw * 0.12).toFixed(1);
      const y = (H - padY - h).toFixed(1);
      const w = (bw * 0.76).toFixed(1);
      return h > 0
        ? `<rect x="${x}" y="${y}" width="${w}" height="${h.toFixed(1)}" rx="3" fill="${eh(cat.color)}"/>`
        : `<rect x="${x}" y="${(H - padY - 2).toFixed(1)}" width="${w}" height="2" rx="1" fill="${eh(cat.color)}" opacity="0.25"/>`;
    }).join('');

    const avgH = (avg / max) * usableH;
    const avgY = (H - padY - avgH).toFixed(1);
    const avgLine = avg > 0
      ? `<line x1="${padX}" x2="${W - padX}" y1="${avgY}" y2="${avgY}" stroke="${eh(cat.color)}" stroke-width="1.5" stroke-dasharray="5 3" opacity="0.6"/>
         <text x="${W - padX - 2}" y="${parseFloat(avgY) - 3}" font-size="9" text-anchor="end" fill="var(--muted)">ср.\u00a0${avg.toFixed(1)}</text>`
      : '';

    return this.#svgWrap(`${bars}${avgLine}`, ariaLabel ?? `График: ${cat.name}`);
  }
}

class CategoryEditBlock {
  #screen;
  #form;
  #nameInput;
  #iconGrid;
  #colorGrid;
  #radioToggle;
  #radioBuilder;
  #sliderToggle;
  #sliderSub;
  #sliderLabelInput;
  #durToggle;
  #selectedIcon = ICONS_POOL[0];
  #selectedColor = COLORS_POOL[0];
  #radioItems = ['', ''];
  #currentCat = null;
  #busy = false;

  constructor() {
    this.#screen = document.getElementById('screen-edit-category');
    this.#form = this.#screen.querySelector('[data-edit-cat-form]');
    this.#nameInput = this.#form.querySelector('#edit-cat-name');
    this.#iconGrid = this.#form.querySelector('[data-edit-icon-grid]');
    this.#colorGrid = this.#form.querySelector('[data-edit-color-grid]');
    this.#radioToggle = this.#form.querySelector('[data-edit-toggle="radio"]');
    this.#radioBuilder = this.#form.querySelector('[data-edit-radio-builder]');
    this.#sliderToggle = this.#form.querySelector('[data-edit-toggle="slider"]');
    this.#sliderSub = this.#form.querySelector('[data-edit-slider-sub]');
    this.#sliderLabelInput = this.#form.querySelector('#edit-cat-slider-label');
    this.#durToggle = this.#form.querySelector('[data-edit-toggle="duration"]');
    this.#bind();
    bus.on('app:screen-enter', (e) => {
      if (e.detail.screen !== 'edit-category') return;
      const cat = store.categoryById(e.detail.payload?.categoryId);
      if (!cat) { bus.emit('app:navigate', { screen: 'settings' }); return; }
      this.#populate(cat);
    });
  }

  #renderIcons(sel) {
    this.#iconGrid.innerHTML = ICONS_POOL.map(ic => {
      const a = ic === sel;
      return `<button class="icon-pick ${a ? 'is-active' : ''}" type="button" data-icon="${eh(ic)}" role="radio" aria-checked="${a}" aria-label="Иконка ${eh(ic)}">${eh(ic)}</button>`;
    }).join('');
  }

  #renderColors(sel) {
    this.#colorGrid.innerHTML = COLORS_POOL.map((c, i) => {
      const a = c === sel;
      return `<button class="color-pick ${a ? 'is-active' : ''}" type="button" data-edit-color="${eh(c)}" role="radio" aria-checked="${a}" aria-label="${eh(COLOR_NAMES[i])}" style="--c: ${eh(c)}"></button>`;
    }).join('');
  }

  #renderRadioBuilder() {
    const rows = this.#radioItems.map((v, i) => `
      <div class="radio-builder-row">
        <input class="input" type="text" maxlength="${MAX_RADIO_LABEL}" value="${ea(v)}" data-edit-radio-idx="${i}" placeholder="Вариант ${i + 1}" aria-label="Вариант ${i + 1}">
        ${this.#radioItems.length > 2 ? `<button class="icon-btn" type="button" data-edit-radio-remove="${i}" aria-label="Удалить вариант">✕</button>` : ''}
      </div>`).join('');
    const addBtn = this.#radioItems.length < 5
      ? `<button class="btn btn-ghost" type="button" data-edit-radio-add>＋ Добавить вариант</button>`
      : '';
    this.#radioBuilder.innerHTML = rows + addBtn;
  }

  #populate(cat) {
    this.#currentCat = cat;
    this.#selectedIcon = cat.icon;
    this.#selectedColor = COLORS_POOL.includes(cat.color) ? cat.color : COLORS_POOL[0];
    this.#nameInput.value = cat.name;
    this.#renderIcons(this.#selectedIcon);
    this.#renderColors(this.#selectedColor);

    const hasRadio = !!(cat.hasRadio && cat.radioOptions?.length >= 2);
    this.#radioItems = hasRadio ? [...cat.radioOptions] : ['', ''];
    this.#radioToggle.checked = hasRadio;
    this.#radioBuilder.hidden = !hasRadio;
    if (hasRadio) this.#renderRadioBuilder();

    this.#sliderToggle.checked = !!cat.hasSlider;
    this.#sliderSub.hidden = !cat.hasSlider;
    this.#sliderLabelInput.value = cat.sliderLabel || '';
    this.#durToggle.checked = !!cat.hasDuration;

    const h1 = this.#screen.querySelector('#edit-cat-title');
    if (h1) { h1.textContent = `Редактировать «${cat.name}»`; }
  }

  #bind() {
    this.#iconGrid.addEventListener('click', (e) => {
      const b = e.target.closest('[data-icon]');
      if (!b) return;
      this.#selectedIcon = b.dataset.icon;
      this.#iconGrid.querySelectorAll('.icon-pick').forEach(el => {
        const a = el.dataset.icon === this.#selectedIcon;
        el.classList.toggle('is-active', a);
        el.setAttribute('aria-checked', a);
      });
    });
    this.#colorGrid.addEventListener('click', (e) => {
      const b = e.target.closest('[data-edit-color]');
      if (!b) return;
      this.#selectedColor = b.dataset.editColor;
      this.#colorGrid.querySelectorAll('.color-pick').forEach(el => {
        const a = el.dataset.editColor === this.#selectedColor;
        el.classList.toggle('is-active', a);
        el.setAttribute('aria-checked', a);
      });
    });
    this.#radioToggle.addEventListener('change', () => {
      this.#radioBuilder.hidden = !this.#radioToggle.checked;
      if (this.#radioToggle.checked) this.#renderRadioBuilder();
    });
    this.#sliderToggle.addEventListener('change', () => {
      this.#sliderSub.hidden = !this.#sliderToggle.checked;
    });
    this.#radioBuilder.addEventListener('click', (e) => {
      if (e.target.closest('[data-edit-radio-add]') && this.#radioItems.length < 5) {
        this.#radioItems.push('');
        this.#renderRadioBuilder();
      }
      const rm = e.target.closest('[data-edit-radio-remove]');
      if (rm && this.#radioItems.length > 2) {
        this.#radioItems.splice(parseInt(rm.dataset.editRadioRemove, 10), 1);
        this.#renderRadioBuilder();
      }
    });
    this.#radioBuilder.addEventListener('input', (e) => {
      const t = e.target.closest('[data-edit-radio-idx]');
      if (!t) return;
      this.#radioItems[parseInt(t.dataset.editRadioIdx, 10)] = t.value.slice(0, MAX_RADIO_LABEL);
    });
    this.#form.addEventListener('submit', this.#onSubmit);
  }

  #onSubmit = async (e) => {
    e.preventDefault();
    if (this.#busy || !this.#currentCat) return;
    const name = this.#nameInput.value.trim();
    if (!name) {
      this.#nameInput.setAttribute('aria-invalid', 'true');
      this.#nameInput.focus();
      bus.emit('app:announce-assertive', { msg: 'Введи название категории' });
      return;
    }
    this.#nameInput.removeAttribute('aria-invalid');

    const hasRadio = this.#radioToggle.checked;
    let radioOptions = [];
    if (hasRadio) {
      radioOptions = this.#radioItems.map(v => v.trim()).filter(Boolean).slice(0, 5);
      if (radioOptions.length < 2) {
        bus.emit('app:toast', { msg: 'Нужно минимум 2 варианта' });
        bus.emit('app:announce-assertive', { msg: 'Заполни минимум 2 варианта радиокнопок' });
        return;
      }
    }

    const hasSlider = this.#sliderToggle.checked;
    const hasDuration = this.#durToggle.checked;
    const sliderLabel = hasSlider ? (this.#sliderLabelInput.value.trim().slice(0, 30) || 'Шкала') : '';

    const updated = {
      ...this.#currentCat,
      name: name.slice(0, MAX_NAME),
      icon: this.#selectedIcon,
      color: this.#selectedColor,
      hasTextField: true,
      hasRadio,
      radioOptions,
      hasSlider,
      sliderLabel,
      hasDuration,
    };

    this.#busy = true;
    try {
      await store.updateCategory(updated);
      bus.emit('app:toast', { msg: 'Категория обновлена' });
      bus.emit('app:navigate', { screen: 'settings' });
    } catch {
      bus.emit('app:toast', { msg: 'Не удалось сохранить изменения' });
    } finally {
      this.#busy = false;
    }
  };
}

class EventEditBlock {
  #screen;
  #form;
  #catInfo;
  #fieldsHost;
  #saveBtn;
  #currentEvent = null;
  #busy = false;

  constructor() {
    this.#screen = document.getElementById('screen-edit-event');
    this.#form = this.#screen.querySelector('[data-edit-ev-form]');
    this.#catInfo = this.#form.querySelector('[data-edit-ev-cat-info]');
    this.#fieldsHost = this.#form.querySelector('[data-edit-ev-fields]');
    this.#saveBtn = this.#form.querySelector('[data-action="save-edit-event"]');
    this.#form.addEventListener('submit', this.#onSubmit);
    this.#form.addEventListener('input', this.#onFieldInput);
    bus.on('app:screen-enter', (e) => {
      if (e.detail.screen !== 'edit-event') return;
      const ev = store.events.find(v => v.id === e.detail.payload?.eventId);
      if (!ev) { bus.emit('app:navigate', { screen: 'history' }); return; }
      this.#populate(ev);
    });
  }

  #populate(ev) {
    this.#currentEvent = ev;
    this.#saveBtn.disabled = false;
    const cat = store.categoryById(ev.categoryId);
    const name = cat?.name ?? ev.categorySnapshot?.name ?? 'Категория';
    const icon = cat?.icon ?? ev.categorySnapshot?.icon ?? '•';
    const color = cat?.color ?? ev.categorySnapshot?.color ?? '#ddd';
    const dayStr = formatDateLabel(isoDay(ev.timestamp));
    const timeStr = formatTime(ev.timestamp);

    this.#catInfo.innerHTML = `
      <div class="event-cat-display">
        <div class="event-ico" style="--ev-c: ${eh(color)}55" aria-hidden="true">${eh(icon)}</div>
        <div style="min-inline-size:0;flex:1">
          <div style="font-weight:600;font-size:.95rem">${eh(name)}</div>
          <div style="font-size:.78rem;color:var(--muted);margin-block-start:2px">${eh(dayStr)}, ${eh(timeStr)}</div>
        </div>
      </div>`;

    this.#renderFields(cat, ev);
  }

  #renderFields(cat, ev) {
    if (!cat) {
      this.#fieldsHost.innerHTML = `<p class="hint">Категория была удалена — редактирование полей недоступно.</p>`;
      this.#saveBtn.disabled = true;
      return;
    }
    const parts = [];

    if (cat.hasTextField) {
      const val = ev.text ?? '';
      parts.push(`
        <label class="field-label" for="edit-ev-text">Заметка</label>
        <textarea class="input" id="edit-ev-text" maxlength="${MAX_TEXT}" rows="3" data-ev-field="text">${ea(val)}</textarea>
        <div class="char-counter" data-ev-counter>${val.length} / ${MAX_TEXT}</div>`);
    }

    if (cat.hasRadio && cat.radioOptions?.length) {
      parts.push(`<span class="field-label">Вариант</span><div class="chips" role="radiogroup" aria-label="Вариант">`);
      cat.radioOptions.forEach(opt => {
        const checked = ev.radioValue === opt ? 'checked' : '';
        parts.push(`<label class="chip"><input type="radio" name="edit-ev-radio" value="${eh(opt)}" ${checked}>${eh(opt)}</label>`);
      });
      parts.push(`</div>`);
    }

    if (cat.hasSlider) {
      const val = Number.isFinite(ev.sliderValue) ? ev.sliderValue : 3;
      const lbl = cat.sliderLabel || 'Шкала';
      parts.push(`
        <div class="slider-control">
          <label class="field-label" for="edit-ev-slider">${eh(lbl)}: <output data-ev-slider-out>${val}</output></label>
          <input type="range" id="edit-ev-slider" min="1" max="5" step="1" value="${val}" data-ev-field="slider">
          <div class="slider-marks"><span>1</span><span>2</span><span>3</span><span>4</span><span>5</span></div>
        </div>`);
    }

    if (cat.hasDuration) {
      const mins = parseDuration(ev.durationValue ?? '') ?? 0;
      const h = Math.floor(mins / 60), m = mins % 60;
      parts.push(`
        <span class="field-label">Длительность</span>
        <div class="duration-row">
          <label><span class="sub-label">Часы</span><input class="input" type="number" min="0" max="48" inputmode="numeric" data-ev-field="dur-h" placeholder="0" value="${h || ''}"></label>
          <label><span class="sub-label">Минуты</span><input class="input" type="number" min="0" max="59" inputmode="numeric" data-ev-field="dur-m" placeholder="0" value="${m || ''}"></label>
        </div>`);
    }

    this.#fieldsHost.innerHTML = parts.join('');
  }

  #onFieldInput = (e) => {
    const t = e.target;
    if (t.dataset.evField === 'text') {
      const c = this.#fieldsHost.querySelector('[data-ev-counter]');
      if (c) c.textContent = `${t.value.length} / ${MAX_TEXT}`;
    } else if (t.dataset.evField === 'slider') {
      const out = this.#fieldsHost.querySelector('[data-ev-slider-out]');
      if (out) out.textContent = t.value;
    }
  };

  #onSubmit = async (e) => {
    e.preventDefault();
    if (this.#busy || !this.#currentEvent) return;
    const cat = store.categoryById(this.#currentEvent.categoryId);
    if (!cat) return;

    this.#busy = true;
    this.#saveBtn.disabled = true;
    try {
      const ev = structuredClone(this.#currentEvent);

      if (cat.hasTextField) {
        const raw = this.#fieldsHost.querySelector('[data-ev-field="text"]')?.value?.trim() ?? '';
        if (raw) ev.text = raw.slice(0, MAX_TEXT);
        else delete ev.text;
      }

      if (cat.hasRadio) {
        const checked = this.#fieldsHost.querySelector('input[name="edit-ev-radio"]:checked');
        if (checked) ev.radioValue = checked.value;
        else delete ev.radioValue;
      }

      if (cat.hasSlider) {
        const s = parseInt(this.#fieldsHost.querySelector('[data-ev-field="slider"]')?.value ?? '', 10);
        if (Number.isFinite(s)) ev.sliderValue = clamp(s, 1, 5);
      }

      if (cat.hasDuration) {
        const rH = parseInt(this.#fieldsHost.querySelector('[data-ev-field="dur-h"]')?.value ?? '', 10);
        const rM = parseInt(this.#fieldsHost.querySelector('[data-ev-field="dur-m"]')?.value ?? '', 10);
        const totalMin = (Number.isFinite(rH) ? Math.max(0, rH) : 0) * 60 + (Number.isFinite(rM) ? Math.max(0, rM) : 0);
        if (totalMin > 0) ev.durationValue = `${Math.floor(totalMin / 60)},${totalMin % 60}`;
        else delete ev.durationValue;
      }

      await store.updateEvent(ev);
      bus.emit('app:toast', { msg: 'Запись обновлена' });
      bus.emit('app:navigate', { screen: 'history' });
    } catch {
      bus.emit('app:toast', { msg: 'Не удалось сохранить запись' });
    } finally {
      this.#busy = false;
      this.#saveBtn.disabled = false;
    }
  };
}

class SettingsBlock {
  #screen;
  #themeGrid;
  #importFile;
  #busy = false;

  constructor() {
    this.#screen = document.getElementById('screen-settings');
    this.#themeGrid = this.#screen.querySelector('[data-theme-grid]');
    this.#importFile = this.#screen.querySelector('[data-import-file]');
    this.#renderThemes();
    this.#screen.addEventListener('click', this.#onClick);
    this.#themeGrid.addEventListener('click', this.#onTheme);
    this.#importFile.addEventListener('change', this.#onImportFile);
    bus.on('app:screen-enter', (e) => { if (e.detail.screen === 'settings') this.#updateActiveTheme(); });
    bus.on('app:theme-changed', () => this.#updateActiveTheme());
  }

  #renderThemes() {
    this.#themeGrid.innerHTML = THEMES.map(t => `
      <button class="theme-pick" type="button" data-theme="${eh(t.id)}" role="radio" aria-checked="false" aria-label="Тема ${eh(t.label)}">
        <span class="theme-swatch" aria-hidden="true">${t.swatch.map(c => `<span style="background:${eh(c)}"></span>`).join('')}</span>
        <span>${eh(t.label)}</span>
      </button>
    `).join('');
    this.#updateActiveTheme();
  }

  #updateActiveTheme() {
    const cur = store.settings.theme;
    this.#themeGrid.querySelectorAll('.theme-pick').forEach(el => {
      const a = el.dataset.theme === cur;
      el.classList.toggle('is-active', a);
      el.setAttribute('aria-checked', a ? 'true' : 'false');
    });
  }

  #onTheme = async (e) => {
    const b = e.target.closest('[data-theme]');
    if (!b) return;
    const id = b.dataset.theme;
    document.documentElement.dataset.theme = id;
    await store.setSetting('theme', id);
  };

  #onClick = (e) => {
    const act = e.target.closest('[data-action]');
    if (!act) return;
    const a = act.dataset.action;
    if (a === 'clear-all') this.#clearAll();
    else if (a === 'clear-before') this.#clearBefore();
    else if (a === 'export') this.#export();
    else if (a === 'import') this.#importFile.click();
    else if (a === 'replay-onboarding') this.#replayOnboarding();
  };

  #clearAll() {
    bus.emit('app:confirm', {
      title: 'Удалить все данные?',
      text: 'Все события и твои категории будут удалены без возможности восстановления. Встроенные категории Еда, Настроение и Сон останутся, но без истории',
      yesText: 'Удалить всё',
      danger: true,
      onYes: async () => {
        try { await store.clearAll(); bus.emit('app:toast', { msg: 'Все данные удалены' }); }
        catch { bus.emit('app:toast', { msg: 'Не удалось очистить' }); }
      }
    });
  }

  #clearBefore() {
    const date = this.#screen.querySelector('[data-clear-before]').value;
    if (!date) { bus.emit('app:toast', { msg: 'Выбери дату' }); return; }
    bus.emit('app:confirm', {
      title: `Удалить записи до ${formatDateRu(date)}?`,
      text: 'Все события, добавленные раньше этой даты, будут удалены без возможности восстановления',
      yesText: 'Удалить',
      danger: true,
      onYes: async () => {
        try {
          await store.clearBefore(date);
          bus.emit('app:toast', { msg: `Записи до ${formatDateRu(date)} удалены` });
        } catch { bus.emit('app:toast', { msg: 'Не удалось удалить' }); }
      }
    });
  }

  #export() {
    if (this.#busy) return;
    this.#busy = true;
    try {
      const from = this.#screen.querySelector('[data-export="from"]').value;
      const to = this.#screen.querySelector('[data-export="to"]').value;
      const bundle = store.buildExport(from, to);
      const blob = new Blob([JSON.stringify(bundle, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `tracker-${todayISO().slice(0, 10)}.json`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
      bus.emit('app:toast', { msg: 'Данные экспортированы' });
    } catch {
      bus.emit('app:toast', { msg: 'Не удалось экспортировать' });
    } finally { this.#busy = false; }
  }

  #onImportFile = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    let parsed;
    try {
      const txt = await file.text();
      parsed = JSON.parse(txt);
      if (!parsed || typeof parsed !== 'object' || !Array.isArray(parsed.categories)) throw new Error('format');
    } catch {
      bus.emit('app:toast', { msg: 'Не удалось прочитать файл. Проверь формат' });
      return;
    }
    bus.emit('app:confirm', {
      title: 'Импортировать данные?',
      text: 'Если категория с таким же названием уже есть в приложении — она будет заменена данными из файла вместе со своей историей. Это действие нельзя отменить',
      yesText: 'Импортировать',
      danger: false,
      onYes: async () => {
        try {
          await store.importBundle(parsed);
          bus.emit('app:toast', { msg: 'Данные импортированы' });
        } catch (err) {
          if (err?.message === 'limit') bus.emit('app:toast', { msg: 'Достигнут лимит в 12 категорий. Удали одну, чтобы создать новую' });
          else bus.emit('app:toast', { msg: 'Не удалось импортировать' });
        }
      }
    });
  };

  async #replayOnboarding() {
    await store.setSetting('onboardingSeen', false);
    bus.emit('app:navigate', { screen: 'onboarding' });
  }
}

class CategoryDeleteBlock {
  #screen;
  #list;

  constructor() {
    this.#screen = document.getElementById('screen-settings');
    this.#list = this.#screen.querySelector('[data-categories-list]');
    document.addEventListener('click', this.#onClick);
    bus.on('app:screen-enter', (e) => { if (e.detail.screen === 'settings') this.render(); });
    bus.on('app:data-changed', (e) => { if (e.detail.kind === 'categories' && !this.#screen.hidden) this.render(); });
  }

  render() {
    const cats = store.categories;
    const lastOne = cats.length <= 1;
    this.#list.innerHTML = cats.map(c => `
      <li class="category-row">
        <span class="category-row-ico" style="--cat-c: ${eh(c.color)}33" aria-hidden="true">${eh(c.icon)}</span>
        <span class="category-row-name">
          <span>${eh(c.name)}</span>
          <span class="category-row-tag">${c.type === 'built-in' ? 'Встроенная' : 'Своя'}</span>
        </span>
        <div class="category-row-actions">
          <button class="icon-btn" type="button" data-edit-cat="${eh(c.id)}" aria-label="Редактировать категорию «${eh(c.name)}»">✏</button>
          <button class="icon-btn" type="button" data-del-cat="${eh(c.id)}" aria-label="Удалить категорию «${eh(c.name)}»" ${lastOne ? 'disabled' : ''}>✕</button>
        </div>
      </li>
    `).join('');
  }

  #onClick = (e) => {
    const editBtn = e.target.closest('[data-edit-cat]');
    if (editBtn) {
      bus.emit('app:navigate', { screen: 'edit-category', payload: { categoryId: editBtn.dataset.editCat } });
      return;
    }
    const b = e.target.closest('[data-del-cat]');
    if (!b) return;
    const id = b.dataset.delCat;
    const cat = store.categoryById(id);
    if (!cat) return;
    if (store.categories.length <= 1) {
      bus.emit('app:toast', { msg: 'Должна остаться хотя бы одна категория' });
      return;
    }
    bus.emit('app:confirm', {
      title: `Удалить категорию «${cat.name}»?`,
      text: 'Это действие нельзя отменить. Отметь галочку ниже, если хочешь сохранить историю событий по этой категории',
      yesText: 'Удалить',
      danger: true,
      check: { label: 'Сохранить историю', defaultChecked: false },
      onYes: async (keepHistory) => {
        try {
          await store.deleteCategory(id, keepHistory);
          bus.emit('app:toast', { msg: 'Категория удалена' });
        } catch (err) {
          if (err.message === 'min') bus.emit('app:toast', { msg: 'Должна остаться хотя бы одна категория' });
          else bus.emit('app:toast', { msg: 'Не удалось удалить' });
        }
      }
    });
  };
}

(async () => {
  new AnnounceBlock();
  new ToastBlock(document.querySelector('[data-toast-host]'));
  await store.init();
  document.documentElement.dataset.theme = store.settings.theme || 'light';
  new ConfirmBlock();
  const nav = new NavigationBlock();
  new OnboardingBlock(document.querySelector('[data-onboarding]'));
  new HomeBlock();
  new AddEventBlock();
  new CategoryConstructorBlock();
  const historyBlock = new HistoryBlock();
  new FiltersBlock(historyBlock);
  new ChartsBlock();
  new SettingsBlock();
  new CategoryDeleteBlock();
  new CategoryEditBlock();
  new EventEditBlock();

  const initial = store.settings.onboardingSeen ? 'home' : 'onboarding';
  history.replaceState({ screen: initial }, '', '#' + initial);
  nav.initial(initial);
})();

})();

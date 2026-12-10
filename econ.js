// Экономика отдельно от графики: её же гоняет симуляция в sim.mjs
export const AVG_SET = 60;

const FINGERS = ['Второй палец', 'Третий палец', 'Четвёртый палец', 'Пятый палец', 'Шестой палец (?)', 'Палец мастера', 'Палец-легенда'];

export const UPG = [
  { id: 'finger', base: 10, k: 1.45,
    name: l => FINGERS[Math.min(l, FINGERS.length - 1)] + (l >= FINGERS.length ? ` ×${l - FINGERS.length + 2}` : ''),
    desc: '+1 деталь за тап. Эргономика!' },
  { id: 'coffee', base: 20, k: 1.4, name: () => 'Кофе «3 в 1»', desc: '+1 деталь/сек. Руки дрожат сами.' },
  { id: 'poster', base: 90, k: 1.25, max: 99, name: () => 'Мотивационный постер', desc: '+7% к мотивации. Мотивация ни на что не влияет.' },
  { id: 'course', base: 50, k: 1.75, name: () => 'Курс «Инженер за 3 дня»', desc: '+50% к оплате. Сертификат прилагается.' },
  { id: 'intern', base: 300, k: 1.45, name: l => l ? `Стажёр Валера №${l + 1}` : 'Стажёр Валера', desc: '+6 деталей/сек. Работает за печеньки.' },
  { id: 'senior', base: 2000, k: 5, max: 4, name: () => 'Наклейка «Senior» на бейдж', desc: 'x2 к оплате. Работа та же.' },
  { id: 'robot', base: 5000, k: 1.5, name: () => 'Робо-рука с маркетплейса', desc: '+40 деталей/сек. Пришла без одного пальца.' },
  { id: 'ai', base: 150000, k: 1.4, name: l => l ? `ИИ-сборщик: ещё одна подписка` : 'Подписка на ИИ-сборщик', desc: 'Наборы собираются сами. Вы — больше не нужны.' },
  { id: 'chain', base: 5e6, k: 6, max: 5, name: () => 'Сборка на блокчейне', desc: 'x5 к оплате. Никто не знает почему.' },
  { id: 'delegate', base: 6e9, k: 1, max: 1, name: () => 'Делегировать себя', desc: 'Финальная стадия карьеры инженера.' },
];

export function newState() {
  const lv = {};
  for (const u of UPG) lv[u.id] = 0;
  return { money: 0, total: 0, bricks: 0, sets: 0, taps: 0, lv, boost: 0, t: 0, clock: 360, day: 1 };
}

export const cost = (u, l) => Math.ceil(u.base * Math.pow(u.k, l));
export const maxed = (u, l) => u.max != null && l >= u.max;

export function derive(s) {
  const L = s.lv;
  const tap = 1 + L.finger;
  let bps = L.coffee * 1 + L.intern * 6 + L.robot * 40 + L.ai * 8 * AVG_SET;
  const price = (1 + 0.5 * L.course) * Math.pow(2, L.senior) * Math.pow(5, L.chain) * (s.boost > 0 ? 2 : 1);
  return { tap, bps, price, instant: L.ai > 0, motivation: 100 + 7 * L.poster };
}

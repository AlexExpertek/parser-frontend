import type {
  ItemListResponse,
  ItemResponse,
  ItemsQuery,
  LogLevel,
  RunListResponse,
  RunLogListResponse,
  RunLogResponse,
  RunResponse,
  SourceResponse,
} from '@/shared/api/types';

const at = (minutesFromNow: number): string =>
  new Date(Date.now() + minutesFromNow * 60_000).toISOString();
const nowIso = (): string => new Date().toISOString();

let nextLogId = 1;
let nextRunId = 8;
let nextItemId = 1;

const sourceDates = { created_at: at(-60 * 24 * 120), updated_at: at(-60 * 24) };

export const mockSources: SourceResponse[] = [
  {
    id: 1,
    key: 'sibur',
    name: 'СИБУР',
    base_url: 'https://www.sibur.ru/',
    start_urls: ['https://www.sibur.ru/ru/'],
    mode: 'auto',
    max_pages: 30,
    max_depth: 2,
    delay_seconds: 0.7,
    obey_robots: true,
    include_patterns: ['https?://(www\\.)?sibur\\.ru/'],
    exclude_patterns: ['/(upload|bitrix|search)/', '\\.(pdf|zip|docx?|jpe?g|png|svg)$'],
    product_link_patterns: ['/products/', '/clients/', '/industry-solutions/', '/about/'],
    selectors: {},
    auth: {},
    enabled: true,
    ...sourceDates,
  },
  {
    id: 2,
    key: 'neftegaz',
    name: 'Neftegaz.RU',
    base_url: 'https://neftegaz.ru/',
    start_urls: ['https://neftegaz.ru/'],
    mode: 'http',
    max_pages: 40,
    max_depth: 2,
    delay_seconds: 0.7,
    obey_robots: true,
    include_patterns: ['https?://(www\\.)?neftegaz\\.ru/(news|articles|tags)/'],
    exclude_patterns: ['/(upload|bitrix|search|ajax|personal)/', '\\.(pdf|zip|jpe?g|png)$'],
    product_link_patterns: ['/news/|/articles/'],
    selectors: {},
    auth: {},
    enabled: true,
    ...sourceDates,
  },
  {
    id: 3,
    key: 'chemport',
    name: 'ChemPort.Ru',
    base_url: 'https://chemport.ru/',
    start_urls: ['https://chemport.ru/'],
    mode: 'http',
    max_pages: 25,
    max_depth: 2,
    delay_seconds: 0.7,
    obey_robots: true,
    include_patterns: ['https?://(www\\.)?chemport\\.ru/'],
    exclude_patterns: ['/(upload|search|forum|bitrix)/', '\\.(pdf|zip|jpe?g|png)$'],
    product_link_patterns: [],
    selectors: {},
    auth: {},
    enabled: true,
    ...sourceDates,
  },
  {
    id: 4,
    key: 'metaprom',
    name: 'Метапром',
    base_url: 'https://metaprom.ru/',
    start_urls: ['https://metaprom.ru/'],
    mode: 'http',
    max_pages: 25,
    max_depth: 2,
    delay_seconds: 0.7,
    obey_robots: true,
    include_patterns: ['https?://(www\\.)?metaprom\\.ru/'],
    exclude_patterns: ['/(upload|bitrix)/', '\\.(pdf|zip|jpe?g|png)$'],
    product_link_patterns: [],
    selectors: {},
    auth: {},
    enabled: true,
    ...sourceDates,
  },
];

export const mockRuns: RunResponse[] = [
  {
    id: 1,
    status: 'completed',
    trigger: 'manual',
    cancel_requested: false,
    pages_processed: 12,
    items_found: 5,
    errors_count: 0,
    error_message: null,
    params: {},
    created_at: at(-185),
    started_at: at(-184),
    finished_at: at(-178),
  },
  {
    id: 2,
    status: 'completed',
    trigger: 'schedule',
    cancel_requested: false,
    pages_processed: 27,
    items_found: 9,
    errors_count: 1,
    error_message: null,
    params: {},
    created_at: at(-310),
    started_at: at(-309),
    finished_at: at(-301),
  },
  {
    id: 3,
    status: 'failed',
    trigger: 'manual',
    cancel_requested: false,
    pages_processed: 7,
    items_found: 0,
    errors_count: 4,
    error_message: 'Превышено время ожидания ответа источника (timeout 20s)',
    params: {},
    created_at: at(-420),
    started_at: at(-419),
    finished_at: at(-415),
  },
  {
    id: 4,
    status: 'cancelled',
    trigger: 'manual',
    cancel_requested: true,
    pages_processed: 9,
    items_found: 2,
    errors_count: 0,
    error_message: null,
    params: {},
    created_at: at(-520),
    started_at: at(-519),
    finished_at: at(-514),
  },
  {
    id: 5,
    status: 'completed',
    trigger: 'manual',
    cancel_requested: false,
    pages_processed: 58,
    items_found: 24,
    errors_count: 2,
    error_message: null,
    params: {},
    created_at: at(-1460),
    started_at: at(-1459),
    finished_at: at(-1447),
  },
  {
    id: 6,
    status: 'running',
    trigger: 'manual',
    cancel_requested: false,
    pages_processed: 18,
    items_found: 6,
    errors_count: 0,
    error_message: null,
    params: {},
    created_at: at(-6),
    started_at: at(-5),
    finished_at: null,
  },
  {
    id: 7,
    status: 'queued',
    trigger: 'manual',
    cancel_requested: false,
    pages_processed: 0,
    items_found: 0,
    errors_count: 0,
    error_message: null,
    params: {},
    created_at: at(-1),
    started_at: null,
    finished_at: null,
  },
];

export const mockLogs: Record<number, RunLogResponse[]> = {};

function appendLog(
  runId: number,
  level: LogLevel,
  message: string,
  createdAt: string = nowIso(),
): RunLogResponse {
  const log: RunLogResponse = {
    id: nextLogId++,
    run_id: runId,
    level,
    message,
    created_at: createdAt,
  };
  const list = mockLogs[runId];
  if (list) {
    list.push(log);
  } else {
    mockLogs[runId] = [log];
  }
  return log;
}

function seedLogs(runId: number, entries: Array<[number, LogLevel, string]>): void {
  mockLogs[runId] = [];
  for (const [minutes, level, message] of entries) {
    appendLog(runId, level, message, at(minutes));
  }
}

seedLogs(1, [
  [-184, 'info', 'Запуск парсера начат'],
  [-183.8, 'info', 'Источник: СИБУР (https://www.sibur.ru/)'],
  [-180, 'info', 'Обработано страниц: 12, найдено товаров: 5'],
  [-178, 'info', 'Обход завершён'],
]);
seedLogs(2, [
  [-309, 'info', 'Запуск парсера начат'],
  [-308, 'info', 'Источник: Neftegaz.RU (https://neftegaz.ru/)'],
  [-305, 'warning', 'Пропущена страница https://neftegaz.ru/ajax/feed — исключена шаблоном'],
  [-304, 'info', 'Источник: ChemPort.Ru (https://chemport.ru/)'],
  [-301, 'info', 'Обход завершён: обработано 27 страниц, найдено 9 товаров'],
]);
seedLogs(3, [
  [-419, 'info', 'Запуск парсера начат'],
  [-418.5, 'info', 'Источник: Метапром (https://metaprom.ru/)'],
  [-418, 'error', 'HTTP 504 при загрузке https://metaprom.ru/catalog/polymers'],
  [-417, 'warning', 'Повтор запроса 1/2 через 2 с'],
  [-415, 'error', 'Источник metaprom завершился с ошибкой: timeout 20s'],
]);
seedLogs(4, [
  [-519, 'info', 'Запуск парсера начат'],
  [-518, 'info', 'Источник: ChemPort.Ru (https://chemport.ru/)'],
  [-516, 'info', 'Обработано страниц: 9, найдено товаров: 2'],
  [-514.2, 'warning', 'Получен запрос на отмену задачи'],
  [-514, 'info', 'Запуск отменён'],
]);
seedLogs(5, [
  [-1459, 'info', 'Запуск парсера начат'],
  [-1458, 'info', 'Источник: СИБУР (https://www.sibur.ru/)'],
  [-1455, 'info', 'Источник: Neftegaz.RU (https://neftegaz.ru/)'],
  [-1452, 'warning', 'Дубликат товара: «Бензол нефтяной технический» уже сохранён'],
  [-1450, 'info', 'Источник: ChemPort.Ru (https://chemport.ru/)'],
  [-1448, 'info', 'Источник: Метапром (https://metaprom.ru/)'],
  [-1447, 'info', 'Обход завершён: обработано 58 страниц, найдено 24 товара'],
]);
seedLogs(6, [
  [-5, 'info', 'Запуск парсера начат'],
  [-4.8, 'info', 'Источник: СИБУР (https://www.sibur.ru/)'],
  [-4, 'info', 'Обработано страниц: 6, найдено товаров: 2'],
  [-3, 'info', 'Источник: Neftegaz.RU (https://neftegaz.ru/)'],
  [-2, 'info', 'Обработано страниц: 12, найдено товаров: 4'],
  [-1, 'info', 'Источник: ChemPort.Ru (https://chemport.ru/)'],
  [-0.5, 'info', 'Обработано страниц: 18, найдено товаров: 6'],
]);
seedLogs(7, [[-1, 'info', 'Задача создана и поставлена в очередь']]);

interface ProductTemplate {
  name: string;
  article: string;
  slug: string;
  description: string;
  characteristics: Record<string, string>;
  keywords: string[];
  email: string;
  phone: string;
}

const productTemplates: ProductTemplate[] = [
  {
    name: 'Полипропилен гранулированный PP H030 GP',
    article: 'PP-H030',
    slug: 'polypropylene-h030-gp',
    description:
      'Полипропилен общего назначения для литья под давлением и производства упаковочных материалов. Отличается высокой текучестью расплава и стабильностью физико-механических свойств.',
    characteristics: {
      'Показатель текучести расплава': '3,0–3,5 г/10 мин',
      Плотность: '905 кг/м³',
      'Температура плавления': '160–165 °C',
      Упаковка: 'мешки по 25 кг',
    },
    keywords: ['полипропилен', 'PP', 'гранулят', 'полимеры', 'литьё'],
    email: 'sales@sibur.ru',
    phone: '+7 (495) 777-77-01',
  },
  {
    name: 'Полиэтилен высокого давления 15803-020',
    article: 'PE-15803',
    slug: 'polyethylene-15803-020',
    description:
      'Полиэтилен низкой плотности для изготовления плёнок, труб и изоляционных материалов. Хорошая эластичность и стойкость к растрескиванию.',
    characteristics: {
      Марка: '15803-020',
      Плотность: '919 кг/м³',
      'Показатель текучести': '2,0 г/10 мин',
      Стандарт: 'ГОСТ 16337-77',
    },
    keywords: ['полиэтилен', 'ПВД', 'плёнка', 'полимеры'],
    email: 'sales@sibur.ru',
    phone: '+7 (495) 777-77-02',
  },
  {
    name: 'Бензол нефтяной технический',
    article: 'BZ-099',
    slug: 'benzene-petroleum',
    description:
      'Бензол нефтяной технический применяется в нефтехимическом синтезе для производства стирола, фенола, капролактама и других продуктов органического синтеза.',
    characteristics: {
      'Объёмная доля бензола': 'не менее 99,9%',
      'Температура кипения': '80,1 °C',
      'Массовая доля серы': 'не более 0,0005%',
      'Класс опасности': '2',
    },
    keywords: ['бензол', 'ароматика', 'нефтехимия', 'растворитель'],
    email: 'chemical@neftegaz.ru',
    phone: '+7 (495) 120-45-10',
  },
  {
    name: 'Стирол мономер технический',
    article: 'ST-100',
    slug: 'styrene-monomer',
    description:
      'Стирол товарный для производства полистирола, АБС-пластиков, бутадиен-стирольных каучуков и ненасыщенных полиэфирных смол.',
    characteristics: {
      'Массовая доля стирола': 'не менее 99,7%',
      Ингибитор: 'гидрохинон 10–15 ppm',
      Плотность: '906 кг/м³',
      Упаковка: 'стальные цистерны',
    },
    keywords: ['стирол', 'мономер', 'полистирол', 'нефтехимия'],
    email: 'chemical@neftegaz.ru',
    phone: '+7 (495) 120-45-11',
  },
  {
    name: 'Этиленгликоль (МЭГ) высшей очистки',
    article: 'MEG-99',
    slug: 'monoethylene-glycol',
    description:
      'Моноэтиленгликоль высшей очистки для производства полиэфирных волокон, антифризов и растворителей. Прозрачная бесцветная жидкость без механических примесей.',
    characteristics: {
      'Массовая доля основного вещества': '99,9%',
      'Температура застывания': '−13 °C',
      'Цветность по Pt-Co': 'не более 5',
      Упаковка: 'автоцистерны, бочки 200 л',
    },
    keywords: ['этиленгликоль', 'МЭГ', 'антифриз', 'полиэстер'],
    email: 'offer@chemport.ru',
    phone: '+7 (812) 640-22-03',
  },
  {
    name: 'Диэтиленгликоль (ДЭГ) технический',
    article: 'DEG-98',
    slug: 'diethylene-glycol',
    description:
      'Диэтиленгликоль технический используется для осушки природного газа, производства растворителей, пластификаторов и полиуретановых материалов.',
    characteristics: {
      'Массовая доля ДЭГ': 'не менее 98,5%',
      Плотность: '1118 кг/м³',
      'Температура вспышки': '143 °C',
      Упаковка: 'стальные бочки 220 л',
    },
    keywords: ['диэтиленгликоль', 'ДЭГ', 'растворитель', 'осушка газа'],
    email: 'offer@chemport.ru',
    phone: '+7 (812) 640-22-04',
  },
  {
    name: 'Оксид пропилена технический',
    article: 'PO-99',
    slug: 'propylene-oxide',
    description:
      'Оксид пропилена применяется для получения полиэфиров, пропиленгликолей, гликолевых эфиров и специальных добавок.',
    characteristics: {
      'Массовая доля основного вещества': 'не менее 99,5%',
      'Температура кипения': '34,2 °C',
      'Класс опасности': '2',
      Хранение: 'емкости под давлением',
    },
    keywords: ['оксид пропилена', 'пропилен', 'нефтехимия', 'сырьё'],
    email: 'info@metaprom.ru',
    phone: '+7 (495) 660-18-07',
  },
  {
    name: 'Каучук бутадиен-стирольный СКС-30 АРК',
    article: 'SKS-30',
    slug: 'rubber-sks-30-ark',
    description:
      'Бутадиен-стирольный каучук для производства шин, конвейерных лент и резинотехнических изделий. Стабильные показатели вулканизации и высокой износостойкости.',
    characteristics: {
      'Связывание стирола': '29–31%',
      Вязкость: '48–54 ед. Муни',
      'Потеря массы при сушке': 'не более 0,8%',
      Упаковка: 'кипы 30 кг',
    },
    keywords: ['каучук', 'СКС', 'эластомеры', 'шины'],
    email: 'info@metaprom.ru',
    phone: '+7 (495) 660-18-08',
  },
  {
    name: 'Поливинилхлорид суспензионный ПВХ-S-7059М',
    article: 'PVC-7059',
    slug: 'pvc-s-7059m',
    description:
      'ПВХ суспензионный для производства профилей, труб, кабельных пластикатов и листовых материалов.',
    characteristics: {
      'Константа Фикентчера': '70 ± 1',
      'Зольность': 'не более 0,1%',
      'Насыпная плотность': 'не менее 0,48 г/см³',
      Упаковка: 'мешки 25 кг',
    },
    keywords: ['ПВХ', 'поливинилхлорид', 'суспензионный', 'полимеры'],
    email: 'sales@sibur.ru',
    phone: '+7 (495) 777-77-09',
  },
  {
    name: 'Толуол нефтяной технический',
    article: 'TL-099',
    slug: 'toluene-petroleum',
    description:
      'Толуол нефтяной применяется как растворитель и сырьё для органического синтеза, в том числе при производстве изоцианатов и бензойной кислоты.',
    characteristics: {
      'Массовая доля толуола': 'не менее 99,5%',
      'Диапазон кипения': '109–112 °C',
      'Цветность': 'не более 10 ед. Хазена',
      'Класс опасности': '3',
    },
    keywords: ['толуол', 'растворитель', 'ароматика', 'нефтехимия'],
    email: 'chemical@neftegaz.ru',
    phone: '+7 (495) 120-45-12',
  },
  {
    name: 'Изопропиловый спирт (ИПС) марки А',
    article: 'IPA-A',
    slug: 'isopropyl-alcohol-a',
    description:
      'Изопропиловый спирт марки А для электронной промышленности, производства лаков, дезинфицирующих средств и фармацевтических субстанций.',
    characteristics: {
      'Массовая доля ИПС': 'не менее 99,95%',
      'Вода': 'не более 0,05%',
      Плотность: '785 кг/м³',
      Упаковка: 'канистры 20 л, бочки 160 л',
    },
    keywords: ['изопропиловый спирт', 'ИПС', 'растворитель', 'спирты'],
    email: 'offer@chemport.ru',
    phone: '+7 (812) 640-22-11',
  },
  {
    name: 'Масло индустриальное И-20А',
    article: 'OIL-I20A',
    slug: 'industrial-oil-i20a',
    description:
      'Индустриальное масло для смазывания металлорежущих станков, гидравлических систем и промышленного оборудования.',
    characteristics: {
      'Кинематическая вязкость при 40 °C': '18–22 мм²/с',
      'Температура застывания': 'не выше −15 °C',
      'Класс чистоты': '10',
      Упаковка: 'бочки 216,5 л',
    },
    keywords: ['масло', 'смазка', 'индустриальное', 'И-20А'],
    email: 'info@metaprom.ru',
    phone: '+7 (495) 660-18-12',
  },
  {
    name: 'Нитрил акриловой кислоты',
    article: 'AN-99',
    slug: 'acrylonitrile',
    description:
      'Нитрил акриловой кислоты применяется для производства акриловых волокон, АБС-пластиков, акриламида и бутадиен-нитрильных каучуков.',
    characteristics: {
      'Массовая доля основного вещества': 'не менее 99,5%',
      Ингибитор: 'метилгидрохинон',
      'Температура кипения': '77,3 °C',
      'Класс опасности': '2',
    },
    keywords: ['нитрил акриловой кислоты', 'акрилонитрил', 'мономер', 'АБС'],
    email: 'chemical@neftegaz.ru',
    phone: '+7 (495) 120-45-13',
  },
  {
    name: 'Фенол технический синтетический',
    article: 'PH-99',
    slug: 'phenol-technical',
    description:
      'Фенол технический для производства фенолоформальдегидных смол, поликарбонатов, капролактама и антиоксидантов.',
    characteristics: {
      'Массовая доля фенола': 'не менее 99,8%',
      'Температура кристаллизации': 'не ниже 40,5 °C',
      Цветность: 'не более 20 ед. Хазена',
      Упаковка: 'стальные бочки 200 л',
    },
    keywords: ['фенол', 'смолы', 'поликарбонат', 'нефтехимия'],
    email: 'offer@chemport.ru',
    phone: '+7 (812) 640-22-14',
  },
];

const variantLabels = [
  'марка А',
  'марка Б',
  'гранулированный',
  'технический',
  'высшей очистки',
  'полимерный',
];

const runItemOffsets: Record<number, number> = {
  1: -178,
  2: -302,
  4: -514,
  5: -1448,
  6: -4,
};

const sourceContacts: Record<number, { email: string; phone: string }> = {
  1: { email: 'sales@sibur.ru', phone: '+7 (495) 777-77-01' },
  2: { email: 'chemical@neftegaz.ru', phone: '+7 (495) 120-45-10' },
  3: { email: 'offer@chemport.ru', phone: '+7 (812) 640-22-03' },
  4: { email: 'info@metaprom.ru', phone: '+7 (495) 660-18-07' },
};

function buildMockItems(): ItemResponse[] {
  const items: ItemResponse[] = [];
  const itemCount = 68;

  for (let index = 0; index < itemCount; index += 1) {
    const template = productTemplates[index % productTemplates.length];
    const source = mockSources[index % mockSources.length];
    if (!template || !source) continue;
    const runCycle = [1, 1, 2, 5, 1, 2, 6, 5, 4, 2, 1, 5, 2, 6, 1, 5];
    const runId = runCycle[index % runCycle.length] ?? 1;
    const variant = variantLabels[Math.floor(index / productTemplates.length) % variantLabels.length];
    const suffix = variant && index > productTemplates.length - 1 ? `, ${variant}` : '';
    const baseOffset = runItemOffsets[runId] ?? -178;
    const score = 42 + ((index * 17 + 11) % 57);
    const contact = sourceContacts[source.id] ?? { email: template.email, phone: template.phone };
    const email = contact.email;
    const phone = contact.phone;
    const slug = `${template.slug}-${index + 1}`;
    const createdAt = at(baseOffset - (index % 9));

    items.push({
      id: nextItemId++,
      run_id: runId,
      source_id: source.id,
      page_id: index + 1,
      url: `${source.base_url}products/${slug}`,
      name: `${template.name}${suffix}`,
      article: `${template.article}-${String(index + 1).padStart(2, '0')}`,
      email,
      phone,
      emails: index % 3 === 0 ? [email, 'sales@parser-demo.ru'] : [email],
      phones: index % 4 === 0 ? [phone, '+7 (495) 120-45-67'] : [phone],
      description: template.description,
      characteristics: {
        ...template.characteristics,
        'Номер партии': `П-${String(2400 + index).padStart(4, '0')}`,
        'Страна производства': 'Россия',
      },
      keywords: template.keywords,
      score,
      created_at: createdAt,
    });
  }

  return items;
}

export const mockItems: ItemResponse[] = buildMockItems();

export function findMockRun(id: number): RunResponse | undefined {
  return mockRuns.find((run) => run.id === id);
}

export function listMockRuns(limit = 20, offset = 0): RunListResponse {
  const sorted = [...mockRuns].sort((a, b) => b.id - a.id);
  return {
    items: sorted.slice(offset, offset + limit),
    total: sorted.length,
    limit,
    offset,
  };
}

export function createMockRun(): RunResponse {
  const id = nextRunId++;
  const created = nowIso();
  const run: RunResponse = {
    id,
    status: 'queued',
    trigger: 'manual',
    cancel_requested: false,
    pages_processed: 0,
    items_found: 0,
    errors_count: 0,
    error_message: null,
    params: {},
    created_at: created,
    started_at: null,
    finished_at: null,
  };
  mockRuns.push(run);
  mockLogs[id] = [];
  appendLog(id, 'info', 'Задача создана и поставлена в очередь', created);
  return run;
}

export function cancelMockRun(id: number): RunResponse | undefined {
  const run = findMockRun(id);
  if (!run) return undefined;
  run.cancel_requested = true;
  if (run.status === 'queued') {
    run.status = 'cancelled';
    run.finished_at = nowIso();
    appendLog(id, 'warning', 'Задача отменена до запуска');
  }
  return run;
}

export function getMockLogs(runId: number, limit = 200): RunLogListResponse {
  const logs = mockLogs[runId] ?? [];
  return { items: logs.slice(-limit), total: logs.length };
}

export function appendMockLog(
  runId: number,
  level: LogLevel,
  message: string,
  createdAt?: string,
): RunLogResponse {
  return appendLog(runId, level, message, createdAt);
}

export function queryMockItems(query: ItemsQuery = {}): ItemListResponse {
  const limit = query.limit ?? 50;
  const offset = query.offset ?? 0;
  const normalizedQ = query.q?.trim().toLowerCase() ?? '';

  const filtered = mockItems
    .filter((item) => (query.run_id ? item.run_id === query.run_id : true))
    .filter((item) => (query.source_id ? item.source_id === query.source_id : true))
    .filter((item) => {
      if (!normalizedQ) return true;
      const haystack = [
        item.name,
        item.article ?? '',
        item.description ?? '',
        item.keywords.join(' '),
        item.email ?? '',
        item.phone ?? '',
      ]
        .join(' ')
        .toLowerCase();
      return haystack.includes(normalizedQ);
    })
    .sort((a, b) => b.id - a.id);

  return {
    items: filtered.slice(offset, offset + limit),
    total: filtered.length,
    limit,
    offset,
  };
}

export function addMockItemsForRun(runId: number, count = 3): ItemResponse[] {
  const created: ItemResponse[] = [];
  const startIndex = mockItems.length;
  for (let i = 0; i < count; i += 1) {
    const template = productTemplates[(startIndex + i) % productTemplates.length];
    const source = mockSources[(startIndex + i) % mockSources.length];
    if (!template || !source) continue;
    const id = nextItemId++;
    const score = 45 + ((id * 13 + 7) % 52);
    const contact = sourceContacts[source.id] ?? { email: template.email, phone: template.phone };
    const item: ItemResponse = {
      id,
      run_id: runId,
      source_id: source.id,
      page_id: id,
      url: `${source.base_url}products/${template.slug}-new-${id}`,
      name: `${template.name} — свежий результат`,
      article: `${template.article}-N${String(id).slice(-3)}`,
      email: contact.email,
      phone: contact.phone,
      emails: [contact.email],
      phones: [contact.phone],
      description: template.description,
      characteristics: {
        ...template.characteristics,
        'Номер партии': `П-${String(5000 + id).padStart(4, '0')}`,
        'Страна производства': 'Россия',
      },
      keywords: template.keywords,
      score,
      created_at: nowIso(),
    };
    mockItems.push(item);
    created.push(item);
  }
  return created;
}

function csvEscape(value: unknown): string {
  const text = value === null || value === undefined ? '' : String(value);
  return `"${text.replace(/"/g, '""')}"`;
}

export function buildProductsCsv(items: ItemResponse[]): string {
  const headers = [
    'ID',
    'Наименование',
    'Артикул',
    'E-mail',
    'Телефон',
    'Источник',
    'Ключевые слова',
    'Скоринг',
    'Дата',
    'URL',
    'Описание',
  ];
  const rows = items.map((item) => {
    const source = mockSources.find((entry) => entry.id === item.source_id);
    return [
      item.id,
      item.name,
      item.article ?? '',
      item.email ?? '',
      item.phone ?? '',
      source?.name ?? String(item.source_id),
      item.keywords.join(', '),
      item.score,
      item.created_at,
      item.url,
      item.description ?? '',
    ]
      .map(csvEscape)
      .join(';');
  });
  return `\uFEFF${headers.map(csvEscape).join(';')}\n${rows.join('\n')}`;
}

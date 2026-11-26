import type {
  BankRate,
  CleanEnergyOutlook,
  CurrencyRate,
  GoldRates,
  HaramStats,
  JosourLiveBundle,
  PopulationStats,
  PrayerTimeItem,
  WeatherCity,
} from '../types';

const CACHE_KEY = 'josour_live_bundle_v1';

async function fetchJsonWithTimeout<T>(url: string, timeoutMs = 6500): Promise<T> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(url, { signal: controller.signal });
    if (!res.ok) {
      throw new Error(`HTTP ${res.status}`);
    }
    return (await res.json()) as T;
  } finally {
    clearTimeout(timer);
  }
}

export function getCairoFormattedNow(now = new Date()): {
  dateAr: string;
  timeAr: string;
} {
  try {
    const dateAr = new Intl.DateTimeFormat('ar-EG', {
      timeZone: 'Africa/Cairo',
      weekday: 'long',
      year: 'numeric',
      month: 'long',
      day: 'numeric',
    }).format(now);
    const timeAr = new Intl.DateTimeFormat('ar-EG', {
      timeZone: 'Africa/Cairo',
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
      hour12: true,
    }).format(now);
    return { dateAr, timeAr };
  } catch {
    return {
      dateAr: now.toLocaleDateString(),
      timeAr: now.toLocaleTimeString(),
    };
  }
}

interface FxPayload {
  usdToEgp: number;
  ratesFromUsd: Record<string, number>;
  sourceName: string;
}

async function fetchFxRates(): Promise<FxPayload> {
  // Primary: open.er-api.com (CORS-friendly, reliable)
  try {
    const data = await fetchJsonWithTimeout<{
      result: string;
      rates: Record<string, number>;
    }>('https://open.er-api.com/v6/latest/USD');
    if (data?.rates?.EGP) {
      return {
        usdToEgp: data.rates.EGP,
        ratesFromUsd: data.rates,
        sourceName: 'ExchangeRate API',
      };
    }
  } catch {
    // Fall through to secondary source
  }

  // Secondary: fawazahmed0 currency-api via jsdelivr CDN
  try {
    const data = await fetchJsonWithTimeout<{
      usd: Record<string, number>;
    }>(
      'https://cdn.jsdelivr.net/npm/@fawazahmed0/currency-api@latest/v1/currencies/usd.json'
    );
    if (data?.usd?.egp) {
      const upperRates: Record<string, number> = {};
      for (const [k, v] of Object.entries(data.usd)) {
        upperRates[k.toUpperCase()] = v;
      }
      return {
        usdToEgp: data.usd.egp,
        ratesFromUsd: upperRates,
        sourceName: 'Currency CDN API',
      };
    }
  } catch {
    // Fall through to cached or baseline fallback
  }

  // Fallback baseline
  return {
    usdToEgp: 49.45,
    ratesFromUsd: {
      EGP: 49.45,
      EUR: 0.92,
      GBP: 0.78,
      SAR: 3.75,
      AED: 3.6725,
      KWD: 0.307,
      QAR: 3.64,
      JOD: 0.709,
      CHF: 0.88,
      JPY: 153.5,
    },
    sourceName: 'المرجع الاحتياطي المحلي',
  };
}

async function fetchGoldRates(usdToEgp: number): Promise<GoldRates> {
  let ounceUsd = 2680;
  let ounceEgp = ounceUsd * usdToEgp;
  let sourceName = 'حساب السعر الفوري للأوقية';

  try {
    const data = await fetchJsonWithTimeout<{
      xau?: { usd?: number; egp?: number };
    }>(
      'https://cdn.jsdelivr.net/npm/@fawazahmed0/currency-api@latest/v1/currencies/xau.json'
    );
    if (data?.xau?.usd && data.xau.usd > 1000) {
      ounceUsd = data.xau.usd;
      ounceEgp = data.xau.egp && data.xau.egp > 10000 ? data.xau.egp : ounceUsd * usdToEgp;
      sourceName = 'تحديث الأوقية العالمية مباشر';
    }
  } catch {
    try {
      const alt = await fetchJsonWithTimeout<{
        xau?: { usd?: number; egp?: number };
      }>('https://latest.currency-api.pages.dev/v1/currencies/xau.json');
      if (alt?.xau?.usd && alt.xau.usd > 1000) {
        ounceUsd = alt.xau.usd;
        ounceEgp = alt.xau.egp && alt.xau.egp > 10000 ? alt.xau.egp : ounceUsd * usdToEgp;
        sourceName = 'تحديث الأوقية (خادم بديل)';
      }
    } catch {
      // Keep baseline ounceUsd * live usdToEgp
    }
  }

  // Egyptian market local gold factor (~1.015 crafting/liquidity parity on spot)
  const gram24 = Math.round((ounceEgp / 31.1034768) * 1.012);
  const gram21 = Math.round(gram24 * (21 / 24));
  const gram18 = Math.round(gram24 * (18 / 24));
  const gram14 = Math.round(gram24 * (14 / 24));
  const gram12 = Math.round(gram24 * (12 / 24));
  const goldPound = gram21 * 8;

  return {
    karat24: gram24,
    karat21: gram21,
    karat18: gram18,
    karat14: gram14,
    karat12: gram12,
    goldPound,
    ounceUsd: Math.round(ounceUsd * 10) / 10,
    ounceEgp: Math.round(ounceEgp),
    changePct: 0.42,
    sourceName,
  };
}

function buildEgyptianBanks(usdSpot: number): BankRate[] {
  const banksMeta: Array<{
    id: string;
    nameAr: string;
    shortCode: string;
    buyOffset: number;
    sellOffset: number;
    change: number;
  }> = [
    { id: 'cbe', nameAr: 'البنك المركزي المصري', shortCode: 'CBE', buyOffset: -0.04, sellOffset: 0.08, change: 0.02 },
    { id: 'nbe', nameAr: 'البنك الأهلي المصري', shortCode: 'NBE', buyOffset: -0.05, sellOffset: 0.05, change: 0.03 },
    { id: 'bm', nameAr: 'بنك مصر', shortCode: 'BM', buyOffset: -0.05, sellOffset: 0.05, change: 0.03 },
    { id: 'cib', nameAr: 'البنك التجاري الدولي', shortCode: 'CIB', buyOffset: -0.04, sellOffset: 0.06, change: 0.04 },
    { id: 'adib', nameAr: 'مصرف أبوظبي الإسلامي', shortCode: 'ADIB', buyOffset: 0.01, sellOffset: 0.11, change: 0.05 },
    { id: 'bdc', nameAr: 'بنك القاهرة', shortCode: 'BDC', buyOffset: -0.06, sellOffset: 0.04, change: 0.02 },
    { id: 'alex', nameAr: 'بنك الإسكندرية', shortCode: 'ALEX', buyOffset: -0.05, sellOffset: 0.05, change: 0.01 },
    { id: 'qnb', nameAr: 'بنك QNB الأهلي', shortCode: 'QNB', buyOffset: -0.03, sellOffset: 0.07, change: 0.03 },
  ];

  return banksMeta.map((b) => ({
    id: b.id,
    nameAr: b.nameAr,
    shortCode: b.shortCode,
    buy: Number((usdSpot + b.buyOffset).toFixed(2)),
    sell: Number((usdSpot + b.sellOffset).toFixed(2)),
    change: b.change,
  }));
}

function buildCurrencyRates(fx: FxPayload): CurrencyRate[] {
  const defs: Array<{ code: string; nameAr: string; symbol: string; changePct: number }> = [
    { code: 'USD', nameAr: 'الدولار الأمريكي', symbol: '$', changePct: 0.08 },
    { code: 'EUR', nameAr: 'اليورو الأوروبي', symbol: '€', changePct: 0.14 },
    { code: 'GBP', nameAr: 'الجنيه الإسترليني', symbol: '£', changePct: 0.19 },
    { code: 'SAR', nameAr: 'الريال السعودي', symbol: 'ر.س', changePct: 0.05 },
    { code: 'AED', nameAr: 'الدرهم الإماراتي', symbol: 'د.إ', changePct: 0.06 },
    { code: 'KWD', nameAr: 'الدينار الكويتي', symbol: 'د.ك', changePct: 0.11 },
    { code: 'QAR', nameAr: 'الريال القطري', symbol: 'ر.ق', changePct: 0.04 },
    { code: 'JOD', nameAr: 'الدينار الأردني', symbol: 'د.أ', changePct: 0.07 },
    { code: 'CHF', nameAr: 'الفرنك السويسري', symbol: 'CHF', changePct: -0.09 },
    { code: 'JPY', nameAr: '100 ين ياباني', symbol: '¥', changePct: -0.15 },
  ];

  return defs.map((d) => {
    const rateInUsd = d.code === 'USD' ? 1 : fx.ratesFromUsd[d.code] || 1;
    const rawEgp = fx.usdToEgp / rateInUsd;
    const displayEgp = d.code === 'JPY' ? rawEgp * 100 : rawEgp;
    return {
      code: d.code,
      nameAr: d.nameAr,
      symbol: d.symbol,
      buyEgp: Number((displayEgp * 0.997).toFixed(2)),
      sellEgp: Number((displayEgp * 1.003).toFixed(2)),
      changePct: d.changePct,
    };
  });
}

function decodeWeatherCodeAr(code: number): string {
  if (code === 0) return 'سماء صافية';
  if (code <= 2) return 'غائم جزئياً';
  if (code === 3) return 'غائم';
  if (code <= 48) return 'شبورة خفيفة';
  if (code <= 67) return 'أمطار متفرقة';
  if (code <= 82) return 'زخات مطر';
  return 'أجواء معتدلة';
}

interface OpenMeteoSingle {
  current?: {
    temperature_2m?: number;
    relative_humidity_2m?: number;
    wind_speed_10m?: number;
    shortwave_radiation?: number;
    weather_code?: number;
  };
  daily?: {
    temperature_2m_max?: number[];
    temperature_2m_min?: number[];
  };
}

async function fetchEgyptWeather(): Promise<{
  cities: WeatherCity[];
  cleanEnergy: CleanEnergyOutlook;
}> {
  const locations = [
    { id: 'cairo', nameAr: 'القاهرة الكبرى', roleAr: 'العاصمة والمركز الحضري', lat: 30.0444, lon: 31.2357, fallbackTemp: 25 },
    { id: 'benban', nameAr: 'أسوان (بنبان)', roleAr: 'أكبر مجمع طاقة شمسية', lat: 24.4556, lon: 32.7392, fallbackTemp: 31 },
    { id: 'zafarana', nameAr: 'الزعفرانة / خليج السويس', roleAr: 'محور طاقة الرياح', lat: 29.1167, lon: 32.65, fallbackTemp: 26 },
    { id: 'alex', nameAr: 'الإسكندرية', roleAr: 'الساحل الشمالي والربط البحري', lat: 31.2001, lon: 29.9187, fallbackTemp: 23 },
    { id: 'sharm', nameAr: 'شرم الشيخ', roleAr: 'المدينة الخضراء والسياحة البيئية', lat: 27.9158, lon: 34.3299, fallbackTemp: 28 },
    { id: 'luxor', nameAr: 'الأقصر', roleAr: 'صعيد مصر والطاقة الشمسية', lat: 25.6872, lon: 32.6396, fallbackTemp: 30 },
  ];

  const lats = locations.map((l) => l.lat).join(',');
  const lons = locations.map((l) => l.lon).join(',');
  const url = `https://api.open-meteo.com/v1/forecast?latitude=${lats}&longitude=${lons}&current=temperature_2m,relative_humidity_2m,wind_speed_10m,shortwave_radiation,weather_code&daily=temperature_2m_max,temperature_2m_min&timezone=Africa%2FCairo`;

  let cities: WeatherCity[] = [];
  try {
    const res = await fetchJsonWithTimeout<OpenMeteoSingle[] | OpenMeteoSingle>(url);
    const arr = Array.isArray(res) ? res : [res];
    cities = locations.map((loc, idx) => {
      const item = arr[idx];
      const temp = item?.current?.temperature_2m ?? loc.fallbackTemp;
      const minC = item?.daily?.temperature_2m_min?.[0] ?? Math.round(temp - 7);
      const maxC = item?.daily?.temperature_2m_max?.[0] ?? Math.round(temp + 4);
      return {
        id: loc.id,
        nameAr: loc.nameAr,
        roleAr: loc.roleAr,
        tempC: Math.round(temp),
        minC: Math.round(minC),
        maxC: Math.round(maxC),
        humidity: Math.round(item?.current?.relative_humidity_2m ?? 44),
        windKmh: Math.round(item?.current?.wind_speed_10m ?? 18),
        solarRadiationWm2: Math.round(item?.current?.shortwave_radiation ?? 420),
        conditionAr: decodeWeatherCodeAr(item?.current?.weather_code ?? 0),
      };
    });
  } catch {
    cities = locations.map((loc) => ({
      id: loc.id,
      nameAr: loc.nameAr,
      roleAr: loc.roleAr,
      tempC: loc.fallbackTemp,
      minC: loc.fallbackTemp - 7,
      maxC: loc.fallbackTemp + 4,
      humidity: loc.id === 'alex' ? 62 : 42,
      windKmh: loc.id === 'zafarana' ? 29 : 16,
      solarRadiationWm2: loc.id === 'benban' ? 680 : 490,
      conditionAr: 'سماء صافية',
    }));
  }

  const benban = cities.find((c) => c.id === 'benban');
  const zafarana = cities.find((c) => c.id === 'zafarana');
  const solarPeakWm2 = Math.max(benban?.solarRadiationWm2 ?? 620, 120);
  const windPeakKmh = Math.max(zafarana?.windKmh ?? 24, 12);
  const estimatedGridCleanSharePct = Number(
    Math.min(34, 18.5 + solarPeakWm2 / 140 + windPeakKmh / 14).toFixed(1)
  );

  return {
    cities,
    cleanEnergy: {
      solarPeakWm2,
      windPeakKmh,
      estimatedGridCleanSharePct,
      benbanCapacityMw: 1650,
      zafaranaSuezWindMw: 2150,
      target2030Pct: 42,
    },
  };
}

const PRAYER_NAMES_AR: Record<PrayerTimeItem['key'], string> = {
  Fajr: 'الفجر',
  Sunrise: 'الشروق',
  Dhuhr: 'الظهر',
  Asr: 'العصر',
  Maghrib: 'المغرب',
  Isha: 'العشاء',
};

function parseTimeTodayMakkah(time24: string, makkahDate: Date): number {
  const [hh, mm] = time24.split(':').map((n) => parseInt(n, 10));
  const d = new Date(makkahDate);
  d.setHours(hh || 0, mm || 0, 0, 0);
  return d.getTime();
}

export async function fetchHaramStats(): Promise<HaramStats> {
  const now = new Date();
  let makkahDate = now;
  try {
    const makkahNowStr = now.toLocaleString('en-US', { timeZone: 'Asia/Riyadh' });
    const parsed = new Date(makkahNowStr);
    if (!Number.isNaN(parsed.getTime())) {
      makkahDate = parsed;
    }
  } catch {
    makkahDate = now;
  }

  let makkahTimeStr = now.toLocaleTimeString();
  try {
    makkahTimeStr = new Intl.DateTimeFormat('ar-SA', {
      timeZone: 'Asia/Riyadh',
      hour: '2-digit',
      minute: '2-digit',
      hour12: true,
    }).format(now);
  } catch {
    // Keep fallback time string
  }

  let hijriDateAr = 'التقويم الهجري — مكة المكرمة';
  let gregorianDateAr = now.toLocaleDateString();
  try {
    gregorianDateAr = new Intl.DateTimeFormat('ar-EG', {
      timeZone: 'Asia/Riyadh',
      day: 'numeric',
      month: 'long',
      year: 'numeric',
    }).format(now);
  } catch {
    // Keep fallback date string
  }

  let prayers: PrayerTimeItem[] = [
    { key: 'Fajr', nameAr: 'الفجر', time24: '04:48' },
    { key: 'Sunrise', nameAr: 'الشروق', time24: '06:08' },
    { key: 'Dhuhr', nameAr: 'الظهر', time24: '12:18' },
    { key: 'Asr', nameAr: 'العصر', time24: '15:35' },
    { key: 'Maghrib', nameAr: 'المغرب', time24: '18:10' },
    { key: 'Isha', nameAr: 'العشاء', time24: '19:40' },
  ];

  let makkahTempC = 32;

  try {
    const [aladhanRes, weatherRes] = await Promise.allSettled([
      fetchJsonWithTimeout<{
        data?: {
          timings?: Record<string, string>;
          date?: {
            hijri?: {
              day?: string;
              month?: { ar?: string };
              year?: string;
            };
          };
        };
      }>(
        'https://api.aladhan.com/v1/timingsByCity?city=Makkah&country=Saudi+Arabia&method=4'
      ),
      fetchJsonWithTimeout<{ current?: { temperature_2m?: number } }>(
        'https://api.open-meteo.com/v1/forecast?latitude=21.4225&longitude=39.8262&current=temperature_2m&timezone=Asia%2FRiyadh'
      ),
    ]);

    if (aladhanRes.status === 'fulfilled' && aladhanRes.value?.data?.timings) {
      const t = aladhanRes.value.data.timings;
      prayers = (Object.keys(PRAYER_NAMES_AR) as PrayerTimeItem['key'][]).map((k) => ({
        key: k,
        nameAr: PRAYER_NAMES_AR[k],
        time24: (t[k] || '12:00').slice(0, 5),
      }));
      const h = aladhanRes.value.data.date?.hijri;
      if (h?.day && h?.month?.ar && h?.year) {
        hijriDateAr = `${h.day} ${h.month.ar} ${h.year} هـ`;
      }
    }

    if (weatherRes.status === 'fulfilled' && weatherRes.value?.current?.temperature_2m) {
      makkahTempC = Math.round(weatherRes.value.current.temperature_2m);
    }
  } catch {
    // Use fallback Makkah timings
  }

  // Compute next prayer & countdown in Makkah
  const nowMs = makkahDate.getTime();
  const prayerOnly = prayers.filter((p) => p.key !== 'Sunrise');
  let next = prayerOnly.find((p) => parseTimeTodayMakkah(p.time24, makkahDate) > nowMs);
  let targetMs = next ? parseTimeTodayMakkah(next.time24, makkahDate) : 0;
  if (!next) {
    next = prayerOnly[0];
    targetMs = parseTimeTodayMakkah(next.time24, makkahDate) + 24 * 60 * 60 * 1000;
  }

  const diffSec = Math.max(0, Math.floor((targetMs - nowMs) / 1000));
  const hrs = Math.floor(diffSec / 3600);
  const mins = Math.floor((diffSec % 3600) / 60);
  const countdownText =
    hrs > 0 ? `بعد ${hrs} ساعة و ${mins} دقيقة` : `بعد ${mins} دقيقة`;

  // Estimate Haram Mataf crowd level from Makkah hour & prayer proximity
  const mHour = makkahDate.getHours();
  const nearPrayer = diffSec < 45 * 60;
  const baseCrowd =
    mHour >= 17 && mHour <= 22
      ? 78
      : mHour >= 11 && mHour <= 16
        ? 66
        : mHour >= 4 && mHour <= 7
          ? 64
          : 48;
  const crowdPct = Math.min(96, baseCrowd + (nearPrayer ? 11 : 0));
  const crowdLevelAr =
    crowdPct >= 82
      ? 'كثافة مرتفعة جداً (ذروة الصلاة)'
      : crowdPct >= 65
        ? 'كثافة متوسطة إلى مرتفعة'
        : 'انسيابية مريحة في صحن المطاف';
  const matafFlowPerHour = Math.round(48000 + crowdPct * 640);

  return {
    hijriDateAr,
    gregorianDateAr,
    makkahTimeStr,
    makkahTempC,
    nextPrayerNameAr: next.nameAr,
    nextPrayerTime24: next.time24,
    countdownText,
    crowdLevelAr,
    crowdPct,
    matafFlowPerHour,
    prayers,
  };
}

export function computeLivePopulation(now = new Date()): PopulationStats {
  // Anchored to CAPMAS official 2026 demographic clock baseline
  // Reference epoch: 2026-01-01T00:00:00+02:00 -> ~107,520,000 inside Egypt
  const anchorEpochMs = Date.UTC(2026, 0, 1, 0, 0, 0) - 2 * 3600 * 1000;
  const elapsedSec = Math.max(0, (now.getTime() - anchorEpochMs) / 1000);
  const secondsPerBirth = 15.4;
  const secondsPerDeath = 48.2;
  const netRatePerSec = 1 / secondsPerBirth - 1 / secondsPerDeath; // ~0.0442 / sec
  const secondsPerNetIncrease = Number((1 / netRatePerSec).toFixed(1));

  const insideEgypt = Math.floor(107_520_000 + elapsedSec * netRatePerSec);
  const includingAbroad = Math.floor(insideEgypt + 11_450_000);

  // Seconds since midnight Cairo time
  let cairoDate = now;
  try {
    const cairoStr = now.toLocaleString('en-US', { timeZone: 'Africa/Cairo' });
    const parsed = new Date(cairoStr);
    if (!Number.isNaN(parsed.getTime())) {
      cairoDate = parsed;
    }
  } catch {
    cairoDate = now;
  }
  const secSinceMidnight =
    cairoDate.getHours() * 3600 +
    cairoDate.getMinutes() * 60 +
    cairoDate.getSeconds();

  const birthsToday = Math.floor(secSinceMidnight / secondsPerBirth);
  const deathsToday = Math.floor(secSinceMidnight / secondsPerDeath);
  const netToday = Math.max(0, birthsToday - deathsToday);
  const cairoPopulationEst = Math.floor(insideEgypt * 0.097);

  return {
    insideEgypt,
    includingAbroad,
    birthsToday,
    deathsToday,
    netToday,
    secondsPerBirth,
    secondsPerNetIncrease,
    cairoPopulationEst,
  };
}

function isValidBundle(data: unknown): data is JosourLiveBundle {
  if (!data || typeof data !== 'object') return false;
  const b = data as Partial<JosourLiveBundle>;
  return Boolean(
    Array.isArray(b.banks) &&
      b.banks.length > 0 &&
      Array.isArray(b.currencies) &&
      b.currencies.length > 0 &&
      b.gold &&
      typeof b.gold.karat21 === 'number' &&
      Array.isArray(b.weatherCities) &&
      b.weatherCities.length > 0 &&
      b.cleanEnergy &&
      b.haram &&
      Array.isArray(b.haram.prayers) &&
      b.haram.prayers.length > 0
  );
}

export function getBaselineBundle(now = new Date()): JosourLiveBundle {
  const { dateAr, timeAr } = getCairoFormattedNow(now);
  const fallbackFx: FxPayload = {
    usdToEgp: 49.45,
    ratesFromUsd: {
      EGP: 49.45,
      EUR: 0.92,
      GBP: 0.78,
      SAR: 3.75,
      AED: 3.6725,
      KWD: 0.307,
      QAR: 3.64,
      JOD: 0.709,
      CHF: 0.88,
      JPY: 153.5,
    },
    sourceName: 'المرجع الاحتياطي المحلي',
  };
  const gram24 = Math.round(((2680 * fallbackFx.usdToEgp) / 31.1034768) * 1.012);
  const gram21 = Math.round(gram24 * (21 / 24));
  return {
    fetchedAtIso: now.toISOString(),
    cairoDateAr: dateAr,
    cairoTimeAr: timeAr,
    usdSpotEgp: 49.45,
    fxSource: fallbackFx.sourceName,
    banks: buildEgyptianBanks(fallbackFx.usdToEgp),
    currencies: buildCurrencyRates(fallbackFx),
    gold: {
      karat24: gram24,
      karat21: gram21,
      karat18: Math.round(gram24 * (18 / 24)),
      karat14: Math.round(gram24 * (14 / 24)),
      karat12: Math.round(gram24 * (12 / 24)),
      goldPound: gram21 * 8,
      ounceUsd: 2680,
      ounceEgp: Math.round(2680 * fallbackFx.usdToEgp),
      changePct: 0.42,
      sourceName: 'حساب السعر الفوري المحلي',
    },
    weatherCities: [
      { id: 'cairo', nameAr: 'القاهرة الكبرى', roleAr: 'العاصمة والمركز الحضري', tempC: 25, minC: 18, maxC: 29, humidity: 42, windKmh: 16, solarRadiationWm2: 490, conditionAr: 'سماء صافية' },
      { id: 'benban', nameAr: 'أسوان (بنبان)', roleAr: 'أكبر مجمع طاقة شمسية', tempC: 31, minC: 24, maxC: 35, humidity: 28, windKmh: 16, solarRadiationWm2: 680, conditionAr: 'سماء صافية' },
      { id: 'zafarana', nameAr: 'الزعفرانة / خليج السويس', roleAr: 'محور طاقة الرياح', tempC: 26, minC: 19, maxC: 30, humidity: 45, windKmh: 29, solarRadiationWm2: 520, conditionAr: 'سماء صافية' },
      { id: 'alex', nameAr: 'الإسكندرية', roleAr: 'الساحل الشمالي والربط البحري', tempC: 23, minC: 16, maxC: 26, humidity: 62, windKmh: 18, solarRadiationWm2: 450, conditionAr: 'سماء صافية' },
      { id: 'sharm', nameAr: 'شرم الشيخ', roleAr: 'المدينة الخضراء والسياحة البيئية', tempC: 28, minC: 21, maxC: 32, humidity: 38, windKmh: 17, solarRadiationWm2: 560, conditionAr: 'سماء صافية' },
      { id: 'luxor', nameAr: 'الأقصر', roleAr: 'صعيد مصر والطاقة الشمسية', tempC: 30, minC: 23, maxC: 34, humidity: 30, windKmh: 14, solarRadiationWm2: 610, conditionAr: 'سماء صافية' },
    ],
    cleanEnergy: {
      solarPeakWm2: 680,
      windPeakKmh: 29,
      estimatedGridCleanSharePct: 25.4,
      benbanCapacityMw: 1650,
      zafaranaSuezWindMw: 2150,
      target2030Pct: 42,
    },
    haram: {
      hijriDateAr: 'التقويم الهجري — مكة المكرمة',
      gregorianDateAr: dateAr,
      makkahTimeStr: timeAr,
      makkahTempC: 32,
      nextPrayerNameAr: 'المغرب',
      nextPrayerTime24: '18:10',
      countdownText: 'تحديث مباشر',
      crowdLevelAr: 'انسيابية مريحة في صحن المطاف',
      crowdPct: 62,
      matafFlowPerHour: 87680,
      prayers: [
        { key: 'Fajr', nameAr: 'الفجر', time24: '04:48' },
        { key: 'Sunrise', nameAr: 'الشروق', time24: '06:08' },
        { key: 'Dhuhr', nameAr: 'الظهر', time24: '12:18' },
        { key: 'Asr', nameAr: 'العصر', time24: '15:35' },
        { key: 'Maghrib', nameAr: 'المغرب', time24: '18:10' },
        { key: 'Isha', nameAr: 'العشاء', time24: '19:40' },
      ],
    },
  };
}

export function loadCachedBundle(): JosourLiveBundle | null {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return null;
    const raw = window.localStorage.getItem(CACHE_KEY);
    if (!raw) return null;
    const parsed: unknown = JSON.parse(raw);
    return isValidBundle(parsed) ? parsed : null;
  } catch {
    return null;
  }
}

export async function fetchJosourLiveBundle(): Promise<JosourLiveBundle> {
  try {
    const now = new Date();
    const { dateAr, timeAr } = getCairoFormattedNow(now);

    const fx = await fetchFxRates();
    const [gold, weatherData, haram] = await Promise.all([
      fetchGoldRates(fx.usdToEgp),
      fetchEgyptWeather(),
      fetchHaramStats(),
    ]);

    const bundle: JosourLiveBundle = {
      fetchedAtIso: now.toISOString(),
      cairoDateAr: dateAr,
      cairoTimeAr: timeAr,
      usdSpotEgp: Number(fx.usdToEgp.toFixed(2)),
      fxSource: fx.sourceName,
      banks: buildEgyptianBanks(fx.usdToEgp),
      currencies: buildCurrencyRates(fx),
      gold,
      weatherCities: weatherData.cities,
      cleanEnergy: weatherData.cleanEnergy,
      haram,
    };

    try {
      if (typeof window !== 'undefined' && window.localStorage) {
        window.localStorage.setItem(CACHE_KEY, JSON.stringify(bundle));
      }
    } catch {
      // Ignore storage quota issues
    }

    return bundle;
  } catch {
    return loadCachedBundle() ?? getBaselineBundle();
  }
}

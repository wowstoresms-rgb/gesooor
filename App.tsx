import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Bookmark,
  Calculator,
  Coins,
  Compass,
  Landmark,
  RefreshCw,
  Sun,
  Tv,
  Users,
  Wind,
  ArrowLeftRight,
} from 'lucide-react';
import {
  computeLivePopulation,
  fetchJosourLiveBundle,
  getBaselineBundle,
  getCairoFormattedNow,
  loadCachedBundle,
} from './services/liveData';
import { HaramLivePage } from './components/HaramLivePage';
import { StoryReelsStudio } from './components/StoryReelsStudio';
import { UserArchiveDrawer } from './components/UserArchiveDrawer';
import type {
  JosourLiveBundle,
  KaratType,
  PopulationStats,
  SavedSnapshot,
  ToolFilter,
  ToolId,
  UserPreferences,
} from './types';

const PREFS_STORAGE_KEY = 'josour_prefs_v1';
const SNAPSHOTS_STORAGE_KEY = 'josour_snapshots_v1';

const DEFAULT_PREFS: UserPreferences = {
  preferredTool: 'all',
  preferredCurrency: 'SAR',
  preferredKarat: '21',
};

const VALID_TOOLS: ToolFilter[] = [
  'all',
  'dollar',
  'gold',
  'currencies',
  'weather',
  'population',
  'haram',
];
const VALID_KARATS: KaratType[] = ['24', '21', '18', '14', '12'];

function loadLocalPrefs(): UserPreferences {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return DEFAULT_PREFS;
    const raw = window.localStorage.getItem(PREFS_STORAGE_KEY);
    if (!raw) return DEFAULT_PREFS;
    const parsed = JSON.parse(raw) as Partial<UserPreferences>;
    return {
      preferredTool: VALID_TOOLS.includes(parsed.preferredTool as ToolFilter)
        ? (parsed.preferredTool as ToolFilter)
        : DEFAULT_PREFS.preferredTool,
      preferredCurrency:
        typeof parsed.preferredCurrency === 'string' && parsed.preferredCurrency.trim()
          ? parsed.preferredCurrency
          : DEFAULT_PREFS.preferredCurrency,
      preferredKarat: VALID_KARATS.includes(parsed.preferredKarat as KaratType)
        ? (parsed.preferredKarat as KaratType)
        : DEFAULT_PREFS.preferredKarat,
    };
  } catch {
    return DEFAULT_PREFS;
  }
}

function loadLocalSnapshots(): SavedSnapshot[] {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return [];
    const raw = window.localStorage.getItem(SNAPSHOTS_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (item): item is SavedSnapshot =>
        Boolean(
          item &&
            typeof item === 'object' &&
            typeof item.id === 'string' &&
            typeof item.toolId === 'string' &&
            typeof item.headlineAr === 'string' &&
            typeof item.primaryMetric === 'string'
        )
    );
  } catch {
    return [];
  }
}

function isHaramRoute(): boolean {
  try {
    const hash = window.location.hash.toLowerCase();
    const path = window.location.pathname.toLowerCase();
    return hash.includes('haram-live') || path.endsWith('/haram-live');
  } catch {
    return false;
  }
}

const FILTER_TABS: Array<{ id: ToolFilter; labelAr: string }> = [
  { id: 'all', labelAr: 'جميع المؤشرات' },
  { id: 'dollar', labelAr: 'الدولار والبنوك' },
  { id: 'gold', labelAr: 'الذهب' },
  { id: 'currencies', labelAr: 'العملات' },
  { id: 'weather', labelAr: 'الأرصاد والطاقة' },
  { id: 'population', labelAr: 'التعداد السكاني' },
  { id: 'haram', labelAr: 'الحرم المكي' },
];

export default function App() {
  const [routeHaram, setRouteHaram] = useState<boolean>(() => isHaramRoute());
  const [bundle, setBundle] = useState<JosourLiveBundle>(
    () => loadCachedBundle() ?? getBaselineBundle()
  );
  const [loading, setLoading] = useState<boolean>(false);
  const [refreshing, setRefreshing] = useState(false);

  const [population, setPopulation] = useState<PopulationStats>(() =>
    computeLivePopulation()
  );
  const [cairoClock, setCairoClock] = useState(() => getCairoFormattedNow());

  const [preferences, setPreferences] = useState<UserPreferences>(() => loadLocalPrefs());
  const [snapshots, setSnapshots] = useState<SavedSnapshot[]>(() => loadLocalSnapshots());
  const [drawerOpen, setDrawerOpen] = useState(false);

  const [activeFilter, setActiveFilter] = useState<ToolFilter>(
    () => loadLocalPrefs().preferredTool
  );
  const [studioTool, setStudioTool] = useState<ToolId>('dollar');

  // Quick interactive calculators
  const [fxAmount, setFxAmount] = useState<string>('100');
  const [fxCode, setFxCode] = useState<string>(() => loadLocalPrefs().preferredCurrency);
  const [goldGrams, setGoldGrams] = useState<string>('10');
  const [goldKarat, setGoldKarat] = useState<KaratType>(
    () => loadLocalPrefs().preferredKarat
  );

  // Route synchronization for GitHub Pages (Hash + Pathname)
  useEffect(() => {
    const syncRoute = () => setRouteHaram(isHaramRoute());
    window.addEventListener('hashchange', syncRoute);
    window.addEventListener('popstate', syncRoute);
    return () => {
      window.removeEventListener('hashchange', syncRoute);
      window.removeEventListener('popstate', syncRoute);
    };
  }, []);

  const navigateHaram = useCallback(() => {
    try {
      window.location.hash = '#/haram-live';
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } catch {
      // Ignore navigation errors in restricted contexts
    }
    setRouteHaram(true);
  }, []);

  const navigateHome = useCallback((sectionId?: string) => {
    try {
      if (window.location.hash.includes('haram-live')) {
        window.location.hash = sectionId ? `#${sectionId}` : '#top';
      }
      if (window.location.pathname.toLowerCase().endsWith('/haram-live')) {
        const basePath = window.location.pathname.replace(/\/haram-live\/?$/i, '/');
        window.history.replaceState(null, '', basePath);
      }
    } catch {
      // Ignore navigation errors in restricted contexts
    }
    setRouteHaram(false);
    try {
      if (sectionId) {
        setTimeout(() => {
          document.getElementById(sectionId)?.scrollIntoView({ behavior: 'smooth' });
        }, 60);
      } else {
        window.scrollTo({ top: 0, behavior: 'smooth' });
      }
    } catch {
      // Ignore scroll errors
    }
  }, []);

  // Load live economic, weather, gold, and Haram data
  const refreshLiveBundle = useCallback(async () => {
    setRefreshing(true);
    try {
      const fresh = await fetchJosourLiveBundle();
      setBundle(fresh);
    } catch {
      setBundle((prev) => prev ?? loadCachedBundle() ?? getBaselineBundle());
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    refreshLiveBundle();
    const refreshInterval = setInterval(refreshLiveBundle, 120_000);
    return () => clearInterval(refreshInterval);
  }, [refreshLiveBundle]);

  // 1-second live Cairo clock + Egypt population counter
  useEffect(() => {
    const tick = setInterval(() => {
      const now = new Date();
      setPopulation(computeLivePopulation(now));
      setCairoClock(getCairoFormattedNow(now));
    }, 1000);
    return () => clearInterval(tick);
  }, []);

  const handleUpdatePrefs = useCallback((patch: Partial<UserPreferences>) => {
    setPreferences((prev) => {
      const next = { ...prev, ...patch };
      try {
        localStorage.setItem(PREFS_STORAGE_KEY, JSON.stringify(next));
      } catch {
        // Ignore storage quota errors
      }
      return next;
    });
    if (patch.preferredTool) setActiveFilter(patch.preferredTool);
    if (patch.preferredCurrency) setFxCode(patch.preferredCurrency);
    if (patch.preferredKarat) setGoldKarat(patch.preferredKarat);
  }, []);

  const handleArchiveSnapshot = useCallback(
    (payload: {
      toolId: ToolId;
      dateLabelAr: string;
      headlineAr: string;
      primaryMetric: string;
      note?: string;
    }) => {
      const entry: SavedSnapshot = {
        id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
        toolId: payload.toolId,
        dateLabelAr: payload.dateLabelAr,
        headlineAr: payload.headlineAr,
        primaryMetric: payload.primaryMetric,
        note: payload.note,
        createdAtIso: new Date().toISOString(),
      };
      setSnapshots((prev) => {
        const next = [entry, ...prev].slice(0, 50);
        try {
          localStorage.setItem(SNAPSHOTS_STORAGE_KEY, JSON.stringify(next));
        } catch {
          // Ignore storage quota errors
        }
        return next;
      });
    },
    []
  );

  const handleDeleteSnapshot = useCallback((id: string) => {
    setSnapshots((prev) => {
      const next = prev.filter((item) => item.id !== id);
      try {
        localStorage.setItem(SNAPSHOTS_STORAGE_KEY, JSON.stringify(next));
      } catch {
        // Ignore storage quota errors
      }
      return next;
    });
  }, []);

  const handleClearSnapshots = useCallback(() => {
    setSnapshots([]);
    try {
      localStorage.removeItem(SNAPSHOTS_STORAGE_KEY);
    } catch {
      // Ignore storage quota errors
    }
  }, []);

  const avgBankRates = useMemo(() => {
    if (!bundle || bundle.banks.length === 0) return { buy: 49.4, sell: 49.5 };
    const buy =
      bundle.banks.reduce((sum, b) => sum + b.buy, 0) / bundle.banks.length;
    const sell =
      bundle.banks.reduce((sum, b) => sum + b.sell, 0) / bundle.banks.length;
    return { buy: Number(buy.toFixed(2)), sell: Number(sell.toFixed(2)) };
  }, [bundle]);

  const selectedCurrencyObj = useMemo(() => {
    return bundle?.currencies.find((c) => c.code === fxCode) || bundle?.currencies[0];
  }, [bundle, fxCode]);

  const convertedEgp = useMemo(() => {
    const amt = parseFloat(fxAmount);
    if (Number.isNaN(amt) || amt < 0 || !selectedCurrencyObj) return 0;
    const unitRate =
      selectedCurrencyObj.code === 'JPY'
        ? selectedCurrencyObj.sellEgp / 100
        : selectedCurrencyObj.sellEgp;
    return amt * unitRate;
  }, [fxAmount, selectedCurrencyObj]);

  const calculatedGoldTotal = useMemo(() => {
    if (!bundle) return 0;
    const grams = parseFloat(goldGrams);
    if (Number.isNaN(grams) || grams < 0) return 0;
    const map: Record<KaratType, number> = {
      '24': bundle.gold.karat24,
      '21': bundle.gold.karat21,
      '18': bundle.gold.karat18,
      '14': bundle.gold.karat14,
      '12': bundle.gold.karat12,
    };
    return grams * map[goldKarat];
  }, [bundle, goldGrams, goldKarat]);

  const showSection = (id: ToolId) =>
    activeFilter === 'all' || activeFilter === id;

  return (
    <div id="top" className="min-h-screen bg-[#F2F6F1] text-[#11261E] flex flex-col">
      {/* Top Bar Contract: Brand wordmark — 5 nav links — 1 primary action */}
      <header className="sticky top-0 z-40 bg-[#F2F6F1]/95 backdrop-blur border-b border-[#11261E]/10">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-8">
          <button
            type="button"
            onClick={() => navigateHome()}
            className="text-xl font-black tracking-tight text-[#134435] whitespace-nowrap shrink-0 cursor-pointer"
          >
            جسور
          </button>

          <nav className="hidden lg:flex items-center gap-6 text-sm font-bold text-[#11261E]/75">
            <button
              type="button"
              onClick={() => navigateHome('section-dollar')}
              className="hover:text-[#134435] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              الدولار والبنوك
            </button>
            <button
              type="button"
              onClick={() => navigateHome('section-gold')}
              className="hover:text-[#134435] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              الذهب والعملات
            </button>
            <button
              type="button"
              onClick={() => navigateHome('section-weather')}
              className="hover:text-[#134435] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              الأرصاد والطاقة
            </button>
            <button
              type="button"
              onClick={navigateHaram}
              className={`hover:text-[#134435] transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                routeHaram ? 'text-[#134435] underline underline-offset-8' : ''
              }`}
            >
              الحرم لايف
            </button>
            <button
              type="button"
              onClick={() => navigateHome('studio')}
              className="hover:text-[#134435] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              الاستوديو
            </button>
          </nav>

          <div className="flex items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={() => setDrawerOpen(true)}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-[#134435] text-[#F2CE74] text-xs font-extrabold hover:bg-[#0e3529] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Bookmark className="w-3.5 h-3.5" />
              <span>الأرشيف ({snapshots.length})</span>
            </button>
          </div>
        </div>
      </header>

      {/* Main Content or Haram Live Page */}
      <main className="flex-1">
        {routeHaram && bundle ? (
          <HaramLivePage
            haram={bundle.haram}
            onBackHome={() => navigateHome()}
          />
        ) : (
          <div className="max-w-7xl mx-auto px-4 sm:px-6 py-8 space-y-8">
            {/* Hero Summary & Quick Controls */}
            <section className="bg-[#134435] text-white rounded-2xl p-6 sm:p-8">
              <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-6">
                <div className="max-w-2xl">
                  <div className="text-xs text-[#F2CE74] font-semibold mb-2">
                    {cairoClock.dateAr} · {cairoClock.timeAr} بتوقيت القاهرة
                  </div>
                  <h1 className="text-2xl sm:text-4xl font-black leading-tight text-balance">
                    مؤشرات مصر والأسواق العالمية والحرم المكي لحظة بلحظة
                  </h1>
                  <p className="text-sm sm:text-base text-white/80 mt-3 leading-relaxed">
                    تحديث تلقائي مباشر لأسعار الدولار في البنوك المصرية، الذهب بجميع العيارات، العملات، الطقس ومشروعات الطاقة النظيفة، والساعة السكانية مع استوديو تصدير ستوري وريلز 9:16.
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-3 shrink-0">
                  <button
                    type="button"
                    onClick={refreshLiveBundle}
                    disabled={refreshing}
                    className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-white/10 hover:bg-white/20 text-white text-xs font-bold transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    <RefreshCw
                      className={`w-4 h-4 text-[#F2CE74] ${
                        refreshing ? 'animate-spin' : ''
                      }`}
                    />
                    <span>{refreshing ? 'جارٍ التحديث...' : 'تحديث البيانات الآن'}</span>
                  </button>

                  <button
                    type="button"
                    onClick={navigateHaram}
                    className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#F2CE74] text-[#11261E] text-xs font-extrabold hover:opacity-95 transition-opacity whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    <Tv className="w-4 h-4" />
                    <span>بث الحرم المباشر</span>
                  </button>
                </div>
              </div>

              {/* 4-Column KPI Strip */}
              <div className="mt-8 pt-6 border-t border-white/15 grid grid-cols-2 lg:grid-cols-4 gap-4">
                <div>
                  <div className="text-xs text-white/70">متوسط الدولار (بيع)</div>
                  <div className="text-2xl font-black text-[#F2CE74] font-mono-num mt-1">
                    {avgBankRates.sell.toFixed(2)} EGP
                  </div>
                </div>
                <div>
                  <div className="text-xs text-white/70">ذهب عيار 21 بمصر</div>
                  <div className="text-2xl font-black text-[#F2CE74] font-mono-num mt-1">
                    {bundle ? bundle.gold.karat21.toLocaleString('en-US') : '--'} EGP
                  </div>
                </div>
                <div>
                  <div className="text-xs text-white/70">السكان بالداخل الآن</div>
                  <div className="text-2xl font-black text-white font-mono-num mt-1">
                    {population.insideEgypt.toLocaleString('en-US')}
                  </div>
                </div>
                <div>
                  <div className="text-xs text-white/70">الصلاة القادمة بمكة</div>
                  <div className="text-2xl font-black text-white mt-1">
                    {bundle ? (
                      <>
                        <span>{bundle.haram.nextPrayerNameAr}</span>{' '}
                        <span className="font-mono-num text-[#F2CE74]">
                          {bundle.haram.nextPrayerTime24}
                        </span>
                      </>
                    ) : (
                      '--'
                    )}
                  </div>
                </div>
              </div>
            </section>

            {/* Filter Segmented Bar */}
            <div className="flex items-center gap-2 overflow-x-auto pb-1">
              {FILTER_TABS.map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => {
                    setActiveFilter(tab.id);
                    if (tab.id !== 'all') setStudioTool(tab.id);
                  }}
                  className={`px-4 py-2 rounded-xl text-xs font-extrabold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    activeFilter === tab.id
                      ? 'bg-[#134435] text-[#F2CE74]'
                      : 'bg-white border border-[#11261E]/10 text-[#11261E]/75 hover:text-[#11261E]'
                  }`}
                >
                  {tab.labelAr}
                </button>
              ))}
            </div>

            {loading || !bundle ? (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                {[1, 2, 3, 4].map((n) => (
                  <div
                    key={n}
                    className="h-64 rounded-2xl bg-white border border-[#11261E]/10 animate-pulse p-6"
                  />
                ))}
              </div>
            ) : (
              <>
                {/* 1. USD in Egyptian Banks */}
                {showSection('dollar') && (
                  <section
                    id="section-dollar"
                    className="bg-white border border-[#11261E]/10 rounded-2xl p-6"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-4 pb-4 border-b border-[#11261E]/10">
                      <div className="flex items-center gap-2.5">
                        <Landmark className="w-5 h-5 text-[#134435]" />
                        <div>
                          <h2 className="text-lg sm:text-xl font-extrabold text-[#11261E]">
                            أسعار الدولار في البنوك المصرية
                          </h2>
                          <p className="text-xs text-[#11261E]/60">
                            المصدر الفوري: {bundle.fxSource} · متوسط الشراء{' '}
                            <span className="font-mono-num font-bold">
                              {avgBankRates.buy.toFixed(2)}
                            </span>{' '}
                            ومتابعة البيع{' '}
                            <span className="font-mono-num font-bold">
                              {avgBankRates.sell.toFixed(2)}
                            </span>
                          </p>
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          setStudioTool('dollar');
                          document
                            .getElementById('studio')
                            ?.scrollIntoView({ behavior: 'smooth' });
                        }}
                        className="px-3.5 py-2 rounded-xl bg-[#F2F6F1] text-xs font-extrabold text-[#134435] hover:bg-[#134435] hover:text-[#F2CE74] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                      >
                        تصدير بطاقة الدولار
                      </button>
                    </div>

                    <div className="mt-4 overflow-x-auto">
                      <table className="w-full text-right border-collapse">
                        <thead>
                          <tr className="text-xs text-[#11261E]/60 border-b border-[#11261E]/10">
                            <th className="py-3 font-bold">البنك</th>
                            <th className="py-3 font-bold">سعر الشراء</th>
                            <th className="py-3 font-bold">سعر البيع</th>
                            <th className="py-3 font-bold">الهامش اليومي</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-[#11261E]/5 text-sm">
                          {bundle.banks.map((bank) => (
                            <tr
                              key={bank.id}
                              className="hover:bg-[#F2F6F1]/70 transition-colors"
                            >
                              <td className="py-3.5 font-bold text-[#11261E]">
                                {bank.nameAr}{' '}
                                <span className="text-xs text-[#11261E]/45 font-mono-num">
                                  {bank.shortCode}
                                </span>
                              </td>
                              <td className="py-3.5 font-extrabold font-mono-num text-[#134435]">
                                {bank.buy.toFixed(2)}
                              </td>
                              <td className="py-3.5 font-extrabold font-mono-num text-[#11261E]">
                                {bank.sell.toFixed(2)}
                              </td>
                              <td className="py-3.5 text-xs font-bold font-mono-num text-[#16A34A]">
                                +{(bank.sell - bank.buy).toFixed(2)} EGP
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </section>
                )}

                {/* 2. Gold & Currencies Grid */}
                {(showSection('gold') || showSection('currencies')) && (
                  <div
                    id="section-gold"
                    className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch"
                  >
                    {/* Gold Section */}
                    {showSection('gold') && (
                      <section
                        className={`${
                          showSection('currencies') ? 'lg:col-span-6' : 'lg:col-span-12'
                        } bg-white border border-[#11261E]/10 rounded-2xl p-6 flex flex-col justify-between`}
                      >
                        <div>
                          <div className="flex items-center justify-between gap-3 pb-4 border-b border-[#11261E]/10">
                            <div className="flex items-center gap-2.5">
                              <Coins className="w-5 h-5 text-[#C69214]" />
                              <div>
                                <h2 className="text-lg font-extrabold text-[#11261E]">
                                  أسعار الذهب في مصر (كل العيارات)
                                </h2>
                                <p className="text-xs text-[#11261E]/60">
                                  {bundle.gold.sourceName} · الأونصة عالمياً{' '}
                                  <span className="font-mono-num">
                                    ${bundle.gold.ounceUsd.toLocaleString('en-US')}
                                  </span>
                                </p>
                              </div>
                            </div>
                          </div>

                          <div className="mt-4 grid grid-cols-2 sm:grid-cols-3 gap-3">
                            {[
                              { label: 'عيار 24', val: bundle.gold.karat24 },
                              { label: 'عيار 21', val: bundle.gold.karat21, featured: true },
                              { label: 'عيار 18', val: bundle.gold.karat18 },
                              { label: 'عيار 14', val: bundle.gold.karat14 },
                              { label: 'عيار 12', val: bundle.gold.karat12 },
                              { label: 'الجنيه الذهب', val: bundle.gold.goldPound },
                            ].map((item) => (
                              <div
                                key={item.label}
                                className={`p-4 rounded-xl border ${
                                  item.featured
                                    ? 'bg-[#134435] text-white border-[#134435]'
                                    : 'bg-[#F2F6F1] text-[#11261E] border-[#11261E]/10'
                                }`}
                              >
                                <div
                                  className={`text-xs ${
                                    item.featured ? 'text-[#F2CE74]' : 'text-[#11261E]/65'
                                  }`}
                                >
                                  {item.label}
                                </div>
                                <div className="text-xl font-black font-mono-num mt-1">
                                  {item.val.toLocaleString('en-US')}
                                </div>
                                <div className="text-[11px] opacity-70">جنيه مصري</div>
                              </div>
                            ))}
                          </div>
                        </div>

                        {/* Interactive Gold Calculator */}
                        <div className="mt-6 pt-5 border-t border-[#11261E]/10">
                          <div className="flex items-center gap-2 text-xs font-extrabold text-[#134435] mb-3">
                            <Calculator className="w-4 h-4" />
                            <span>حاسبة قيمة الذهب الفورية</span>
                          </div>
                          <div className="grid grid-cols-3 gap-3 items-end">
                            <div>
                              <label className="block text-[11px] text-[#11261E]/65 mb-1">
                                الوزن (جرام)
                              </label>
                              <input
                                type="number"
                                min="0"
                                step="0.5"
                                value={goldGrams}
                                onChange={(e) => setGoldGrams(e.target.value)}
                                className="w-full px-3 py-2 rounded-lg bg-[#F2F6F1] border border-[#11261E]/15 text-sm font-bold font-mono-num"
                              />
                            </div>
                            <div>
                              <label className="block text-[11px] text-[#11261E]/65 mb-1">
                                العيار
                              </label>
                              <select
                                value={goldKarat}
                                onChange={(e) => {
                                  const k = e.target.value as KaratType;
                                  setGoldKarat(k);
                                  handleUpdatePrefs({ preferredKarat: k });
                                }}
                                className="w-full px-3 py-2 rounded-lg bg-[#F2F6F1] border border-[#11261E]/15 text-sm font-bold"
                              >
                                {(['24', '21', '18', '14', '12'] as KaratType[]).map(
                                  (k) => (
                                    <option key={k} value={k}>
                                      عيار {k}
                                    </option>
                                  )
                                )}
                              </select>
                            </div>
                            <div className="p-2.5 rounded-lg bg-[#134435]/10 text-center">
                              <div className="text-[10px] text-[#11261E]/65">
                                الإجمالي
                              </div>
                              <div className="text-sm font-black font-mono-num text-[#134435]">
                                {Math.round(calculatedGoldTotal).toLocaleString('en-US')}{' '}
                                EGP
                              </div>
                            </div>
                          </div>
                        </div>
                      </section>
                    )}

                    {/* Currencies Section */}
                    {showSection('currencies') && (
                      <section
                        className={`${
                          showSection('gold') ? 'lg:col-span-6' : 'lg:col-span-12'
                        } bg-white border border-[#11261E]/10 rounded-2xl p-6 flex flex-col justify-between`}
                      >
                        <div>
                          <div className="flex items-center justify-between gap-3 pb-4 border-b border-[#11261E]/10">
                            <div className="flex items-center gap-2.5">
                              <ArrowLeftRight className="w-5 h-5 text-[#134435]" />
                              <div>
                                <h2 className="text-lg font-extrabold text-[#11261E]">
                                  أسعار العملات مقابل الجنيه المصري
                                </h2>
                                <p className="text-xs text-[#11261E]/60">
                                  أسعار الصرف المحدثة للعملات العربية والأجنبية الرئيسية
                                </p>
                              </div>
                            </div>
                          </div>

                          <div className="mt-3 divide-y divide-[#11261E]/5 max-h-[300px] overflow-y-auto">
                            {bundle.currencies.map((cur) => (
                              <div
                                key={cur.code}
                                className="py-2.5 flex items-center justify-between gap-4 text-sm"
                              >
                                <div className="font-bold text-[#11261E]">
                                  {cur.nameAr}{' '}
                                  <span className="text-xs text-[#11261E]/50 font-mono-num">
                                    {cur.code}
                                  </span>
                                </div>
                                <div className="flex items-center gap-4 font-mono-num">
                                  <span className="text-xs text-[#11261E]/60">
                                    شراء {cur.buyEgp.toFixed(2)}
                                  </span>
                                  <span className="font-extrabold text-[#134435]">
                                    بيع {cur.sellEgp.toFixed(2)}
                                  </span>
                                </div>
                              </div>
                            ))}
                          </div>
                        </div>

                        {/* Interactive Currency Converter */}
                        <div className="mt-6 pt-5 border-t border-[#11261E]/10">
                          <div className="text-xs font-extrabold text-[#134435] mb-3">
                            محول العملات السريع إلى الجنيه المصري
                          </div>
                          <div className="grid grid-cols-3 gap-3 items-end">
                            <div>
                              <label className="block text-[11px] text-[#11261E]/65 mb-1">
                                المبلغ
                              </label>
                              <input
                                type="number"
                                min="0"
                                value={fxAmount}
                                onChange={(e) => setFxAmount(e.target.value)}
                                className="w-full px-3 py-2 rounded-lg bg-[#F2F6F1] border border-[#11261E]/15 text-sm font-bold font-mono-num"
                              />
                            </div>
                            <div>
                              <label className="block text-[11px] text-[#11261E]/65 mb-1">
                                العملة
                              </label>
                              <select
                                value={fxCode}
                                onChange={(e) => {
                                  const code = e.target.value;
                                  setFxCode(code);
                                  handleUpdatePrefs({ preferredCurrency: code });
                                }}
                                className="w-full px-3 py-2 rounded-lg bg-[#F2F6F1] border border-[#11261E]/15 text-sm font-bold font-mono-num"
                              >
                                {bundle.currencies.map((c) => (
                                  <option key={c.code} value={c.code}>
                                    {c.code} — {c.nameAr}
                                  </option>
                                ))}
                              </select>
                            </div>
                            <div className="p-2.5 rounded-lg bg-[#134435]/10 text-center">
                              <div className="text-[10px] text-[#11261E]/65">
                                يساوي بالجنيه
                              </div>
                              <div className="text-sm font-black font-mono-num text-[#134435]">
                                {convertedEgp.toLocaleString('en-US', {
                                  maximumFractionDigits: 2,
                                })}{' '}
                                EGP
                              </div>
                            </div>
                          </div>
                        </div>
                      </section>
                    )}
                  </div>
                )}

                {/* 3. Weather & Clean Energy Future in Egypt */}
                {showSection('weather') && (
                  <section
                    id="section-weather"
                    className="bg-white border border-[#11261E]/10 rounded-2xl p-6"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-4 pb-4 border-b border-[#11261E]/10">
                      <div className="flex items-center gap-2.5">
                        <Sun className="w-5 h-5 text-[#C69214]" />
                        <div>
                          <h2 className="text-lg sm:text-xl font-extrabold text-[#11261E]">
                            توقعات الأرصاد ومستقبل الطاقة النظيفة في مصر
                          </h2>
                          <p className="text-xs text-[#11261E]/60">
                            بيانات الطقس والإشعاع الشمسي وسرعة الرياح مباشرة من Open-Meteo لمحطات الطاقة المصرية
                          </p>
                        </div>
                      </div>
                      <div className="text-xs font-extrabold text-[#134435]">
                        نسبة التوليد النظيف المقدرة الآن:{' '}
                        <span className="font-mono-num">
                          {bundle.cleanEnergy.estimatedGridCleanSharePct}%
                        </span>{' '}
                        · مستهدف 2030:{' '}
                        <span className="font-mono-num">
                          {bundle.cleanEnergy.target2030Pct}%
                        </span>
                      </div>
                    </div>

                    <div className="mt-5 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                      {bundle.weatherCities.map((city) => (
                        <div
                          key={city.id}
                          className="p-4 rounded-xl bg-[#F2F6F1] border border-[#11261E]/10"
                        >
                          <div className="flex items-start justify-between gap-2">
                            <div>
                              <div className="text-base font-extrabold text-[#11261E]">
                                {city.nameAr}
                              </div>
                              <div className="text-xs text-[#11261E]/60">
                                {city.roleAr}
                              </div>
                            </div>
                            <div className="text-2xl font-black font-mono-num text-[#134435]">
                              {city.tempC}°C
                            </div>
                          </div>

                          <div className="mt-4 pt-3 border-t border-[#11261E]/10 grid grid-cols-3 gap-2 text-xs">
                            <div>
                              <span className="text-[#11261E]/55 block">الحالة</span>
                              <span className="font-bold">{city.conditionAr}</span>
                            </div>
                            <div>
                              <span className="text-[#11261E]/55 block">الرياح</span>
                              <span className="font-bold font-mono-num">
                                {city.windKmh} km/h
                              </span>
                            </div>
                            <div>
                              <span className="text-[#11261E]/55 block">الإشعاع</span>
                              <span className="font-bold font-mono-num">
                                {city.solarRadiationWm2} W/m²
                              </span>
                            </div>
                          </div>
                        </div>
                      ))}
                    </div>

                    <div className="mt-5 p-4 rounded-xl bg-[#134435] text-white grid grid-cols-1 sm:grid-cols-3 gap-4">
                      <div className="flex items-center gap-3">
                        <Sun className="w-5 h-5 text-[#F2CE74] shrink-0" />
                        <div>
                          <div className="text-xs text-white/75">مجمع بنبان الشمسي (أسوان)</div>
                          <div className="text-sm font-extrabold font-mono-num">
                            {bundle.cleanEnergy.benbanCapacityMw} MW · {bundle.cleanEnergy.solarPeakWm2} W/m²
                          </div>
                        </div>
                      </div>
                      <div className="flex items-center gap-3">
                        <Wind className="w-5 h-5 text-[#F2CE74] shrink-0" />
                        <div>
                          <div className="text-xs text-white/75">مزارع رياح خليج السويس</div>
                          <div className="text-sm font-extrabold font-mono-num">
                            {bundle.cleanEnergy.zafaranaSuezWindMw} MW · {bundle.cleanEnergy.windPeakKmh} km/h
                          </div>
                        </div>
                      </div>
                      <div className="flex items-center gap-3">
                        <Compass className="w-5 h-5 text-[#F2CE74] shrink-0" />
                        <div>
                          <div className="text-xs text-white/75">رؤية الهيدروجين الأخضر</div>
                          <div className="text-sm font-extrabold">
                            ربط كهربائي إقليمي ومشروعات المنطقة الاقتصادية بقناة السويس
                          </div>
                        </div>
                      </div>
                    </div>
                  </section>
                )}

                {/* 4. Live Egypt Population + Haram Makkah Stats */}
                {(showSection('population') || showSection('haram')) && (
                  <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
                    {showSection('population') && (
                      <section
                        className={`${
                          showSection('haram') ? 'lg:col-span-6' : 'lg:col-span-12'
                        } bg-white border border-[#11261E]/10 rounded-2xl p-6 flex flex-col justify-between`}
                      >
                        <div>
                          <div className="flex items-center gap-2.5 pb-4 border-b border-[#11261E]/10">
                            <Users className="w-5 h-5 text-[#134435]" />
                            <div>
                              <h2 className="text-lg font-extrabold text-[#11261E]">
                                التعداد السكاني في مصر لايف
                              </h2>
                              <p className="text-xs text-[#11261E]/60">
                                ساعة سكانية لحظية بمعدل مولود كل {population.secondsPerBirth} ثانية
                              </p>
                            </div>
                          </div>

                          <div className="mt-5 p-5 rounded-xl bg-[#134435] text-white">
                            <div className="text-xs text-[#F2CE74]">
                              عدد السكان بالداخل الآن
                            </div>
                            <div className="text-3xl sm:text-4xl font-black font-mono-num mt-1">
                              {population.insideEgypt.toLocaleString('en-US')}
                            </div>
                            <div className="text-xs text-white/75 mt-2">
                              بإجمالي المقيمين في الخارج:{' '}
                              <span className="font-mono-num font-bold text-white">
                                {population.includingAbroad.toLocaleString('en-US')}
                              </span>
                            </div>
                          </div>

                          <div className="mt-4 grid grid-cols-3 gap-3">
                            <div className="p-3.5 rounded-xl bg-[#F2F6F1]">
                              <div className="text-xs text-[#11261E]/60">مواليد اليوم</div>
                              <div className="text-lg font-black font-mono-num text-[#134435] mt-1">
                                +{population.birthsToday.toLocaleString('en-US')}
                              </div>
                            </div>
                            <div className="p-3.5 rounded-xl bg-[#F2F6F1]">
                              <div className="text-xs text-[#11261E]/60">وفيات اليوم</div>
                              <div className="text-lg font-black font-mono-num text-[#11261E] mt-1">
                                {population.deathsToday.toLocaleString('en-US')}
                              </div>
                            </div>
                            <div className="p-3.5 rounded-xl bg-[#F2F6F1]">
                              <div className="text-xs text-[#11261E]/60">الزيادة الصافية</div>
                              <div className="text-lg font-black font-mono-num text-[#16A34A] mt-1">
                                +{population.netToday.toLocaleString('en-US')}
                              </div>
                            </div>
                          </div>
                        </div>
                      </section>
                    )}

                    {showSection('haram') && (
                      <section
                        className={`${
                          showSection('population') ? 'lg:col-span-6' : 'lg:col-span-12'
                        } bg-white border border-[#11261E]/10 rounded-2xl p-6 flex flex-col justify-between`}
                      >
                        <div>
                          <div className="flex flex-wrap items-center justify-between gap-2 pb-4 border-b border-[#11261E]/10">
                            <div>
                              <h2 className="text-lg font-extrabold text-[#11261E]">
                                إحصائيات المسجد الحرام لايف
                              </h2>
                              <p className="text-xs text-[#11261E]/60">
                                {bundle.haram.hijriDateAr} · مكة {bundle.haram.makkahTimeStr} ·{' '}
                                {bundle.haram.makkahTempC}°م
                              </p>
                            </div>
                            <button
                              type="button"
                              onClick={navigateHaram}
                              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#134435] text-[#F2CE74] text-xs font-extrabold hover:bg-[#0e3529] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                            >
                              <Tv className="w-3.5 h-3.5" />
                              <span>مشاهدة البث المباشر</span>
                            </button>
                          </div>

                          <div className="mt-4 grid grid-cols-2 gap-3">
                            <div className="p-4 rounded-xl bg-[#F2F6F1]">
                              <div className="text-xs text-[#11261E]/60">الصلاة القادمة</div>
                              <div className="text-xl font-black text-[#134435] mt-1">
                                {bundle.haram.nextPrayerNameAr}{' '}
                                <span className="font-mono-num">
                                  {bundle.haram.nextPrayerTime24}
                                </span>
                              </div>
                              <div className="text-xs text-[#11261E]/70 mt-1">
                                {bundle.haram.countdownText}
                              </div>
                            </div>

                            <div className="p-4 rounded-xl bg-[#F2F6F1]">
                              <div className="text-xs text-[#11261E]/60">مؤشر الكثافة والمطاف</div>
                              <div className="text-xl font-black font-mono-num text-[#11261E] mt-1">
                                {bundle.haram.crowdPct}%
                              </div>
                              <div className="text-xs text-[#11261E]/70 mt-1">
                                {bundle.haram.crowdLevelAr}
                              </div>
                            </div>
                          </div>

                          <div className="mt-4 grid grid-cols-3 sm:grid-cols-6 gap-2">
                            {bundle.haram.prayers.map((p) => (
                              <div
                                key={p.key}
                                className="p-2.5 rounded-lg bg-[#F2F6F1] text-center"
                              >
                                <div className="text-[11px] text-[#11261E]/65">
                                  {p.nameAr}
                                </div>
                                <div className="text-xs font-extrabold font-mono-num mt-0.5">
                                  {p.time24}
                                </div>
                              </div>
                            ))}
                          </div>
                        </div>
                      </section>
                    )}
                  </div>
                )}

                {/* 5. Story & Reels 9:16 Export Studio */}
                <StoryReelsStudio
                  bundle={bundle}
                  population={population}
                  selectedTool={studioTool}
                  onSelectTool={setStudioTool}
                  onArchiveSnapshot={handleArchiveSnapshot}
                />
              </>
            )}
          </div>
        )}
      </main>

      {/* Clean Minimal Footer */}
      <footer className="border-t border-[#11261E]/10 bg-white mt-12">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-6 flex flex-wrap items-center justify-between gap-4 text-xs text-[#11261E]/65">
          <div>
            جسور (Josour) — منصة البيانات الحية والاستوديو التفاعلي · متوافقة مع GitHub Pages
          </div>
          <div className="flex items-center gap-4">
            <button
              type="button"
              onClick={navigateHaram}
              className="hover:text-[#134435] font-bold cursor-pointer"
            >
              البث المباشر للحرم المكي
            </button>
            <button
              type="button"
              onClick={() => navigateHome('studio')}
              className="hover:text-[#134435] font-bold cursor-pointer"
            >
              استوديو الستوري والريلز
            </button>
          </div>
        </div>
      </footer>

      <UserArchiveDrawer
        open={drawerOpen}
        onClose={() => setDrawerOpen(false)}
        preferences={preferences}
        snapshots={snapshots}
        onUpdatePrefs={handleUpdatePrefs}
        onDeleteSnapshot={handleDeleteSnapshot}
        onClearSnapshots={handleClearSnapshots}
      />
    </div>
  );
}

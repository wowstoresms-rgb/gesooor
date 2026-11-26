export type ToolId =
  | 'dollar'
  | 'weather'
  | 'currencies'
  | 'gold'
  | 'population'
  | 'haram';

export type ToolFilter = 'all' | ToolId;

export type KaratType = '24' | '21' | '18' | '14' | '12';

export interface UserPreferences {
  preferredTool: ToolFilter;
  preferredCurrency: string;
  preferredKarat: KaratType;
}

export interface SavedSnapshot {
  id: string;
  toolId: ToolId;
  dateLabelAr: string;
  headlineAr: string;
  primaryMetric: string;
  note?: string;
  createdAtIso: string;
}

export interface BankRate {
  id: string;
  nameAr: string;
  shortCode: string;
  buy: number;
  sell: number;
  change: number;
}

export interface CurrencyRate {
  code: string;
  nameAr: string;
  symbol: string;
  buyEgp: number;
  sellEgp: number;
  changePct: number;
}

export interface GoldRates {
  karat24: number;
  karat21: number;
  karat18: number;
  karat14: number;
  karat12: number;
  goldPound: number;
  ounceUsd: number;
  ounceEgp: number;
  changePct: number;
  sourceName: string;
}

export interface WeatherCity {
  id: string;
  nameAr: string;
  roleAr: string;
  tempC: number;
  minC: number;
  maxC: number;
  humidity: number;
  windKmh: number;
  solarRadiationWm2: number;
  conditionAr: string;
}

export interface CleanEnergyOutlook {
  solarPeakWm2: number;
  windPeakKmh: number;
  estimatedGridCleanSharePct: number;
  benbanCapacityMw: number;
  zafaranaSuezWindMw: number;
  target2030Pct: number;
}

export interface PopulationStats {
  insideEgypt: number;
  includingAbroad: number;
  birthsToday: number;
  deathsToday: number;
  netToday: number;
  secondsPerBirth: number;
  secondsPerNetIncrease: number;
  cairoPopulationEst: number;
}

export interface PrayerTimeItem {
  key: 'Fajr' | 'Sunrise' | 'Dhuhr' | 'Asr' | 'Maghrib' | 'Isha';
  nameAr: string;
  time24: string;
}

export interface HaramStats {
  hijriDateAr: string;
  gregorianDateAr: string;
  makkahTimeStr: string;
  makkahTempC: number;
  nextPrayerNameAr: string;
  nextPrayerTime24: string;
  countdownText: string;
  crowdLevelAr: string;
  crowdPct: number;
  matafFlowPerHour: number;
  prayers: PrayerTimeItem[];
}

export interface JosourLiveBundle {
  fetchedAtIso: string;
  cairoDateAr: string;
  cairoTimeAr: string;
  usdSpotEgp: number;
  fxSource: string;
  banks: BankRate[];
  currencies: CurrencyRate[];
  gold: GoldRates;
  weatherCities: WeatherCity[];
  cleanEnergy: CleanEnergyOutlook;
  haram: HaramStats;
}

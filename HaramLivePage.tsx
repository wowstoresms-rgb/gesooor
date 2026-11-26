import React, { useEffect, useRef, useState } from 'react';
import Hls from 'hls.js';
import {
  ArrowRight,
  Maximize2,
  RefreshCw,
  Volume2,
  VolumeX,
  Tv,
  SlidersHorizontal,
} from 'lucide-react';
import type { HaramStats } from '../types';

interface StreamSource {
  id: string;
  labelAr: string;
  descriptionAr: string;
  url: string;
}

const STREAM_SOURCES: StreamSource[] = [
  {
    id: 'makkah-quran',
    labelAr: 'قناة القرآن الكريم — المسجد الحرام (مكة)',
    descriptionAr: 'البث الرسمي المباشر من صحن المطاف والكعبة المشرفة',
    url: 'https://win.holol.com/live/quran/playlist.m3u8',
  },
  {
    id: 'makkah-saudi',
    labelAr: 'بث مكة المكرمة (سيرفر بديل 1)',
    descriptionAr: 'بث احتياطي عالي الاعتمادية للحرم المكي',
    url: 'https://shls-live-enc.edgenextcdn.net/out/v1/0f53c5d33f4a43cb971e5078f8a4b211/index.m3u8',
  },
  {
    id: 'madinah-sunnah',
    labelAr: 'قناة السنة النبوية — المسجد النبوي',
    descriptionAr: 'البث المباشر من المسجد النبوي الشريف',
    url: 'https://win.holol.com/live/sunnah/playlist.m3u8',
  },
];

type QualityOption = 'auto' | '720' | '480' | '360';

export const HaramLivePage: React.FC<{
  haram: HaramStats;
  onBackHome: () => void;
}> = ({ haram, onBackHome }) => {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const hlsRef = useRef<Hls | null>(null);
  const containerRef = useRef<HTMLDivElement | null>(null);

  const [sourceIndex, setSourceIndex] = useState(0);
  const [quality, setQuality] = useState<QualityOption>('auto');
  const [isMuted, setIsMuted] = useState(true);
  const [status, setStatus] = useState<'loading' | 'playing' | 'error'>('loading');
  const [availableHeights, setAvailableHeights] = useState<number[]>([]);

  const currentSource = STREAM_SOURCES[sourceIndex];

  useEffect(() => {
    const video = videoRef.current;
    if (!video) return;

    setStatus('loading');
    setAvailableHeights([]);

    if (hlsRef.current) {
      hlsRef.current.destroy();
      hlsRef.current = null;
    }

    const srcUrl = currentSource.url;

    try {
      if (Hls.isSupported()) {
        const hls = new Hls({
          enableWorker: true,
          lowLatencyMode: true,
          backBufferLength: 30,
        });
        hlsRef.current = hls;
        hls.loadSource(srcUrl);
        hls.attachMedia(video);

        hls.on(Hls.Events.MANIFEST_PARSED, (_evt, data) => {
          const heights = data.levels
            .map((l) => l.height)
            .filter((h) => h > 0);
          setAvailableHeights(Array.from(new Set(heights)).sort((a, b) => b - a));
          video
            .play()
            .then(() => setStatus('playing'))
            .catch(() => setStatus('playing'));
        });

        hls.on(Hls.Events.ERROR, (_evt, data) => {
          if (data.fatal) {
            setStatus('error');
          }
        });

        return () => {
          hls.destroy();
          hlsRef.current = null;
        };
      } else if (video.canPlayType('application/vnd.apple.mpegurl')) {
        video.src = srcUrl;
        video
          .play()
          .then(() => setStatus('playing'))
          .catch(() => setStatus('error'));
      } else {
        setStatus('error');
      }
    } catch {
      setStatus('error');
    }
  }, [currentSource.url]);

  const handleQualityChange = (q: QualityOption) => {
    setQuality(q);
    const hls = hlsRef.current;
    if (!hls) return;

    if (q === 'auto') {
      hls.currentLevel = -1;
      return;
    }

    const targetHeight = parseInt(q, 10);
    let bestIndex = -1;
    let bestDiff = Infinity;
    hls.levels.forEach((lvl, idx) => {
      const diff = Math.abs((lvl.height || 0) - targetHeight);
      if (diff < bestDiff) {
        bestDiff = diff;
        bestIndex = idx;
      }
    });
    if (bestIndex >= 0) {
      hls.currentLevel = bestIndex;
    }
  };

  const toggleMute = () => {
    const v = videoRef.current;
    if (!v) return;
    v.muted = !v.muted;
    setIsMuted(v.muted);
  };

  const handleFullscreen = () => {
    const el = containerRef.current;
    if (!el) return;
    if (document.fullscreenElement) {
      document.exitFullscreen().catch(() => {});
    } else {
      el.requestFullscreen?.().catch(() => {});
    }
  };

  const switchNextSource = () => {
    setSourceIndex((prev) => (prev + 1) % STREAM_SOURCES.length);
  };

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 py-8">
      <div className="flex flex-wrap items-center justify-between gap-4 mb-6">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={onBackHome}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-white border border-[#11261E]/15 text-sm font-bold text-[#11261E] hover:bg-[#134435] hover:text-[#F2CE74] transition-colors whitespace-nowrap shrink-0"
          >
            <ArrowRight className="w-4 h-4" />
            <span>العودة إلى بوابة جسور</span>
          </button>
          <div>
            <h1 className="text-xl sm:text-2xl font-extrabold text-[#11261E]">
              البث المباشر من المسجد الحرام
            </h1>
            <p className="text-xs text-[#11261E]/65">
              {haram.hijriDateAr} · مكة المكرمة {haram.makkahTimeStr} · {haram.makkahTempC}°م
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <span className="text-xs font-semibold text-[#134435]">
            الصلاة القادمة: {haram.nextPrayerNameAr} ({haram.nextPrayerTime24}) ·{' '}
            {haram.countdownText}
          </span>
        </div>
      </div>

      {/* Video Player Surface */}
      <div
        ref={containerRef}
        className="bg-[#0B1C16] rounded-2xl overflow-hidden border border-[#11261E]/20"
      >
        <div className="relative aspect-video w-full bg-black flex items-center justify-center">
          <video
            ref={videoRef}
            className="w-full h-full object-contain"
            playsInline
            muted={isMuted}
            controls={false}
          />

          {status === 'loading' && (
            <div className="absolute inset-0 bg-[#0B1C16]/85 flex flex-col items-center justify-center text-white p-6 text-center">
              <RefreshCw className="w-8 h-8 animate-spin text-[#F2CE74] mb-3" />
              <p className="text-sm font-bold">جارٍ الاتصال بالبث المباشر متعدد الجودات...</p>
              <p className="text-xs text-white/60 mt-1">{currentSource.labelAr}</p>
            </div>
          )}

          {status === 'error' && (
            <div className="absolute inset-0 bg-[#0B1C16]/95 flex flex-col items-center justify-center text-white p-6 text-center">
              <Tv className="w-10 h-10 text-[#F2CE74] mb-3" />
              <p className="text-base font-bold mb-1">
                تعذر تشغيل البث من هذا الخادم حالياً
              </p>
              <p className="text-xs text-white/70 max-w-md mb-5">
                قد يمنع المتصفح أو الشبكة رابط البث المباشر مؤقتاً. جرّب التبديل إلى السيرفر البديل فوراً.
              </p>
              <button
                type="button"
                onClick={switchNextSource}
                className="px-5 py-2.5 rounded-xl bg-[#F2CE74] text-[#11261E] font-extrabold text-sm hover:opacity-90 transition-opacity"
              >
                التبديل إلى الخادم البديل
              </button>
            </div>
          )}
        </div>

        {/* Player Control Bar */}
        <div className="px-4 sm:px-6 py-4 bg-[#11261E] text-white flex flex-wrap items-center justify-between gap-4 border-t border-white/10">
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={toggleMute}
              className="inline-flex items-center gap-2 px-3.5 py-2 rounded-lg bg-white/10 hover:bg-white/20 text-xs font-bold transition-colors whitespace-nowrap shrink-0"
            >
              {isMuted ? <VolumeX className="w-4 h-4 text-[#F2CE74]" /> : <Volume2 className="w-4 h-4 text-[#F2CE74]" />}
              <span>{isMuted ? 'تشغيل الصوت' : 'كتم الصوت'}</span>
            </button>

            <button
              type="button"
              onClick={switchNextSource}
              className="inline-flex items-center gap-2 px-3.5 py-2 rounded-lg bg-white/10 hover:bg-white/20 text-xs font-bold transition-colors whitespace-nowrap shrink-0"
            >
              <RefreshCw className="w-4 h-4" />
              <span>تبديل القناة / السيرفر</span>
            </button>

            <button
              type="button"
              onClick={handleFullscreen}
              className="inline-flex items-center gap-2 px-3.5 py-2 rounded-lg bg-white/10 hover:bg-white/20 text-xs font-bold transition-colors whitespace-nowrap shrink-0"
            >
              <Maximize2 className="w-4 h-4" />
              <span>ملء الشاشة</span>
            </button>
          </div>

          {/* Quality Selector */}
          <div className="flex items-center gap-2">
            <SlidersHorizontal className="w-4 h-4 text-[#F2CE74]" />
            <span className="text-xs text-white/75">الجودة:</span>
            <div className="flex items-center gap-1 bg-white/10 p-1 rounded-lg">
              {(['auto', '720', '480', '360'] as QualityOption[]).map((q) => (
                <button
                  key={q}
                  type="button"
                  onClick={() => handleQualityChange(q)}
                  className={`px-2.5 py-1 rounded-md text-xs font-bold font-mono-num transition-colors whitespace-nowrap shrink-0 ${
                    quality === q
                      ? 'bg-[#F2CE74] text-[#11261E]'
                      : 'text-white/80 hover:text-white'
                  }`}
                >
                  {q === 'auto' ? 'Auto' : `${q}p`}
                </button>
              ))}
            </div>
            {availableHeights.length > 0 && (
              <span className="hidden md:inline text-xs text-white/50 font-mono-num">
                ({availableHeights.join('p / ')}p)
              </span>
            )}
          </div>
        </div>
      </div>

      {/* Stream Source Picker */}
      <div className="mt-6 grid grid-cols-1 md:grid-cols-3 gap-4">
        {STREAM_SOURCES.map((src, idx) => (
          <button
            key={src.id}
            type="button"
            onClick={() => setSourceIndex(idx)}
            className={`text-right p-4 rounded-xl border transition-colors ${
              sourceIndex === idx
                ? 'bg-[#134435] text-white border-[#134435]'
                : 'bg-white text-[#11261E] border-[#11261E]/10 hover:border-[#134435]/40'
            }`}
          >
            <div className="text-sm font-extrabold mb-1">{src.labelAr}</div>
            <div
              className={`text-xs ${
                sourceIndex === idx ? 'text-white/80' : 'text-[#11261E]/65'
              }`}
            >
              {src.descriptionAr}
            </div>
          </button>
        ))}
      </div>

      {/* Makkah Prayer Times Strip */}
      <div className="mt-6 bg-white border border-[#11261E]/10 rounded-2xl p-6">
        <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
          <h2 className="text-base font-extrabold text-[#11261E]">
            مواقيت الصلاة في مكة المكرمة وإحصائيات الحرم
          </h2>
          <span className="text-xs text-[#11261E]/65">
            {haram.crowdLevelAr} · التدفق التقديري {haram.matafFlowPerHour.toLocaleString('ar-EG')} طائف/ساعة
          </span>
        </div>
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
          {haram.prayers.map((p) => {
            const isNext = p.nameAr === haram.nextPrayerNameAr;
            return (
              <div
                key={p.key}
                className={`p-3.5 rounded-xl border ${
                  isNext
                    ? 'bg-[#134435] text-white border-[#134435]'
                    : 'bg-[#F2F6F1] text-[#11261E] border-[#11261E]/10'
                }`}
              >
                <div className="text-xs opacity-80 mb-1">{p.nameAr}</div>
                <div className="text-lg font-extrabold font-mono-num">{p.time24}</div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};

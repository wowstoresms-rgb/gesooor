import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  BookmarkPlus,
  Check,
  Download,
  Film,
  Image as ImageIcon,
  Loader2,
  Sparkles,
} from 'lucide-react';
import type { JosourLiveBundle, PopulationStats, ToolId } from '../types';

const TOOL_LABELS: Array<{ id: ToolId; labelAr: string; subtitleAr: string }> = [
  { id: 'dollar', labelAr: 'الدولار في البنوك', subtitleAr: 'متوسط الشراء والبيع لحظياً' },
  { id: 'gold', labelAr: 'أسعار الذهب بمصر', subtitleAr: 'عيار 24 و 21 و 18 والجنيه الذهب' },
  { id: 'currencies', labelAr: 'العملات العربية والأجنبية', subtitleAr: 'مقابل الجنيه المصري' },
  { id: 'weather', labelAr: 'الأرصاد والطاقة النظيفة', subtitleAr: 'مؤشرات الطقس وبنبان والرياح' },
  { id: 'population', labelAr: 'الساعة السكانية لمصر', subtitleAr: 'التعداد الحي والمواليد اليوم' },
  { id: 'haram', labelAr: 'الحرم المكي مباشر', subtitleAr: 'المواقيت والكثافة والطقس' },
];

interface StoryReelsStudioProps {
  bundle: JosourLiveBundle;
  population: PopulationStats;
  selectedTool: ToolId;
  onSelectTool: (tool: ToolId) => void;
  onArchiveSnapshot: (payload: {
    toolId: ToolId;
    dateLabelAr: string;
    headlineAr: string;
    primaryMetric: string;
    note?: string;
  }) => void;
}

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + w - r, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + r);
  ctx.lineTo(x + w, y + h - r);
  ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  ctx.lineTo(x + r, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - r);
  ctx.lineTo(x, y + r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.closePath();
}

export function getSnapshotSummaryForTool(
  tool: ToolId,
  bundle: JosourLiveBundle,
  population: PopulationStats
): { headlineAr: string; primaryMetric: string; rows: Array<[string, string]> } {
  switch (tool) {
    case 'dollar': {
      const avgBuy =
        bundle.banks.reduce((s, b) => s + b.buy, 0) / bundle.banks.length;
      const avgSell =
        bundle.banks.reduce((s, b) => s + b.sell, 0) / bundle.banks.length;
      return {
        headlineAr: 'أسعار الدولار في البنوك المصرية',
        primaryMetric: `${avgSell.toFixed(2)} ج.م`,
        rows: bundle.banks.slice(0, 5).map((b) => [
          b.nameAr,
          `${b.buy.toFixed(2)} / ${b.sell.toFixed(2)}`,
        ]),
      };
    }
    case 'gold':
      return {
        headlineAr: 'أسعار الذهب في مصر اليوم',
        primaryMetric: `${bundle.gold.karat21.toLocaleString('en-US')} ج.م`,
        rows: [
          ['عيار 24', `${bundle.gold.karat24.toLocaleString('en-US')} ج.م`],
          ['عيار 21 (الأكثر تداولاً)', `${bundle.gold.karat21.toLocaleString('en-US')} ج.م`],
          ['عيار 18', `${bundle.gold.karat18.toLocaleString('en-US')} ج.م`],
          ['الجنيه الذهب (8 جم)', `${bundle.gold.goldPound.toLocaleString('en-US')} ج.م`],
          ['الأونصة عالمياً', `$${bundle.gold.ounceUsd.toLocaleString('en-US')}`],
        ],
      };
    case 'currencies':
      return {
        headlineAr: 'أسعار العملات مقابل الجنيه المصري',
        primaryMetric: `${bundle.usdSpotEgp.toFixed(2)} USD`,
        rows: bundle.currencies.slice(0, 5).map((c) => [
          `${c.nameAr} (${c.code})`,
          `${c.sellEgp.toFixed(2)} ج.م`,
        ]),
      };
    case 'weather': {
      const cairo = bundle.weatherCities[0];
      return {
        headlineAr: 'الأرصاد ومستقبل الطاقة النظيفة في مصر',
        primaryMetric: `${cairo?.tempC ?? 25}°م · ${bundle.cleanEnergy.estimatedGridCleanSharePct}% نظيفة`,
        rows: [
          ['القاهرة الكبرى', `${cairo?.tempC ?? 25}°م · ${cairo?.conditionAr ?? 'صافية'}`],
          ['إشعاع بنبان الشمسي', `${bundle.cleanEnergy.solarPeakWm2} W/m²`],
          ['رياح خليج السويس', `${bundle.cleanEnergy.windPeakKmh} كم/س`],
          ['قدرة بنبان الشمسية', `${bundle.cleanEnergy.benbanCapacityMw} ميجاواط`],
          ['مستهدف 2030 المتجددة', `${bundle.cleanEnergy.target2030Pct}%`],
        ],
      };
    }
    case 'population':
      return {
        headlineAr: 'الساعة السكانية لجمهورية مصر العربية',
        primaryMetric: population.insideEgypt.toLocaleString('en-US'),
        rows: [
          ['السكان بالداخل', population.insideEgypt.toLocaleString('en-US')],
          ['بالمصريين بالخارج', population.includingAbroad.toLocaleString('en-US')],
          ['مواليد اليوم (القاهرة)', `+${population.birthsToday.toLocaleString('en-US')}`],
          ['الزيادة الصافية اليوم', `+${population.netToday.toLocaleString('en-US')}`],
          ['تقدير القاهرة الكبرى', population.cairoPopulationEst.toLocaleString('en-US')],
        ],
      };
    case 'haram':
      return {
        headlineAr: 'إحصائيات المسجد الحرام — مكة المكرمة',
        primaryMetric: `${bundle.haram.nextPrayerNameAr} ${bundle.haram.nextPrayerTime24}`,
        rows: [
          ['التاريخ الهجري', bundle.haram.hijriDateAr],
          ['درجة الحرارة بمكة', `${bundle.haram.makkahTempC}°م`],
          ['مستوى الكثافة', `${bundle.haram.crowdPct}%`],
          ['التدفق بصحن المطاف', `${bundle.haram.matafFlowPerHour.toLocaleString('en-US')}/س`],
          ['الصلاة القادمة', bundle.haram.countdownText],
        ],
      };
  }
}

export const StoryReelsStudio: React.FC<StoryReelsStudioProps> = ({
  bundle,
  population,
  selectedTool,
  onSelectTool,
  onArchiveSnapshot,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [customNote, setCustomNote] = useState('');
  const [recordingProgress, setRecordingProgress] = useState<number | null>(null);
  const [archiving, setArchiving] = useState(false);
  const [archivedDone, setArchivedDone] = useState(false);

  const renderFrame = useCallback(
    (progress01: number) => {
      const canvas = canvasRef.current;
      if (!canvas) return;
      const ctx = canvas.getContext('2d');
      if (!ctx) return;

      const W = 1080;
      const H = 1920;
      const summary = getSnapshotSummaryForTool(selectedTool, bundle, population);

      // Rich emerald-gold editorial background
      const grad = ctx.createLinearGradient(0, 0, W, H);
      grad.addColorStop(0, '#0D2B22');
      grad.addColorStop(0.55, '#134435');
      grad.addColorStop(1, '#091E18');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, W, H);

      // Subtle animated wave accent arcs
      const waveShift = Math.sin(progress01 * Math.PI * 2) * 38;
      ctx.save();
      ctx.strokeStyle = 'rgba(242, 206, 116, 0.14)';
      ctx.lineWidth = 3;
      for (let i = 0; i < 3; i++) {
        ctx.beginPath();
        ctx.arc(W * 0.85, 280 + waveShift + i * 75, 290 + i * 90, 0, Math.PI * 2);
        ctx.stroke();
      }
      ctx.restore();

      // Top Brand Header
      ctx.direction = 'rtl';
      ctx.textAlign = 'right';
      ctx.fillStyle = '#F2CE74';
      ctx.font = '800 54px Cairo, Tajawal, sans-serif';
      ctx.fillText('جسور', W - 84, 150);

      ctx.fillStyle = 'rgba(255, 255, 255, 0.72)';
      ctx.font = '600 30px Cairo, Tajawal, sans-serif';
      ctx.fillText('بوابة البيانات الحية', W - 84, 205);

      ctx.textAlign = 'left';
      ctx.fillStyle = 'rgba(242, 206, 116, 0.9)';
      ctx.font = '600 28px Cairo, Tajawal, sans-serif';
      ctx.fillText(bundle.cairoDateAr, 84, 150);
      ctx.fillStyle = 'rgba(255, 255, 255, 0.65)';
      ctx.font = '500 26px "IBM Plex Mono", monospace';
      ctx.fillText(bundle.cairoTimeAr, 84, 198);

      // Hairline divider
      ctx.fillStyle = 'rgba(242, 206, 116, 0.25)';
      ctx.fillRect(84, 245, W - 168, 2);

      // Section Headline
      ctx.textAlign = 'right';
      ctx.fillStyle = '#FFFFFF';
      ctx.font = '800 60px Cairo, Tajawal, sans-serif';
      ctx.fillText(summary.headlineAr, W - 84, 375);

      // Hero Metric Card
      const heroY = 445;
      const heroH = 290;
      ctx.fillStyle = 'rgba(255, 255, 255, 0.08)';
      drawRoundedRect(ctx, 84, heroY, W - 168, heroH, 36);
      ctx.fill();
      ctx.strokeStyle = 'rgba(242, 206, 116, 0.35)';
      ctx.lineWidth = 2;
      ctx.stroke();

      ctx.fillStyle = 'rgba(242, 206, 116, 0.95)';
      ctx.font = '700 30px Cairo, Tajawal, sans-serif';
      ctx.fillText('المؤشر الرئيسي المباشر', W - 130, heroY + 78);

      const scalePulse = 1 + Math.sin(progress01 * Math.PI * 2) * 0.012;
      ctx.save();
      ctx.translate(W - 130, heroY + 205);
      ctx.scale(scalePulse, scalePulse);
      ctx.fillStyle = '#F2CE74';
      ctx.font = '900 104px Cairo, "IBM Plex Mono", sans-serif';
      ctx.fillText(summary.primaryMetric, 0, 0);
      ctx.restore();

      // Data Rows
      let rowY = 805;
      const rowHeight = 148;
      summary.rows.forEach(([label, val], idx) => {
        const y = rowY + idx * (rowHeight + 22);
        const slideOffset = Math.sin(progress01 * Math.PI * 2 + idx * 0.5) * 6;

        ctx.fillStyle = 'rgba(255, 255, 255, 0.07)';
        drawRoundedRect(ctx, 84, y + slideOffset * 0.25, W - 168, rowHeight, 26);
        ctx.fill();

        ctx.textAlign = 'right';
        ctx.fillStyle = '#FFFFFF';
        ctx.font = '700 36px Cairo, Tajawal, sans-serif';
        ctx.fillText(label, W - 130, y + 88);

        ctx.textAlign = 'left';
        ctx.fillStyle = '#F2CE74';
        ctx.font = '700 40px "IBM Plex Mono", Cairo, sans-serif';
        ctx.fillText(val, 130, y + 88);
      });

      // Optional Custom Note
      if (customNote.trim()) {
        ctx.textAlign = 'center';
        ctx.fillStyle = 'rgba(255, 255, 255, 0.85)';
        ctx.font = '600 32px Cairo, Tajawal, sans-serif';
        ctx.fillText(customNote.trim().slice(0, 60), W / 2, 1715);
      }

      // Progress bar for animated Reels feeling
      ctx.fillStyle = 'rgba(255, 255, 255, 0.16)';
      drawRoundedRect(ctx, 84, 1785, W - 168, 10, 5);
      ctx.fill();
      ctx.fillStyle = '#F2CE74';
      drawRoundedRect(ctx, 84, 1785, Math.max(40, (W - 168) * (0.2 + 0.8 * progress01)), 10, 5);
      ctx.fill();

      // Footer Credit
      ctx.textAlign = 'center';
      ctx.fillStyle = 'rgba(255, 255, 255, 0.55)';
      ctx.font = '600 26px Cairo, Tajawal, sans-serif';
      ctx.fillText('منصة جسور المباشرة · Josour Live Portal 9:16', W / 2, 1850);
    },
    [bundle, customNote, population, selectedTool]
  );

  useEffect(() => {
    if (recordingProgress === null) {
      renderFrame(0.35);
    }
  }, [renderFrame, recordingProgress]);

  const handleDownloadStoryPng = () => {
    renderFrame(0.5);
    const canvas = canvasRef.current;
    if (!canvas) return;
    const url = canvas.toDataURL('image/png', 1.0);
    const a = document.createElement('a');
    a.href = url;
    a.download = `josour-story-${selectedTool}-${new Date().toISOString().slice(0, 10)}.png`;
    a.click();
  };

  const handleExportReelsVideo = () => {
    const canvas = canvasRef.current;
    if (!canvas || typeof MediaRecorder === 'undefined') return;
    if (recordingProgress !== null) return;

    try {
      const stream = canvas.captureStream(30);
      const mimeType = MediaRecorder.isTypeSupported('video/webm;codecs=vp9')
        ? 'video/webm;codecs=vp9'
        : 'video/webm';

      const recorder = new MediaRecorder(stream, {
        mimeType,
        videoBitsPerSecond: 4_500_000,
      });
      const chunks: BlobPart[] = [];
      recorder.ondataavailable = (e) => {
        if (e.data.size > 0) chunks.push(e.data);
      };
      recorder.onstop = () => {
        const blob = new Blob(chunks, { type: mimeType });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `josour-reels-${selectedTool}-10s.webm`;
        a.click();
        setTimeout(() => URL.revokeObjectURL(url), 4000);
        setRecordingProgress(null);
      };

      const durationMs = 10_000;
      const start = performance.now();
      recorder.start(250);
      setRecordingProgress(0);

      const step = (now: number) => {
        const elapsed = now - start;
        const pct = Math.min(1, elapsed / durationMs);
        renderFrame(pct);
        setRecordingProgress(Math.round(pct * 100));
        if (pct < 1) {
          requestAnimationFrame(step);
        } else {
          recorder.stop();
        }
      };
      requestAnimationFrame(step);
    } catch {
      setRecordingProgress(null);
    }
  };

  const handleArchiveClick = () => {
    const summary = getSnapshotSummaryForTool(selectedTool, bundle, population);
    setArchiving(true);
    try {
      onArchiveSnapshot({
        toolId: selectedTool,
        dateLabelAr: bundle.cairoDateAr,
        headlineAr: summary.headlineAr,
        primaryMetric: summary.primaryMetric,
        note: customNote.trim() || undefined,
      });
      setArchivedDone(true);
      setTimeout(() => setArchivedDone(false), 3000);
    } finally {
      setArchiving(false);
    }
  };

  return (
    <section id="studio" className="bg-white border border-[#11261E]/10 rounded-2xl p-6 sm:p-8">
      <div className="flex flex-wrap items-center justify-between gap-4 pb-6 border-b border-[#11261E]/10">
        <div>
          <h2 className="text-xl sm:text-2xl font-extrabold text-[#11261E]">
            استوديو التصدير اليومي (ستوري وريلز 9:16)
          </h2>
          <p className="text-sm text-[#11261E]/65 mt-1">
            اختر القسم وصدر بطاقة ستوري بدقة 1080×1920 أو فيديو ريلز متحرك مدته 10 ثوانٍ مباشرة من متصفحك.
          </p>
        </div>
        <div className="flex items-center gap-2 text-xs text-[#134435] font-semibold">
          <Sparkles className="w-4 h-4 text-[#C69214]" />
          <span>تصدير فوري بدون خادم خارجي</span>
        </div>
      </div>

      <div className="mt-6 grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        {/* Controls Column */}
        <div className="lg:col-span-7 space-y-6">
          <div>
            <label className="block text-sm font-bold text-[#11261E] mb-3">
              1. اختر القالب والبيانات
            </label>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {TOOL_LABELS.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => onSelectTool(item.id)}
                  className={`text-right p-4 rounded-xl border transition-colors ${
                    selectedTool === item.id
                      ? 'bg-[#134435] text-white border-[#134435]'
                      : 'bg-[#F2F6F1] text-[#11261E] border-[#11261E]/10 hover:border-[#134435]/40'
                  }`}
                >
                  <div className="text-sm font-extrabold">{item.labelAr}</div>
                  <div
                    className={`text-xs mt-0.5 ${
                      selectedTool === item.id ? 'text-white/80' : 'text-[#11261E]/65'
                    }`}
                  >
                    {item.subtitleAr}
                  </div>
                </button>
              ))}
            </div>
          </div>

          <div>
            <label
              htmlFor="josour-studio-note"
              className="block text-sm font-bold text-[#11261E] mb-2"
            >
              2. إضافة تعليق أو توقيع أسفل البطاقة (اختياري)
            </label>
            <input
              id="josour-studio-note"
              type="text"
              maxLength={60}
              value={customNote}
              onChange={(e) => setCustomNote(e.target.value)}
              placeholder="مثال: تحديث منتصف اليوم — تابعنا للمزيد"
              className="w-full px-4 py-3 rounded-xl bg-[#F2F6F1] border border-[#11261E]/15 text-sm text-[#11261E] placeholder:text-[#11261E]/40 focus:outline-none focus:border-[#134435]"
            />
          </div>

          <div className="pt-2 flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={handleDownloadStoryPng}
              disabled={recordingProgress !== null}
              className="inline-flex items-center gap-2 px-5 py-3 rounded-xl bg-[#134435] text-[#F2CE74] font-extrabold text-sm hover:bg-[#0e3529] transition-colors disabled:opacity-50 whitespace-nowrap shrink-0"
            >
              <ImageIcon className="w-4 h-4" />
              <span>تحميل صورة ستوري (PNG)</span>
              <Download className="w-4 h-4" />
            </button>

            <button
              type="button"
              onClick={handleExportReelsVideo}
              disabled={recordingProgress !== null}
              className="inline-flex items-center gap-2 px-5 py-3 rounded-xl bg-[#11261E] text-white font-extrabold text-sm hover:bg-[#1b3a2e] transition-colors disabled:opacity-60 whitespace-nowrap shrink-0"
            >
              {recordingProgress !== null ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin text-[#F2CE74]" />
                  <span>جارٍ تسجيل الريلز ({recordingProgress}%)</span>
                </>
              ) : (
                <>
                  <Film className="w-4 h-4 text-[#F2CE74]" />
                  <span>تصدير فيديو ريلز 10 ثوانٍ</span>
                </>
              )}
            </button>

            <button
              type="button"
              onClick={handleArchiveClick}
              disabled={archiving}
              className="inline-flex items-center gap-2 px-4 py-3 rounded-xl bg-[#F2F6F1] border border-[#11261E]/15 text-[#11261E] font-bold text-sm hover:border-[#134435] transition-colors whitespace-nowrap shrink-0"
            >
              {archivedDone ? (
                <>
                  <Check className="w-4 h-4 text-[#16A34A]" />
                  <span>تم الحفظ في الأرشيف</span>
                </>
              ) : (
                <>
                  <BookmarkPlus className="w-4 h-4 text-[#134435]" />
                  <span>حفظ اللقطة في الأرشيف</span>
                </>
              )}
            </button>
          </div>
        </div>

        {/* 9:16 Live Canvas Preview */}
        <div className="lg:col-span-5 flex flex-col items-center">
          <div className="w-full max-w-[300px] rounded-2xl overflow-hidden border border-[#11261E]/20 bg-[#0D2B22]">
            <canvas
              ref={canvasRef}
              width={1080}
              height={1920}
              className="w-full h-auto block aspect-[9/16]"
            />
          </div>
          <p className="text-xs text-[#11261E]/55 mt-3 text-center">
            معاينة حية بمقاس 1080×1920 بكسل (9:16) جاهزة للإنستغرام وتيك توك ويوتيوب شورتس
          </p>
        </div>
      </div>
    </section>
  );
};

import React from 'react';
import { Trash2, X, Bookmark, Sliders } from 'lucide-react';
import type {
  KaratType,
  SavedSnapshot,
  ToolFilter,
  UserPreferences,
} from '../types';

const TOOL_NAMES: Record<string, string> = {
  all: 'جميع الأقسام',
  dollar: 'الدولار والبنوك',
  weather: 'الأرصاد والطاقة النظيفة',
  currencies: 'العملات',
  gold: 'الذهب',
  population: 'السكان',
  haram: 'الحرم المكي',
};

interface UserArchiveDrawerProps {
  open: boolean;
  onClose: () => void;
  preferences: UserPreferences;
  snapshots: SavedSnapshot[];
  onUpdatePrefs: (patch: Partial<UserPreferences>) => void;
  onDeleteSnapshot: (id: string) => void;
  onClearSnapshots: () => void;
}

export const UserArchiveDrawer: React.FC<UserArchiveDrawerProps> = ({
  open,
  onClose,
  preferences,
  snapshots,
  onUpdatePrefs,
  onDeleteSnapshot,
  onClearSnapshots,
}) => {
  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 bg-black/45 flex justify-end">
      <div className="w-full max-w-md bg-white h-full overflow-y-auto border-r border-[#11261E]/15 p-6 flex flex-col justify-between">
        <div>
          <div className="flex items-center justify-between pb-4 border-b border-[#11261E]/10">
            <div>
              <h2 className="text-lg font-extrabold text-[#11261E]">
                التفضيلات وأرشيف اللقطات
              </h2>
              <p className="text-xs text-[#11261E]/60 mt-0.5">
                محفوظة تلقائياً في متصفحك بدون الحاجة لتسجيل الدخول
              </p>
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="إغلاق"
              className="p-2 rounded-lg bg-[#F2F6F1] text-[#11261E] hover:bg-[#134435] hover:text-white transition-colors"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          {/* Preferences */}
          <div className="mt-6 space-y-4 pb-6 border-b border-[#11261E]/10">
            <div className="flex items-center gap-2 text-sm font-extrabold text-[#134435]">
              <Sliders className="w-4 h-4" />
              <span>تفضيلات المنصة المحفوظة</span>
            </div>

            <div className="grid grid-cols-1 gap-3">
              <div>
                <label className="block text-xs font-bold text-[#11261E]/75 mb-1">
                  القسم الافتراضي عند الفتح
                </label>
                <select
                  value={preferences.preferredTool}
                  onChange={(e) =>
                    onUpdatePrefs({ preferredTool: e.target.value as ToolFilter })
                  }
                  className="w-full px-3 py-2 rounded-lg bg-[#F2F6F1] border border-[#11261E]/15 text-sm font-semibold"
                >
                  {Object.entries(TOOL_NAMES).map(([k, v]) => (
                    <option key={k} value={k}>
                      {v}
                    </option>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-[#11261E]/75 mb-1">
                    العملة المفضلة
                  </label>
                  <select
                    value={preferences.preferredCurrency}
                    onChange={(e) =>
                      onUpdatePrefs({ preferredCurrency: e.target.value })
                    }
                    className="w-full px-3 py-2 rounded-lg bg-[#F2F6F1] border border-[#11261E]/15 text-sm font-semibold font-mono-num"
                  >
                    {['USD', 'EUR', 'GBP', 'SAR', 'AED', 'KWD', 'QAR', 'JOD'].map(
                      (c) => (
                        <option key={c} value={c}>
                          {c}
                        </option>
                      )
                    )}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-bold text-[#11261E]/75 mb-1">
                    عيار الذهب المفضل
                  </label>
                  <select
                    value={preferences.preferredKarat}
                    onChange={(e) =>
                      onUpdatePrefs({ preferredKarat: e.target.value as KaratType })
                    }
                    className="w-full px-3 py-2 rounded-lg bg-[#F2F6F1] border border-[#11261E]/15 text-sm font-semibold"
                  >
                    {(['24', '21', '18', '14', '12'] as KaratType[]).map((k) => (
                      <option key={k} value={k}>
                        عيار {k}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
            </div>
          </div>

          {/* Saved Snapshots */}
          <div className="mt-6">
            <div className="flex items-center justify-between mb-3">
              <div className="flex items-center gap-2 text-sm font-extrabold text-[#134435]">
                <Bookmark className="w-4 h-4" />
                <span>اللقطات اليومية المحفوظة ({snapshots.length})</span>
              </div>
              {snapshots.length > 0 && (
                <button
                  type="button"
                  onClick={onClearSnapshots}
                  className="text-xs font-bold text-[#DC2626] hover:underline"
                >
                  مسح الكل
                </button>
              )}
            </div>

            {snapshots.length === 0 ? (
              <div className="p-5 rounded-xl bg-[#F2F6F1] text-center text-xs text-[#11261E]/65">
                لا توجد لقطات محفوظة بعد. يمكنك حفظ أي مؤشر يومي من استوديو التصدير.
              </div>
            ) : (
              <div className="space-y-3">
                {snapshots.map((snap) => (
                  <div
                    key={snap.id}
                    className="p-3.5 rounded-xl bg-[#F2F6F1] border border-[#11261E]/10 flex items-start justify-between gap-3"
                  >
                    <div>
                      <div className="text-xs text-[#11261E]/60">
                        {TOOL_NAMES[snap.toolId] || snap.toolId} · {snap.dateLabelAr}
                      </div>
                      <div className="text-sm font-extrabold text-[#11261E] mt-0.5">
                        {snap.headlineAr}
                      </div>
                      <div className="text-base font-extrabold text-[#134435] font-mono-num mt-1">
                        {snap.primaryMetric}
                      </div>
                      {snap.note && (
                        <p className="text-xs text-[#11261E]/70 mt-1">{snap.note}</p>
                      )}
                    </div>
                    <button
                      type="button"
                      onClick={() => onDeleteSnapshot(snap.id)}
                      aria-label="حذف اللقطة"
                      className="p-1.5 rounded-lg text-[#11261E]/50 hover:text-[#DC2626] hover:bg-white transition-colors shrink-0"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        <div className="pt-6 mt-6 border-t border-[#11261E]/10">
          <button
            type="button"
            onClick={onClose}
            className="w-full px-4 py-2.5 rounded-xl bg-[#134435] text-[#F2CE74] text-sm font-extrabold hover:bg-[#0e3529] transition-colors"
          >
            إغلاق الأرشيف
          </button>
        </div>
      </div>
    </div>
  );
};

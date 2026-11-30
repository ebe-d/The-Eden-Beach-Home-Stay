"use client";

import { useState } from "react";
import {
  Calendar,
  Check,
  Clock,
  Copy,
  Edit3,
  Eye,
  Laptop,
  Loader2,
  Palette,
  Plus,
  RefreshCw,
  RotateCcw,
  Save,
  Smartphone,
  Snowflake,
  Sparkles,
  Trash2,
  X,
  Zap,
} from "lucide-react";
import type { PublicThemeItem, PublicThemeSettings } from "@/db/defaults";
import { DEFAULT_THEMES } from "@/db/defaults";
import { isLightHexColor, isScheduleActive } from "@/lib/theme-utils";
import { ChristmasWinterWonderland } from "@/components/ChristmasWinterWonderland";

export function AdminThemesTab({
  themes: initialThemes,
  themeSettings: initialSettings,
  onFeedback,
}: {
  themes: PublicThemeItem[];
  themeSettings: PublicThemeSettings;
  onFeedback: (msg: string, isError?: boolean) => void;
}) {
  const [themesList, setThemesList] = useState<PublicThemeItem[]>(initialThemes);
  const [settings, setSettings] = useState<PublicThemeSettings>(initialSettings);
  const [activatingId, setActivatingId] = useState<string | null>(null);
  const [savingSchedule, setSavingSchedule] = useState(false);

  // Preview modal state
  const [previewTheme, setPreviewTheme] = useState<PublicThemeItem | null>(null);
  const [previewViewport, setPreviewViewport] = useState<"desktop" | "mobile">("desktop");

  // Editor modal state
  const [editingTheme, setEditingTheme] = useState<PublicThemeItem | null>(null);
  const [savingTheme, setSavingTheme] = useState(false);

  // Christmas Winter Wonderland state & controls
  const christmasThemeItem =
    themesList.find((t) => t.id === "christmas") ||
    DEFAULT_THEMES.find((t) => t.id === "christmas")!;
  const isChristmasActive = settings.activeThemeId === "christmas";

  const [christmasSettings, setChristmasSettings] = useState({
    snowfallEnabled: christmasThemeItem.decorations?.snowfallEnabled ?? true,
    snowfallIntensity: (christmasThemeItem.decorations?.snowfallIntensity || "medium") as "light" | "medium" | "heavy",
    stickersEnabled: christmasThemeItem.decorations?.stickersEnabled ?? true,
    stickerIntensity: (christmasThemeItem.decorations?.stickerIntensity || "normal") as "minimal" | "normal",
  });
  const [savingChristmas, setSavingChristmas] = useState(false);
  const [showChristmasAnimationPreview, setShowChristmasAnimationPreview] = useState(false);

  // Schedule form state
  const [scheduleData, setScheduleData] = useState({
    scheduledThemeId: settings.scheduledThemeId || "diwali",
    scheduleStartDate: settings.scheduleStartDate || "",
    scheduleEndDate: settings.scheduleEndDate || "",
    manualOverride: settings.manualOverride,
    returnToThemeId: settings.returnToThemeId || "default",
  });

  const activeSchedule = isScheduleActive(settings);

  // Activate theme directly
  async function handleActivateTheme(themeId: string) {
    setActivatingId(themeId);
    try {
      const res = await fetch("/api/admin/themes/activate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ themeId }),
      });
      const data = await res.json();
      if (!res.ok) {
        onFeedback(data.error || "Failed to activate theme.", true);
        return;
      }
      setSettings(data.settings);
      setScheduleData((prev) => ({ ...prev, manualOverride: true }));
      onFeedback(data.message || `Theme activated on live website!`);
    } catch {
      onFeedback("Network error while activating theme.", true);
    } finally {
      setActivatingId(null);
    }
  }

  // Reset to default theme
  async function handleResetToDefault() {
    if (!window.confirm("Reset public website appearance to the Default Forest & Sand theme?")) return;
    await handleActivateTheme("default");
  }

  // Save Christmas Winter Wonderland settings persistently
  async function handleSaveChristmasSettings() {
    setSavingChristmas(true);
    try {
      const updatedTheme: PublicThemeItem = {
        ...christmasThemeItem,
        name: christmasThemeItem.name || "Christmas – Blue Winter Wonderland",
        decorations: {
          ...christmasThemeItem.decorations,
          snowfallEnabled: christmasSettings.snowfallEnabled,
          snowfallIntensity: christmasSettings.snowfallIntensity,
          stickersEnabled: christmasSettings.stickersEnabled,
          stickerIntensity: christmasSettings.stickerIntensity,
        },
      };

      const res = await fetch(`/api/admin/themes/christmas`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(updatedTheme),
      });
      const data = await res.json();
      if (!res.ok) {
        onFeedback(data.error || "Failed to save Christmas theme settings.", true);
        return;
      }
      setThemesList(data.themes);
      onFeedback("Christmas Blue Winter Wonderland settings saved persistently!");
    } catch {
      onFeedback("Network error while saving Christmas settings.", true);
    } finally {
      setSavingChristmas(false);
    }
  }

  // Save schedule settings
  async function handleSaveSchedule(e: React.FormEvent) {
    e.preventDefault();
    setSavingSchedule(true);
    try {
      const res = await fetch("/api/admin/themes/schedule", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          activeThemeId: settings.activeThemeId,
          ...scheduleData,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        onFeedback(data.error || "Failed to save schedule.", true);
        return;
      }
      setSettings(data.settings);
      onFeedback("Theme scheduling settings saved persistently!");
    } catch {
      onFeedback("Network error while saving schedule.", true);
    } finally {
      setSavingSchedule(false);
    }
  }

  // Duplicate a theme
  function handleDuplicateTheme(source: PublicThemeItem) {
    const newId = `custom-${Date.now().toString(36)}`;
    const duplicated: PublicThemeItem = {
      ...source,
      id: newId,
      name: `${source.name} (Custom)`,
      description: `Customized variant of ${source.name}`,
      category: "custom",
      isCustom: true,
      colors: { ...source.colors },
      typography: { ...source.typography },
      buttonStyle: { ...source.buttonStyle },
      decorations: { ...source.decorations },
    };
    setEditingTheme(duplicated);
  }

  // Delete custom theme
  async function handleDeleteTheme(themeId: string) {
    if (!window.confirm("Permanently delete this custom theme?")) return;
    try {
      const res = await fetch(`/api/admin/themes/${themeId}`, { method: "DELETE" });
      const data = await res.json();
      if (!res.ok) {
        onFeedback(data.error || "Failed to delete theme.", true);
        return;
      }
      setThemesList(data.themes);
      onFeedback("Custom theme deleted.");
    } catch {
      onFeedback("Network error while deleting theme.", true);
    }
  }

  // Save edited or new theme
  async function handleSaveCustomTheme() {
    if (!editingTheme) return;
    setSavingTheme(true);
    try {
      const isNew = !themesList.some((t) => t.id === editingTheme.id);
      const url = isNew ? "/api/admin/themes" : `/api/admin/themes/${editingTheme.id}`;
      const method = isNew ? "POST" : "PUT";

      const res = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(editingTheme),
      });
      const data = await res.json();
      if (!res.ok) {
        onFeedback(data.error || "Failed to save theme.", true);
        return;
      }
      setThemesList(data.themes);
      setEditingTheme(null);
      onFeedback(`Theme "${editingTheme.name}" saved successfully!`);
    } catch {
      onFeedback("Network error while saving theme.", true);
    } finally {
      setSavingTheme(false);
    }
  }

  const activeThemeItem =
    themesList.find((t) => t.id === settings.activeThemeId) ||
    DEFAULT_THEMES[0];

  return (
    <div className="space-y-10">
      {/* 1. Header Bar */}
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-eden-line/60 pb-5">
        <div>
          <span className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-[#B28051]">
            <Palette className="h-3.5 w-3.5" />
            Seasonal & Festival Branding
          </span>
          <h1 className="mt-1 font-serif text-2xl sm:text-3xl font-bold text-eden-ink">
            Themes & Seasons ({themesList.length})
          </h1>
          <p className="text-xs sm:text-sm text-eden-muted">
            Select, customize, preview, or schedule festive themes for Diwali, Christmas, New Year, Holi, and coastal seasons.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <div className="flex items-center gap-2 rounded-2xl bg-emerald-500/10 border border-emerald-500/25 px-3 py-1.5 text-xs font-bold text-emerald-800">
            <span className="h-2 w-2 rounded-full bg-emerald-500 animate-pulse" />
            <span>Live: {activeThemeItem.name}</span>
          </div>

          <button
            type="button"
            onClick={handleResetToDefault}
            className="canva-btn-outline-camel flex items-center gap-1.5 text-xs py-2 px-3.5"
            title="Reset live website back to original Default branding"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            <span>Reset to Default</span>
          </button>

          <button
            type="button"
            onClick={() => handleDuplicateTheme(activeThemeItem)}
            className="canva-btn-camel flex items-center gap-1.5 text-xs py-2 px-4 shadow-sm"
          >
            <Plus className="h-3.5 w-3.5" />
            <span>Create Custom Theme</span>
          </button>
        </div>
      </div>

      {/* 2. Automated Scheduling Card */}
      <div className="glass-card rounded-[28px] border border-eden-line/70 p-6 bg-eden-inset/80 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-eden-line/40 pb-4">
          <div className="flex items-center gap-2.5">
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#042E09] text-[#B28051]">
              <Clock className="h-4 w-4" />
            </span>
            <div>
              <h2 className="font-serif text-lg font-bold text-eden-ink">
                Automated Festival Scheduling
              </h2>
              <p className="text-xs text-eden-muted">
                Schedule a festive theme to activate and revert automatically (Asia/Kolkata IST).
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <span
              className={`rounded-full px-3 py-1 text-xs font-bold ${
                activeSchedule
                  ? "bg-amber-500/20 text-amber-900 dark:text-amber-200 border border-amber-500/30"
                  : scheduleData.manualOverride
                  ? "bg-gray-200/80 dark:bg-gray-800 text-gray-700 dark:text-gray-300"
                  : "bg-blue-500/15 text-blue-800 dark:text-blue-300"
              }`}
            >
              {activeSchedule
                ? "⚡ Schedule Currently Active in IST"
                : scheduleData.manualOverride
                ? "Manual Override Enabled"
                : "Schedule Set (Inactive)"}
            </span>
          </div>
        </div>

        <form onSubmit={handleSaveSchedule} className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4 items-end">
          <div>
            <label className="block text-[11px] font-bold uppercase tracking-wider text-eden-soft mb-1">
              Select Scheduled Theme
            </label>
            <select
              value={scheduleData.scheduledThemeId}
              onChange={(e) =>
                setScheduleData({ ...scheduleData, scheduledThemeId: e.target.value })
              }
              className="w-full rounded-xl border border-eden-line bg-eden-input px-3 py-2 text-xs font-bold text-eden-ink focus:outline-none focus:ring-1 focus:ring-[#B28051]"
            >
              {themesList.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.name} ({t.category})
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-[11px] font-bold uppercase tracking-wider text-eden-soft mb-1">
              Start Date & Time (IST)
            </label>
            <input
              type="datetime-local"
              value={scheduleData.scheduleStartDate}
              onChange={(e) =>
                setScheduleData({ ...scheduleData, scheduleStartDate: e.target.value })
              }
              className="w-full rounded-xl border border-eden-line bg-eden-input px-3 py-2 text-xs text-eden-ink focus:outline-none focus:ring-1 focus:ring-[#B28051]"
            />
          </div>

          <div>
            <label className="block text-[11px] font-bold uppercase tracking-wider text-eden-soft mb-1">
              End Date & Time (IST)
            </label>
            <input
              type="datetime-local"
              value={scheduleData.scheduleEndDate}
              onChange={(e) =>
                setScheduleData({ ...scheduleData, scheduleEndDate: e.target.value })
              }
              className="w-full rounded-xl border border-eden-line bg-eden-input px-3 py-2 text-xs text-eden-ink focus:outline-none focus:ring-1 focus:ring-[#B28051]"
            />
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() =>
                setScheduleData({
                  ...scheduleData,
                  manualOverride: !scheduleData.manualOverride,
                })
              }
              className={`flex-1 rounded-xl py-2 px-3 text-xs font-bold border transition ${
                scheduleData.manualOverride
                  ? "bg-amber-500/10 border-amber-500/30 text-amber-800"
                  : "bg-emerald-500/10 border-emerald-500/30 text-emerald-800"
              }`}
              title="When override is on, active theme stays fixed regardless of date"
            >
              {scheduleData.manualOverride ? "Override: ON" : "Auto-Schedule: ON"}
            </button>

            <button
              type="submit"
              disabled={savingSchedule}
              className="canva-btn-camel flex items-center justify-center gap-1.5 text-xs py-2 px-4 whitespace-nowrap"
            >
              {savingSchedule ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Save className="h-3.5 w-3.5" />}
              <span>Save Schedule</span>
            </button>
          </div>
        </form>
      </div>

      {/* 2.5 Christmas Theme – Blue Winter Wonderland Manager */}
      <div className="glass-card rounded-[28px] border border-[#70A3D8]/40 p-6 sm:p-7 bg-gradient-to-br from-[#0B192C]/95 via-[#0E233D]/95 to-[#081525]/95 text-white shadow-xl relative overflow-hidden space-y-6">
        {/* Soft Ambient Ice Glow Backdrop */}
        <div className="absolute -top-24 -right-24 h-72 w-72 rounded-full bg-[#70A3D8]/15 blur-3xl pointer-events-none" />
        <div className="absolute -bottom-24 -left-24 h-72 w-72 rounded-full bg-[#C5A059]/10 blur-3xl pointer-events-none" />

        {/* Header with Title, Status & 1-Click Activate/Deactivate */}
        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-white/10 pb-5 relative z-10">
          <div className="flex items-center gap-3">
            <span className="flex h-11 w-11 items-center justify-center rounded-2xl bg-gradient-to-br from-[#1E3E62] to-[#0B192C] border border-[#70A3D8]/40 text-[#93C5FD] shadow-md">
              <Snowflake className="h-5 w-5" />
            </span>
            <div>
              <div className="flex items-center gap-2">
                <h2 className="font-serif text-xl sm:text-2xl font-bold text-white tracking-wide">
                  Christmas – Blue Winter Wonderland
                </h2>
                <span
                  className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider ${
                    isChristmasActive
                      ? "bg-emerald-500/20 text-emerald-300 border border-emerald-500/40"
                      : "bg-white/10 text-slate-300 border border-white/15"
                  }`}
                >
                  <span
                    className={`h-1.5 w-1.5 rounded-full ${
                      isChristmasActive ? "bg-emerald-400 animate-pulse" : "bg-slate-400"
                    }`}
                  />
                  <span>{isChristmasActive ? "Active on Live Website" : "Inactive (Normal Theme Active)"}</span>
                </span>
              </div>
              <p className="text-xs text-slate-300 mt-0.5">
                Magical coastal winter evening with falling snow, delicate silver stars, and floating coastal decorations.
              </p>
            </div>
          </div>

          {/* Quick Activate / Deactivate Action & Animation Preview Toggle */}
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() =>
                setPreviewTheme({
                  ...christmasThemeItem,
                  decorations: {
                    ...christmasThemeItem.decorations,
                    snowfallEnabled: christmasSettings.snowfallEnabled,
                    snowfallIntensity: christmasSettings.snowfallIntensity,
                    stickersEnabled: christmasSettings.stickersEnabled,
                    stickerIntensity: christmasSettings.stickerIntensity,
                  },
                })
              }
              className="flex items-center gap-1.5 text-xs py-2 px-3.5 rounded-xl border border-white/20 bg-white/10 text-slate-200 hover:bg-white/15 hover:text-white font-bold transition shadow-sm"
              title="Preview complete website layout before activating"
            >
              <Eye className="h-3.5 w-3.5 text-[#93C5FD]" />
              <span>Preview Theme</span>
            </button>

            <button
              type="button"
              onClick={() => setShowChristmasAnimationPreview(!showChristmasAnimationPreview)}
              className={`flex items-center gap-1.5 text-xs py-2 px-3.5 rounded-xl border font-bold transition shadow-sm ${
                showChristmasAnimationPreview
                  ? "bg-[#70A3D8]/25 border-[#70A3D8] text-white"
                  : "bg-white/10 border-white/20 text-slate-200 hover:bg-white/15 hover:text-white"
              }`}
            >
              <Sparkles className="h-3.5 w-3.5" />
              <span>{showChristmasAnimationPreview ? "Hide Animation Stage" : "Animation Stage"}</span>
            </button>

            <button
              type="button"
              onClick={() => handleActivateTheme(isChristmasActive ? "default" : "christmas")}
              disabled={activatingId === "christmas" || activatingId === "default"}
              className={`flex items-center gap-1.5 text-xs py-2 px-4 rounded-xl font-bold transition shadow-md ${
                isChristmasActive
                  ? "bg-rose-500/20 hover:bg-rose-500/30 text-rose-200 border border-rose-500/40"
                  : "bg-gradient-to-r from-[#C5A059] to-[#DFBA73] hover:from-[#DFBA73] hover:to-[#C5A059] text-[#0B1320]"
              }`}
            >
              {activatingId === "christmas" || activatingId === "default" ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : isChristmasActive ? (
                <>
                  <RotateCcw className="h-3.5 w-3.5" />
                  <span>Deactivate (Return to Default)</span>
                </>
              ) : (
                <>
                  <Zap className="h-3.5 w-3.5" />
                  <span>Activate Christmas Theme (Go Live)</span>
                </>
              )}
            </button>
          </div>
        </div>

        {/* Live Animation Preview Window (Toggleable) */}
        {showChristmasAnimationPreview && (
          <div className="relative rounded-2xl border border-[#70A3D8]/50 bg-[#071324] p-6 overflow-hidden min-h-[220px] shadow-inner transition-all duration-300">
            {/* Interactive Snowfall & Floating Stickers Preview Component */}
            <ChristmasWinterWonderland
              snowfallEnabled={christmasSettings.snowfallEnabled}
              snowfallIntensity={christmasSettings.snowfallIntensity}
              stickersEnabled={christmasSettings.stickersEnabled}
              stickerIntensity={christmasSettings.stickerIntensity}
              isInteractivePreview
            />

            {/* Simulated Content in Preview Stage to verify that decorations never block content */}
            <div className="relative z-10 max-w-lg mx-auto text-center space-y-2 py-4 pointer-events-none">
              <span className="text-[10px] font-bold uppercase tracking-[0.2em] text-[#C5A059] block">
                The Eden Beach Home Stay • Live Effect Preview
              </span>
              <h3 className="font-serif text-2xl font-bold text-white drop-shadow">
                Blue Winter Wonderland by the Arabian Sea
              </h3>
              <p className="text-xs text-slate-300 max-w-sm mx-auto leading-relaxed">
                Notice how the realistic snow drifts smoothly and the luxury silver decorations float weightlessly without covering text or booking buttons.
              </p>
              <div className="pt-2 flex justify-center gap-2">
                <span className="inline-block py-1.5 px-4 rounded-lg bg-[#C5A059] text-[#0B1320] text-xs font-bold shadow-md">
                  Check Dates / Enquire
                </span>
                <span className="inline-block py-1.5 px-4 rounded-lg bg-white/10 text-white text-xs font-bold border border-white/20">
                  Explore Beach Room
                </span>
              </div>
            </div>
          </div>
        )}

        {/* Owner Controls Grid: Snowfall & Stickers */}
        <div className="grid gap-5 sm:grid-cols-2 relative z-10">
          {/* 1. Snowfall Controls */}
          <div className="rounded-2xl border border-white/15 bg-white/5 p-4 sm:p-5 space-y-3.5 backdrop-blur-sm">
            <div className="flex items-center justify-between border-b border-white/10 pb-2.5">
              <label className="text-xs font-bold uppercase tracking-wider text-white flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={christmasSettings.snowfallEnabled}
                  onChange={(e) =>
                    setChristmasSettings((prev) => ({
                      ...prev,
                      snowfallEnabled: e.target.checked,
                    }))
                  }
                  className="h-4 w-4 rounded text-[#70A3D8] cursor-pointer"
                />
                <span>1. Continuous Falling Snow</span>
              </label>
              <span
                className={`text-[11px] font-bold px-2 py-0.5 rounded-full ${
                  christmasSettings.snowfallEnabled
                    ? "bg-emerald-500/20 text-emerald-300"
                    : "bg-white/10 text-slate-400"
                }`}
              >
                {christmasSettings.snowfallEnabled ? "Enabled" : "Disabled"}
              </span>
            </div>

            <div>
              <label className="block text-[10px] font-bold uppercase tracking-wider text-slate-300 mb-1.5">
                Snowfall Intensity
              </label>
              <div className="grid grid-cols-3 gap-2">
                {(["light", "medium", "heavy"] as const).map((level) => (
                  <button
                    key={level}
                    type="button"
                    onClick={() =>
                      setChristmasSettings((prev) => ({
                        ...prev,
                        snowfallIntensity: level,
                      }))
                    }
                    className={`py-2 px-3 rounded-xl text-xs font-bold capitalize transition border ${
                      christmasSettings.snowfallIntensity === level
                        ? "bg-[#70A3D8] text-[#071324] border-[#93C5FD] shadow-md"
                        : "bg-white/5 border-white/10 text-slate-300 hover:bg-white/10 hover:text-white"
                    }`}
                  >
                    {level}
                  </button>
                ))}
              </div>
              <span className="text-[10px] text-slate-400 mt-1 block">
                {christmasSettings.snowfallIntensity === "light" && "Gentle, airy coastal snowfall (low density)."}
                {christmasSettings.snowfallIntensity === "medium" && "Balanced, realistic snowfall with gentle horizontal drift."}
                {christmasSettings.snowfallIntensity === "heavy" && "Rich, magical winter blizzard with multi-tier depth."}
              </span>
            </div>
          </div>

          {/* 2. Floating Stickers Controls */}
          <div className="rounded-2xl border border-white/15 bg-white/5 p-4 sm:p-5 space-y-3.5 backdrop-blur-sm">
            <div className="flex items-center justify-between border-b border-white/10 pb-2.5">
              <label className="text-xs font-bold uppercase tracking-wider text-white flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={christmasSettings.stickersEnabled}
                  onChange={(e) =>
                    setChristmasSettings((prev) => ({
                      ...prev,
                      stickersEnabled: e.target.checked,
                    }))
                  }
                  className="h-4 w-4 rounded text-[#70A3D8] cursor-pointer"
                />
                <span>2. Floating Christmas Stickers</span>
              </label>
              <span
                className={`text-[11px] font-bold px-2 py-0.5 rounded-full ${
                  christmasSettings.stickersEnabled
                    ? "bg-emerald-500/20 text-emerald-300"
                    : "bg-white/10 text-slate-400"
                }`}
              >
                {christmasSettings.stickersEnabled ? "Enabled" : "Disabled"}
              </span>
            </div>

            <div>
              <label className="block text-[10px] font-bold uppercase tracking-wider text-slate-300 mb-1.5">
                Sticker Intensity & Placement
              </label>
              <div className="grid grid-cols-2 gap-2">
                {(["minimal", "normal"] as const).map((density) => (
                  <button
                    key={density}
                    type="button"
                    onClick={() =>
                      setChristmasSettings((prev) => ({
                        ...prev,
                        stickerIntensity: density,
                      }))
                    }
                    className={`py-2 px-3 rounded-xl text-xs font-bold capitalize transition border ${
                      christmasSettings.stickerIntensity === density
                        ? "bg-[#70A3D8] text-[#071324] border-[#93C5FD] shadow-md"
                        : "bg-white/5 border-white/10 text-slate-300 hover:bg-white/10 hover:text-white"
                    }`}
                  >
                    {density}
                  </button>
                ))}
              </div>
              <span className="text-[10px] text-slate-400 mt-1 block">
                {christmasSettings.stickerIntensity === "minimal"
                  ? "4 subtle perimeter accents (ornament, star, tree, snowflake) + glints."
                  : "Full luxury collection (ornament, 2 snowflakes, 2 stars, gift box, tree, sparkles)."}
              </span>
            </div>
          </div>
        </div>

        {/* Footer: Persistent Save Button */}
        <div className="flex flex-wrap items-center justify-between gap-3 pt-3 border-t border-white/10 relative z-10">
          <span className="text-[11px] text-slate-300 flex items-center gap-1.5">
            <Sparkles className="h-3.5 w-3.5 text-[#C5A059]" />
            <span>Settings apply to live website immediately when Christmas theme is active.</span>
          </span>

          <button
            type="button"
            onClick={handleSaveChristmasSettings}
            disabled={savingChristmas}
            className="canva-btn-camel py-2 px-6 text-xs flex items-center gap-1.5 shadow-md font-bold"
          >
            {savingChristmas ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <Save className="h-3.5 w-3.5" />
            )}
            <span>Save Christmas Settings Persistently</span>
          </button>
        </div>
      </div>

      {/* 3. Theme Presets Grid */}
      <div className="space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="font-serif text-xl sm:text-2xl font-bold text-eden-ink">
            Theme Presets & Custom Themes
          </h2>
          <span className="text-xs text-eden-muted">
            Click &ldquo;Live Preview&rdquo; to test on desktop or mobile before activating.
          </span>
        </div>

        <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
          {themesList.map((theme) => {
            const isActive = theme.id === settings.activeThemeId;
            const isActivating = activatingId === theme.id;
            const c = theme.colors;

            return (
              <div
                key={theme.id}
                className={`group glass-card rounded-[26px] p-5 border flex flex-col justify-between transition-all duration-300 relative ${
                  isActive
                    ? "border-emerald-500/70 shadow-lg ring-2 ring-emerald-500/20 bg-eden-surface"
                    : "border-eden-line/70 hover:border-canva-camel/50 bg-eden-inset/50 hover:bg-eden-surface"
                }`}
              >
                {/* Active Live Indicator Badge */}
                {isActive && (
                  <div className="absolute -top-3 left-5 inline-flex items-center gap-1 rounded-full bg-emerald-600 px-3 py-0.5 text-[10px] font-bold uppercase tracking-wider text-white shadow-md">
                    <Check className="h-3 w-3" />
                    <span>Active on Live Site</span>
                  </div>
                )}

                <div className="space-y-4">
                  {/* Category & Custom badge */}
                  <div className="flex items-center justify-between pt-1">
                    <span className="text-[10px] font-bold uppercase tracking-widest text-[#B28051]">
                      {theme.category}
                    </span>
                    {theme.isCustom && (
                      <span className="rounded-full bg-purple-500/10 border border-purple-500/20 px-2 py-0.5 text-[10px] font-bold text-purple-700">
                        Custom
                      </span>
                    )}
                  </div>

                  {/* Title & Description */}
                  <div>
                    <h3 className="font-serif text-lg font-bold text-eden-ink leading-snug">
                      {theme.name}
                    </h3>
                    <p className="mt-1 text-xs text-eden-muted leading-relaxed line-clamp-2">
                      {theme.description}
                    </p>
                  </div>

                  {/* Color Swatches Palette */}
                  <div className="rounded-2xl border border-eden-line/40 p-2.5 bg-eden-inset/40 space-y-2">
                    <div className="flex items-center gap-1.5">
                      <div
                        className="h-6 flex-1 rounded-lg shadow-inner"
                        style={{ backgroundColor: c.primary }}
                        title={`Primary: ${c.primary}`}
                      />
                      <div
                        className="h-6 flex-1 rounded-lg shadow-inner"
                        style={{ backgroundColor: c.secondary }}
                        title={`Secondary: ${c.secondary}`}
                      />
                      <div
                        className="h-6 flex-1 rounded-lg shadow-inner"
                        style={{ backgroundColor: c.accent }}
                        title={`Accent: ${c.accent}`}
                      />
                      <div
                        className="h-6 flex-1 rounded-lg border border-black/10 shadow-inner"
                        style={{ backgroundColor: c.background }}
                        title={`Background: ${c.background}`}
                      />
                      <div
                        className="h-6 flex-1 rounded-lg border border-black/10 shadow-inner"
                        style={{ backgroundColor: c.surface }}
                        title={`Surface: ${c.surface}`}
                      />
                    </div>
                    <div className="flex items-center justify-between text-[10px] text-eden-soft font-mono">
                      <span>{c.primary}</span>
                      <span>{c.accent}</span>
                      <span>{c.background}</span>
                    </div>
                  </div>

                  {/* Festival Decoration Pill */}
                  {theme.decorations.enabled && (
                    <div className="inline-flex items-center gap-1 rounded-full bg-amber-500/15 border border-amber-500/25 px-2.5 py-0.5 text-[10px] font-bold text-amber-800">
                      <Sparkles className="h-3 w-3" />
                      <span className="capitalize">{theme.decorations.type.replace("-", " ")}</span>
                    </div>
                  )}
                </div>

                {/* Card Actions */}
                <div className="mt-5 pt-3 border-t border-eden-line/50 space-y-2">
                  <div className="flex items-center gap-2">
                    {/* Live Preview Button */}
                    <button
                      type="button"
                      onClick={() => setPreviewTheme(theme)}
                      className="flex-1 canva-btn-outline-camel py-1.5 px-2.5 text-xs flex items-center justify-center gap-1"
                      title="Preview this theme on desktop & mobile"
                    >
                      <Eye className="h-3.5 w-3.5" />
                      <span>Preview</span>
                    </button>

                    {/* Activate Button */}
                    <button
                      type="button"
                      onClick={() => handleActivateTheme(theme.id)}
                      disabled={isActive || isActivating}
                      className={`flex-1 py-1.5 px-2.5 text-xs font-bold rounded flex items-center justify-center gap-1 transition ${
                        isActive
                          ? "bg-emerald-500/15 text-emerald-800 border border-emerald-500/30 cursor-default"
                          : "canva-btn-camel"
                      }`}
                    >
                      {isActivating ? (
                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      ) : isActive ? (
                        <>
                          <Check className="h-3.5 w-3.5" />
                          <span>Active</span>
                        </>
                      ) : (
                        <>
                          <Zap className="h-3.5 w-3.5" />
                          <span>Activate</span>
                        </>
                      )}
                    </button>
                  </div>

                  {/* Secondary actions: Edit, Duplicate, Delete */}
                  <div className="flex items-center justify-between pt-1 text-xs text-eden-soft">
                    <button
                      type="button"
                      onClick={() => setEditingTheme(theme)}
                      className="inline-flex items-center gap-1 hover:text-eden-ink transition"
                    >
                      <Edit3 className="h-3 w-3" />
                      <span>{theme.isCustom ? "Edit" : "Customize"}</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => handleDuplicateTheme(theme)}
                      className="inline-flex items-center gap-1 hover:text-eden-ink transition"
                    >
                      <Copy className="h-3 w-3" />
                      <span>Duplicate</span>
                    </button>

                    {theme.isCustom && !isActive && (
                      <button
                        type="button"
                        onClick={() => handleDeleteTheme(theme.id)}
                        className="inline-flex items-center gap-1 text-rose-500 hover:text-rose-700 transition"
                      >
                        <Trash2 className="h-3 w-3" />
                        <span>Delete</span>
                      </button>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* 4. Live Preview Modal (Desktop & Mobile Simulation) */}
      {previewTheme && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-sm animate-fade-in"
        >
          <div className="flex flex-col h-[92vh] w-full max-w-5xl rounded-[32px] bg-eden-bg border border-eden-line shadow-2xl overflow-hidden">
            {/* Modal Header */}
            <div className="flex items-center justify-between border-b border-eden-line/60 bg-eden-surface p-4 sm:px-6">
              <div className="flex items-center gap-3">
                <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#042E09] text-[#B28051]">
                  <Eye className="h-4 w-4" />
                </span>
                <div>
                  <h3 className="font-serif text-lg font-bold text-eden-ink">
                    Live Preview: {previewTheme.name}
                  </h3>
                  <p className="text-xs text-eden-muted">
                    Testing appearance without affecting public visitors.
                  </p>
                </div>
              </div>

              {/* Viewport switchers */}
              <div className="flex items-center gap-2">
                <div className="flex items-center rounded-xl bg-eden-inset p-1 border border-eden-line/50">
                  <button
                    type="button"
                    onClick={() => setPreviewViewport("desktop")}
                    className={`flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-bold transition ${
                      previewViewport === "desktop"
                        ? "bg-eden-surface text-eden-ink shadow-sm"
                        : "text-eden-muted hover:text-eden-ink"
                    }`}
                  >
                    <Laptop className="h-3.5 w-3.5" />
                    <span className="hidden sm:inline">Desktop</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setPreviewViewport("mobile")}
                    className={`flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-bold transition ${
                      previewViewport === "mobile"
                        ? "bg-eden-surface text-eden-ink shadow-sm"
                        : "text-eden-muted hover:text-eden-ink"
                    }`}
                  >
                    <Smartphone className="h-3.5 w-3.5" />
                    <span className="hidden sm:inline">Mobile</span>
                  </button>
                </div>

                <button
                  type="button"
                  onClick={() => {
                    handleActivateTheme(previewTheme.id);
                    setPreviewTheme(null);
                  }}
                  className="canva-btn-camel py-2 px-4 text-xs flex items-center gap-1.5"
                >
                  <Zap className="h-3.5 w-3.5" />
                  <span>Activate & Publish</span>
                </button>

                <button
                  type="button"
                  onClick={() => setPreviewTheme(null)}
                  className="p-2 text-eden-muted hover:text-eden-ink rounded-full hover:bg-black/5"
                  aria-label="Close preview"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>
            </div>

            {/* Preview Viewport Canvas */}
            <div className="flex-1 overflow-y-auto p-4 sm:p-8 bg-slate-200/60 dark:bg-black/40 flex justify-center items-start">
              <div
                style={
                  {
                    "--canva-forest": previewTheme.colors.primary,
                    "--canva-olive": previewTheme.colors.secondary,
                    "--canva-camel": previewTheme.colors.accent,
                    "--canva-camel-hover": previewTheme.colors.accentHover,
                    "--eden-bg": previewTheme.colors.background,
                    "--eden-surface": previewTheme.colors.surface,
                    "--eden-inset": previewTheme.colors.surfaceElevated || "#F2ECE2",
                    "--eden-ink": previewTheme.colors.text,
                    "--eden-muted": previewTheme.colors.mutedText,
                    "--eden-btn": previewTheme.colors.buttonBg,
                    "--eden-btn-hover": previewTheme.colors.buttonHoverBg,
                    "--eden-btn-text": previewTheme.colors.buttonText,
                    "--eden-border": previewTheme.colors.borderColor,
                    background:
                      previewTheme.id === "christmas"
                        ? "radial-gradient(circle at 18% 12%, rgba(112, 163, 216, 0.18) 0%, transparent 45%), radial-gradient(circle at 82% 65%, rgba(30, 62, 98, 0.10) 0%, transparent 50%), radial-gradient(circle at 50% 92%, rgba(197, 160, 89, 0.08) 0%, transparent 40%), #F2F7FC"
                        : previewTheme.colors.background,
                    color: previewTheme.colors.text,
                  } as React.CSSProperties
                }
                className={`transition-all duration-300 shadow-2xl overflow-hidden rounded-[28px] border border-black/10 relative ${
                  previewViewport === "mobile"
                    ? "w-[375px] min-h-[640px] my-4 rounded-[40px] ring-8 ring-black/80"
                    : "w-full max-w-4xl"
                }`}
              >
                {/* Christmas Winter Wonderland Live Animation inside Preview Viewport */}
                {(previewTheme.id === "christmas" || previewTheme.decorations?.type === "christmas-pine") && (
                  <ChristmasWinterWonderland
                    snowfallEnabled={previewTheme.decorations?.snowfallEnabled ?? true}
                    snowfallIntensity={previewTheme.decorations?.snowfallIntensity ?? "medium"}
                    stickersEnabled={previewTheme.decorations?.stickersEnabled ?? true}
                    stickerIntensity={previewTheme.decorations?.stickerIntensity ?? "normal"}
                    isInteractivePreview
                  />
                )}
                {/* Simulated Festive Announcement */}
                {previewTheme.decorations.enabled && previewTheme.decorations.festiveGreeting && (
                  <div
                    style={{
                      backgroundColor: previewTheme.colors.primary,
                      color: isLightHexColor(previewTheme.colors.primary) ? "#0B1320" : "#FAF7F2",
                      borderBottom: `1px solid ${previewTheme.colors.accent}40`,
                    }}
                    className="py-1.5 px-4 text-center text-xs font-serif"
                  >
                    ✨ {previewTheme.decorations.festiveGreeting}
                  </div>
                )}

                {/* Simulated Header */}
                <div
                  style={{
                    backgroundColor: previewTheme.colors.surface,
                    borderBottom: `1px solid ${previewTheme.colors.borderColor}`,
                  }}
                  className="px-4 sm:px-6 py-3 sm:py-4 flex items-center justify-between gap-2"
                >
                  <div className="flex items-center gap-2 min-w-0">
                    <span
                      style={{
                        backgroundColor: previewTheme.colors.primary,
                        color: previewTheme.colors.accent,
                      }}
                      className="h-7 w-7 sm:h-8 sm:w-8 rounded-xl flex items-center justify-center font-bold text-xs shrink-0"
                    >
                      E
                    </span>
                    <span className="font-serif font-bold text-xs sm:text-sm tracking-tight truncate">
                      The Eden Beach Home Stay
                    </span>
                  </div>
                  <button
                    type="button"
                    style={{
                      backgroundColor: previewTheme.colors.accent,
                      color: previewTheme.colors.buttonText || "#ffffff",
                      borderRadius: previewTheme.buttonStyle.buttonRadius || "4px",
                    }}
                    className="text-[10px] sm:text-[11px] font-bold uppercase tracking-wider px-2.5 sm:px-3.5 py-1.5 shadow-sm shrink-0"
                  >
                    Book Stay
                  </button>
                </div>

                {/* Simulated Hero */}
                <div
                  style={{
                    backgroundColor: previewTheme.colors.primary,
                    color: "#FAF7F2",
                  }}
                  className={`${previewViewport === "mobile" ? "p-5" : "p-8 sm:p-12"} relative overflow-hidden`}
                >
                  <span
                    style={{ color: previewTheme.colors.accent }}
                    className="text-[10px] font-bold uppercase tracking-[0.25em] block mb-2"
                  >
                    Beachfront Sanctuary • Bailur, Murudeshwar
                  </span>
                  <h1 className={`font-serif ${previewViewport === "mobile" ? "text-xl leading-snug" : "text-2xl sm:text-4xl leading-tight"} font-medium text-white max-w-lg`}>
                    Your Peaceful Beachfront Escape in Murdeshwar.
                  </h1>
                  <p className="mt-3 text-xs sm:text-sm text-white/80 max-w-md leading-relaxed">
                    Stay by the sea. Slow down. Make memories. One exclusive private room steps from Tudalli Beach.
                  </p>

                  <div className={`mt-6 flex ${previewViewport === "mobile" ? "flex-col" : "flex-wrap"} gap-2.5`}>
                    <button
                      type="button"
                      style={{
                        backgroundColor: previewTheme.colors.accent,
                        color: previewTheme.colors.buttonText || "#ffffff",
                        borderRadius: previewTheme.buttonStyle.buttonRadius || "4px",
                      }}
                      className={`text-xs font-bold uppercase tracking-wider px-4 py-2 shadow-md ${previewViewport === "mobile" ? "w-full text-center" : ""}`}
                    >
                      Explore Room
                    </button>
                    <button
                      type="button"
                      style={{
                        borderColor: "rgba(255,255,255,0.4)",
                        color: "#FFFFFF",
                        borderRadius: previewTheme.buttonStyle.buttonRadius || "4px",
                      }}
                      className={`border text-xs font-bold uppercase tracking-wider px-4 py-2 hover:bg-white/10 ${previewViewport === "mobile" ? "w-full text-center" : ""}`}
                    >
                      WhatsApp Enquiry
                    </button>
                  </div>
                </div>

                {/* Simulated Room Card */}
                <div className={`${previewViewport === "mobile" ? "p-4 space-y-3" : "p-6 sm:p-8 space-y-4"}`}>
                  <span
                    style={{ color: previewTheme.colors.accent }}
                    className="text-[10px] font-bold uppercase tracking-widest block"
                  >
                    Accommodation Showcase
                  </span>
                  <div
                    style={{
                      backgroundColor: previewTheme.colors.surface,
                      borderColor: previewTheme.colors.borderColor,
                    }}
                    className={`rounded-[24px] border shadow-sm ${
                      previewViewport === "mobile"
                        ? "p-4 flex flex-col gap-4 items-stretch"
                        : "p-5 flex flex-col sm:flex-row gap-5 items-center"
                    }`}
                  >
                    <div
                      style={{ backgroundColor: previewTheme.colors.secondary }}
                      className={`${
                        previewViewport === "mobile" ? "h-44 w-full" : "h-32 w-full sm:w-44"
                      } rounded-2xl flex items-center justify-center text-white/50 text-xs font-bold shrink-0`}
                    >
                      Beachfront Photo
                    </div>
                    <div className="space-y-2 flex-1 min-w-0">
                      <h4 className="font-serif text-base sm:text-lg font-bold leading-snug">
                        The Private Beachfront Sanctuary
                      </h4>
                      <p
                        style={{ color: previewTheme.colors.mutedText }}
                        className="text-xs leading-relaxed"
                      >
                        Reserved exclusively for your group with 1 Main Bed + Optional Extra Sleeping Arrangements, attached bath, AC & Wi-Fi.
                      </p>
                      <div className="pt-2 flex flex-wrap items-center justify-between gap-2 border-t border-black/5 dark:border-white/5">
                        <span
                          style={{ color: previewTheme.colors.accent }}
                          className="text-xs font-bold"
                        >
                          Price on enquiry
                        </span>
                        <button
                          type="button"
                          style={{
                            backgroundColor: previewTheme.colors.accent,
                            color: previewTheme.colors.buttonText || "#ffffff",
                            borderRadius: previewTheme.buttonStyle.buttonRadius || "4px",
                          }}
                          className="text-[11px] font-bold uppercase px-3.5 py-1.5 shadow-sm shrink-0"
                        >
                          Check Dates
                        </button>
                      </div>
                    </div>
                  </div>
                </div>

                {/* Simulated Footer */}
                <div
                  style={{
                    backgroundColor: previewTheme.colors.primary,
                    color: "#FAF7F2",
                    borderTop: `1px solid ${previewTheme.colors.secondary}`,
                  }}
                  className="p-6 text-center text-xs space-y-1"
                >
                  <p className="font-serif font-bold text-sm">
                    The Eden Beach Home Stay
                  </p>
                  <p className="text-white/60 text-[11px]">
                    Christiankeri, Bailur, Murudeshwar, Karnataka 581350
                  </p>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* 5. Custom Theme Editor Modal */}
      {editingTheme && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-sm animate-fade-in"
        >
          <div className="flex flex-col h-[92vh] w-full max-w-4xl rounded-[32px] bg-eden-surface border border-eden-line shadow-2xl overflow-hidden">
            {/* Modal Header */}
            <div className="flex items-center justify-between border-b border-eden-line/60 p-5 bg-eden-inset">
              <div className="flex items-center gap-3">
                <span className="flex h-10 w-10 items-center justify-center rounded-2xl bg-[#042E09] text-[#B28051]">
                  <Edit3 className="h-5 w-5" />
                </span>
                <div>
                  <h3 className="font-serif text-lg sm:text-xl font-bold text-eden-ink">
                    {editingTheme.isCustom ? "Edit Custom Theme" : "Customize Theme"}
                  </h3>
                  <p className="text-xs text-eden-muted">
                    Adjust colours, typography, buttons, and festival accents.
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={() => setEditingTheme(null)}
                className="p-2 text-eden-muted hover:text-eden-ink rounded-full hover:bg-black/5"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            {/* Modal Scrollable Body */}
            <div className="flex-1 overflow-y-auto p-6 sm:p-8 space-y-8">
              {/* Basic Details */}
              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label className="block text-[11px] font-bold uppercase tracking-wider text-eden-soft mb-1">
                    Theme Name
                  </label>
                  <input
                    type="text"
                    value={editingTheme.name}
                    onChange={(e) =>
                      setEditingTheme({ ...editingTheme, name: e.target.value })
                    }
                    className="w-full rounded-xl border border-eden-line bg-eden-input px-3.5 py-2 text-xs font-bold text-eden-ink shadow-inner focus:outline-none focus:ring-1 focus:ring-[#B28051]"
                  />
                </div>

                <div>
                  <label className="block text-[11px] font-bold uppercase tracking-wider text-eden-soft mb-1">
                    Category
                  </label>
                  <select
                    value={editingTheme.category}
                    onChange={(e) =>
                      setEditingTheme({
                        ...editingTheme,
                        category: e.target.value as PublicThemeItem["category"],
                      })
                    }
                    className="w-full rounded-xl border border-eden-line bg-eden-input px-3.5 py-2 text-xs text-eden-ink focus:outline-none focus:ring-1 focus:ring-[#B28051]"
                  >
                    <option value="preset">Preset</option>
                    <option value="festival">Festival</option>
                    <option value="season">Season</option>
                    <option value="custom">Custom</option>
                  </select>
                </div>

                <div className="sm:col-span-2">
                  <label className="block text-[11px] font-bold uppercase tracking-wider text-eden-soft mb-1">
                    Description
                  </label>
                  <input
                    type="text"
                    value={editingTheme.description}
                    onChange={(e) =>
                      setEditingTheme({ ...editingTheme, description: e.target.value })
                    }
                    className="w-full rounded-xl border border-eden-line bg-eden-input px-3.5 py-2 text-xs text-eden-ink shadow-inner focus:outline-none focus:ring-1 focus:ring-[#B28051]"
                  />
                </div>
              </div>

              {/* Palette Color Pickers */}
              <div className="space-y-4">
                <h4 className="font-serif text-base font-bold text-eden-ink border-b border-eden-line/60 pb-2">
                  Colour Palette Customizer
                </h4>

                <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                  {/* Primary Color */}
                  <div className="p-3 rounded-2xl border border-eden-line bg-eden-inset space-y-1.5">
                    <span className="text-[11px] font-bold text-eden-ink block">
                      Primary (Dominant Dark)
                    </span>
                    <div className="flex items-center gap-2">
                      <input
                        type="color"
                        value={editingTheme.colors.primary}
                        onChange={(e) =>
                          setEditingTheme({
                            ...editingTheme,
                            colors: { ...editingTheme.colors, primary: e.target.value },
                          })
                        }
                        className="h-8 w-10 cursor-pointer rounded border border-black/20"
                      />
                      <input
                        type="text"
                        value={editingTheme.colors.primary}
                        onChange={(e) =>
                          setEditingTheme({
                            ...editingTheme,
                            colors: { ...editingTheme.colors, primary: e.target.value },
                          })
                        }
                        className="w-full rounded-lg border border-eden-line bg-eden-input text-eden-ink px-2 py-1 text-xs font-mono"
                      />
                    </div>
                  </div>

                  {/* Secondary Color */}
                  <div className="p-3 rounded-2xl border border-eden-line bg-eden-inset space-y-1.5">
                    <span className="text-[11px] font-bold text-eden-ink block">
                      Secondary (Supporting Dark)
                    </span>
                    <div className="flex items-center gap-2">
                      <input
                        type="color"
                        value={editingTheme.colors.secondary}
                        onChange={(e) =>
                          setEditingTheme({
                            ...editingTheme,
                            colors: { ...editingTheme.colors, secondary: e.target.value },
                          })
                        }
                        className="h-8 w-10 cursor-pointer rounded border border-black/20"
                      />
                      <input
                        type="text"
                        value={editingTheme.colors.secondary}
                        onChange={(e) =>
                          setEditingTheme({
                            ...editingTheme,
                            colors: { ...editingTheme.colors, secondary: e.target.value },
                          })
                        }
                        className="w-full rounded-lg border border-eden-line bg-eden-input text-eden-ink px-2 py-1 text-xs font-mono"
                      />
                    </div>
                  </div>

                  {/* Accent Color */}
                  <div className="p-3 rounded-2xl border border-eden-line bg-eden-inset space-y-1.5">
                    <span className="text-[11px] font-bold text-eden-ink block">
                      Accent (Camel / Gold / Coral)
                    </span>
                    <div className="flex items-center gap-2">
                      <input
                        type="color"
                        value={editingTheme.colors.accent}
                        onChange={(e) =>
                          setEditingTheme({
                            ...editingTheme,
                            colors: {
                              ...editingTheme.colors,
                              accent: e.target.value,
                              buttonBg: e.target.value,
                            },
                          })
                        }
                        className="h-8 w-10 cursor-pointer rounded border border-black/20"
                      />
                      <input
                        type="text"
                        value={editingTheme.colors.accent}
                        onChange={(e) =>
                          setEditingTheme({
                            ...editingTheme,
                            colors: { ...editingTheme.colors, accent: e.target.value },
                          })
                        }
                        className="w-full rounded-lg border border-eden-line bg-eden-input text-eden-ink px-2 py-1 text-xs font-mono"
                      />
                    </div>
                  </div>

                  {/* Background Color */}
                  <div className="p-3 rounded-2xl border border-eden-line bg-eden-inset space-y-1.5">
                    <span className="text-[11px] font-bold text-eden-ink block">
                      Page Background
                    </span>
                    <div className="flex items-center gap-2">
                      <input
                        type="color"
                        value={editingTheme.colors.background}
                        onChange={(e) =>
                          setEditingTheme({
                            ...editingTheme,
                            colors: { ...editingTheme.colors, background: e.target.value },
                          })
                        }
                        className="h-8 w-10 cursor-pointer rounded border border-black/20"
                      />
                      <input
                        type="text"
                        value={editingTheme.colors.background}
                        onChange={(e) =>
                          setEditingTheme({
                            ...editingTheme,
                            colors: { ...editingTheme.colors, background: e.target.value },
                          })
                        }
                        className="w-full rounded-lg border border-eden-line bg-eden-input text-eden-ink px-2 py-1 text-xs font-mono"
                      />
                    </div>
                  </div>

                  {/* Surface / Card Color */}
                  <div className="p-3 rounded-2xl border border-eden-line bg-eden-inset space-y-1.5">
                    <span className="text-[11px] font-bold text-eden-ink block">
                      Card / Surface Color
                    </span>
                    <div className="flex items-center gap-2">
                      <input
                        type="color"
                        value={editingTheme.colors.surface}
                        onChange={(e) =>
                          setEditingTheme({
                            ...editingTheme,
                            colors: { ...editingTheme.colors, surface: e.target.value },
                          })
                        }
                        className="h-8 w-10 cursor-pointer rounded border border-black/20"
                      />
                      <input
                        type="text"
                        value={editingTheme.colors.surface}
                        onChange={(e) =>
                          setEditingTheme({
                            ...editingTheme,
                            colors: { ...editingTheme.colors, surface: e.target.value },
                          })
                        }
                        className="w-full rounded-lg border border-eden-line bg-eden-input text-eden-ink px-2 py-1 text-xs font-mono"
                      />
                    </div>
                  </div>

                  {/* Text Color */}
                  <div className="p-3 rounded-2xl border border-eden-line bg-eden-inset space-y-1.5">
                    <span className="text-[11px] font-bold text-eden-ink block">
                      Ink / Text Color
                    </span>
                    <div className="flex items-center gap-2">
                      <input
                        type="color"
                        value={editingTheme.colors.text}
                        onChange={(e) =>
                          setEditingTheme({
                            ...editingTheme,
                            colors: { ...editingTheme.colors, text: e.target.value },
                          })
                        }
                        className="h-8 w-10 cursor-pointer rounded border border-black/20"
                      />
                      <input
                        type="text"
                        value={editingTheme.colors.text}
                        onChange={(e) =>
                          setEditingTheme({
                            ...editingTheme,
                            colors: { ...editingTheme.colors, text: e.target.value },
                          })
                        }
                        className="w-full rounded-lg border border-eden-line bg-eden-input text-eden-ink px-2 py-1 text-xs font-mono"
                      />
                    </div>
                  </div>
                </div>
              </div>

              {/* Button & Styling */}
              <div className="space-y-4">
                <h4 className="font-serif text-base font-bold text-eden-ink border-b border-eden-line/60 pb-2">
                  Button & Decoration Styles
                </h4>

                <div className="grid gap-4 sm:grid-cols-3">
                  <div>
                    <label className="block text-[11px] font-bold uppercase tracking-wider text-eden-soft mb-1">
                      Button Corner Radius
                    </label>
                    <select
                      value={editingTheme.buttonStyle.buttonRadius}
                      onChange={(e) =>
                        setEditingTheme({
                          ...editingTheme,
                          buttonStyle: {
                            ...editingTheme.buttonStyle,
                            buttonRadius: e.target.value as any,
                          },
                        })
                      }
                      className="w-full rounded-xl border border-eden-line bg-eden-input px-3.5 py-2 text-xs text-eden-ink focus:outline-none focus:ring-1 focus:ring-[#B28051]"
                    >
                      <option value="4px">Subtle Rounded (4px)</option>
                      <option value="8px">Modern Rounded (8px)</option>
                      <option value="12px">Smooth Rounded (12px)</option>
                      <option value="9999px">Pill (9999px)</option>
                    </select>
                  </div>

                  <div>
                    <label className="block text-[11px] font-bold uppercase tracking-wider text-eden-soft mb-1">
                      Festival Decoration Motif
                    </label>
                    <select
                      value={editingTheme.decorations.type}
                      onChange={(e) =>
                        setEditingTheme({
                          ...editingTheme,
                          decorations: {
                            ...editingTheme.decorations,
                            type: e.target.value as any,
                            enabled: e.target.value !== "none",
                          },
                        })
                      }
                      className="w-full rounded-xl border border-eden-line bg-eden-input px-3.5 py-2 text-xs text-eden-ink focus:outline-none focus:ring-1 focus:ring-[#B28051]"
                    >
                      <option value="none">None (Standard)</option>
                      <option value="diwali-diyas">Diwali Diyas & Glow</option>
                      <option value="christmas-pine">Christmas Pine & Star</option>
                      <option value="newyear-sparkles">New Year Sparkles</option>
                      <option value="holi-colours">Holi Pastel Gulal</option>
                      <option value="summer-waves">Summer Ocean Waves</option>
                      <option value="monsoon-raindrops">Monsoon Rain & Mist</option>
                      <option value="winter-warmth">Winter Hearth Warmth</option>
                    </select>
                  </div>

                  <div>
                    <label className="block text-[11px] font-bold uppercase tracking-wider text-eden-soft mb-1">
                      Festive Announcement Banner
                    </label>
                    <div className="flex items-center gap-2 pt-1.5">
                      <input
                        type="checkbox"
                        id="subtleBanner"
                        checked={editingTheme.decorations.subtleBanner}
                        onChange={(e) =>
                          setEditingTheme({
                            ...editingTheme,
                            decorations: {
                              ...editingTheme.decorations,
                              subtleBanner: e.target.checked,
                            },
                          })
                        }
                        className="h-4 w-4 rounded text-canva-camel cursor-pointer"
                      />
                      <label htmlFor="subtleBanner" className="text-xs font-semibold text-eden-ink cursor-pointer">
                        Display Top Festive Ribbon
                      </label>
                    </div>
                  </div>

                  <div className="col-span-full">
                    <label className="block text-[11px] font-bold uppercase tracking-wider text-eden-soft mb-1">
                      Festive Ribbon Greeting Message
                    </label>
                    <input
                      type="text"
                      value={editingTheme.decorations.festiveGreeting || ""}
                      onChange={(e) =>
                        setEditingTheme({
                          ...editingTheme,
                          decorations: {
                            ...editingTheme.decorations,
                            festiveGreeting: e.target.value,
                          },
                        })
                      }
                      placeholder="e.g. Shubh Deepavali • May the Divine Light Bring Joy & Peace by the Sea"
                      className="w-full rounded-xl border border-eden-line bg-eden-input px-3.5 py-2 text-xs text-eden-ink shadow-inner focus:outline-none focus:ring-1 focus:ring-[#B28051]"
                    />
                  </div>

                  {/* Christmas Winter Wonderland Controls inside Editor */}
                  {(editingTheme.decorations?.type === "christmas-pine" || editingTheme.id === "christmas") && (
                    <div className="col-span-full rounded-2xl bg-eden-inset p-4 border border-eden-line/60 space-y-4">
                      <div className="flex items-center gap-2">
                        <span className="text-base">❄️</span>
                        <h4 className="text-xs font-bold uppercase tracking-wider text-eden-ink">
                          Christmas Blue Winter Wonderland Settings
                        </h4>
                      </div>

                      <div className="grid gap-4 sm:grid-cols-2">
                        {/* Snowfall Controls */}
                        <div className="space-y-2 rounded-xl bg-eden-surface p-3 border border-eden-line/40">
                          <div className="flex items-center justify-between">
                            <label className="text-xs font-semibold text-eden-ink flex items-center gap-1.5 cursor-pointer">
                              <input
                                type="checkbox"
                                checked={editingTheme.decorations.snowfallEnabled ?? true}
                                onChange={(e) =>
                                  setEditingTheme({
                                    ...editingTheme,
                                    decorations: {
                                      ...editingTheme.decorations,
                                      snowfallEnabled: e.target.checked,
                                    },
                                  })
                                }
                                className="h-4 w-4 rounded text-canva-camel cursor-pointer"
                              />
                              <span>Continuous Falling Snow</span>
                            </label>
                            <span className="text-[10px] text-eden-muted">
                              {editingTheme.decorations.snowfallEnabled ?? true ? "Enabled" : "Disabled"}
                            </span>
                          </div>

                          <div>
                            <label className="block text-[10px] font-bold uppercase tracking-wider text-eden-soft mb-1">
                              Snowfall Intensity
                            </label>
                            <div className="grid grid-cols-3 gap-1.5">
                              {(["light", "medium", "heavy"] as const).map((lvl) => (
                                <button
                                  key={lvl}
                                  type="button"
                                  onClick={() =>
                                    setEditingTheme({
                                      ...editingTheme,
                                      decorations: {
                                        ...editingTheme.decorations,
                                        snowfallIntensity: lvl,
                                      },
                                    })
                                  }
                                  className={`rounded-lg py-1 px-2 text-[11px] font-bold capitalize transition ${
                                    (editingTheme.decorations.snowfallIntensity ?? "medium") === lvl
                                      ? "bg-[#1E3E62] text-white shadow-sm"
                                      : "bg-eden-inset text-eden-muted hover:text-eden-ink"
                                  }`}
                                >
                                  {lvl}
                                </button>
                              ))}
                            </div>
                          </div>
                        </div>

                        {/* Floating Stickers Controls */}
                        <div className="space-y-2 rounded-xl bg-eden-surface p-3 border border-eden-line/40">
                          <div className="flex items-center justify-between">
                            <label className="text-xs font-semibold text-eden-ink flex items-center gap-1.5 cursor-pointer">
                              <input
                                type="checkbox"
                                checked={editingTheme.decorations.stickersEnabled ?? true}
                                onChange={(e) =>
                                  setEditingTheme({
                                    ...editingTheme,
                                    decorations: {
                                      ...editingTheme.decorations,
                                      stickersEnabled: e.target.checked,
                                    },
                                  })
                                }
                                className="h-4 w-4 rounded text-canva-camel cursor-pointer"
                              />
                              <span>Floating Christmas Stickers</span>
                            </label>
                            <span className="text-[10px] text-eden-muted">
                              {editingTheme.decorations.stickersEnabled ?? true ? "Enabled" : "Disabled"}
                            </span>
                          </div>

                          <div>
                            <label className="block text-[10px] font-bold uppercase tracking-wider text-eden-soft mb-1">
                              Sticker Density
                            </label>
                            <div className="grid grid-cols-2 gap-1.5">
                              {(["minimal", "normal"] as const).map((density) => (
                                <button
                                  key={density}
                                  type="button"
                                  onClick={() =>
                                    setEditingTheme({
                                      ...editingTheme,
                                      decorations: {
                                        ...editingTheme.decorations,
                                        stickerIntensity: density,
                                      },
                                    })
                                  }
                                  className={`rounded-lg py-1 px-2 text-[11px] font-bold capitalize transition ${
                                    (editingTheme.decorations.stickerIntensity ?? "normal") === density
                                      ? "bg-[#1E3E62] text-white shadow-sm"
                                      : "bg-eden-inset text-eden-muted hover:text-eden-ink"
                                  }`}
                                >
                                  {density}
                                </button>
                              ))}
                            </div>
                          </div>
                        </div>
                      </div>
                    </div>
                  )}
                </div>
              </div>
            </div>

            {/* Modal Footer Actions */}
            <div className="flex items-center justify-between border-t border-eden-line/60 p-4 bg-eden-surface">
              <button
                type="button"
                onClick={() => setEditingTheme(null)}
                className="canva-btn-outline-camel py-2 px-4 text-xs"
              >
                Cancel
              </button>

              <button
                type="button"
                onClick={handleSaveCustomTheme}
                disabled={savingTheme}
                className="canva-btn-camel py-2 px-5 text-xs flex items-center gap-1.5 shadow-md"
              >
                {savingTheme ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
                <span>Save Theme Settings</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

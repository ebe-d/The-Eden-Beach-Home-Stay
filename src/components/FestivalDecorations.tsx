"use client";

import { useState } from "react";
import { Sparkles, X } from "lucide-react";
import type { ThemeDecorations } from "@/db/schema";
import { isLightHexColor } from "@/lib/theme-utils";
import { ChristmasWinterWonderland } from "./ChristmasWinterWonderland";

export function FestivalDecorations({
  decorations,
  primaryColor,
}: {
  decorations?: ThemeDecorations;
  primaryColor?: string;
}) {
  const [bannerDismissed, setBannerDismissed] = useState(false);

  if (!decorations || !decorations.enabled || decorations.type === "none") {
    return null;
  }

  const { type, subtleBanner, festiveGreeting } = decorations;
  const isLightPrimary = isLightHexColor(primaryColor);

  return (
    <>
      {/* 1. Optional Subtle Festive Banner (uses primary directly so light secondary colors cannot wash out text) */}
      {subtleBanner && festiveGreeting && !bannerDismissed && (
        <aside
          aria-label="Festive Announcement"
          className={`relative z-40 py-2 px-4 text-center border-b border-canva-camel/40 shadow-sm bg-canva-forest ${
            isLightPrimary
              ? "text-[#0B1320] dark:text-[#FAF7F2]"
              : "text-[#FAF7F2]"
          }`}
          style={
            isLightPrimary
              ? undefined
              : {
                  backgroundImage:
                    "linear-gradient(90deg, rgba(0, 0, 0, 0.22) 0%, rgba(255, 255, 255, 0.06) 50%, rgba(0, 0, 0, 0.22) 100%)",
                }
          }
        >
          <div className="mx-auto flex max-w-5xl items-center justify-between gap-3 text-xs sm:text-sm">
            <div className="flex-1 text-center font-serif tracking-wide">
              <span className="mr-2 inline-block font-sans text-xs">
                {type === "diwali-diyas" && "🪔"}
                {type === "christmas-pine" && "❄️"}
                {type === "newyear-sparkles" && "✨"}
                {type === "holi-colours" && "🎨"}
                {type === "summer-waves" && "🌊"}
                {type === "monsoon-raindrops" && "🌧️"}
                {type === "winter-warmth" && "🕯️"}
              </span>
              <span
                className={`font-semibold ${
                  isLightPrimary
                    ? "dark:drop-shadow-[0_1px_1px_rgba(0,0,0,0.25)]"
                    : "drop-shadow-[0_1px_1px_rgba(0,0,0,0.25)]"
                }`}
              >
                {festiveGreeting}
              </span>
            </div>
            <button
              type="button"
              onClick={() => setBannerDismissed(true)}
              className={`p-1 rounded-full transition ${
                isLightPrimary
                  ? "text-[#0B1320]/70 hover:text-[#0B1320] hover:bg-black/10 dark:text-[#FAF7F2]/80 dark:hover:text-white dark:hover:bg-white/10"
                  : "text-[#FAF7F2]/80 hover:text-white hover:bg-white/10"
              }`}
              aria-label="Dismiss banner"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        </aside>
      )}

      {/* 2. Tasteful Festival Accents (Non-intrusive, pointer-events-none) */}
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 z-30 overflow-hidden select-none"
      >
        {/* Diwali Diya Glow & Accents */}
        {type === "diwali-diyas" && (
          <>
            {/* Top right golden ambient aura */}
            <div className="absolute -top-24 -right-24 h-96 w-96 rounded-full bg-[#D49A3D]/10 blur-3xl animate-pulse-gentle" />
            {/* Bottom left warm candlelight glow */}
            <div className="absolute -bottom-24 -left-24 h-96 w-96 rounded-full bg-[#BA7F25]/10 blur-3xl" />
            {/* Subtle floating gold diya accent in top corner */}
            <div className="absolute top-20 right-6 opacity-30 sm:right-16 sm:opacity-40">
              <svg width="40" height="40" viewBox="0 0 40 40" fill="none" className="text-canva-camel">
                <path
                  d="M20 6C20 6 23 12 23 15C23 16.6569 21.6569 18 20 18C18.3431 18 17 16.6569 17 15C17 12 20 6 20 6Z"
                  fill="currentColor"
                />
                <path
                  d="M6 22C6 22 9 32 20 32C31 32 34 22 34 22C34 22 28 26 20 26C12 26 6 22 6 22Z"
                  fill="currentColor"
                />
              </svg>
            </div>
          </>
        )}

        {/* Christmas Blue Winter Wonderland: Falling Snow & Floating Winter Accents */}
        {type === "christmas-pine" && (
          <ChristmasWinterWonderland
            snowfallEnabled={decorations.snowfallEnabled ?? true}
            snowfallIntensity={decorations.snowfallIntensity ?? "medium"}
            stickersEnabled={decorations.stickersEnabled ?? true}
            stickerIntensity={decorations.stickerIntensity ?? "normal"}
          />
        )}

        {/* New Year Midnight Sparkle Accents */}
        {type === "newyear-sparkles" && (
          <>
            <div className="absolute -top-32 right-1/4 h-96 w-96 rounded-full bg-[#D4AF37]/10 blur-3xl" />
            <div className="absolute top-28 right-8 opacity-30 text-[#D4AF37] sm:right-20 sm:opacity-40">
              <Sparkles className="h-7 w-7" />
            </div>
          </>
        )}

        {/* Holi Pastel Colour Dust Accents */}
        {type === "holi-colours" && (
          <>
            <div className="absolute -top-20 -right-20 h-80 w-80 rounded-full bg-[#D96B43]/8 blur-3xl" />
            <div className="absolute -bottom-20 -left-20 h-80 w-80 rounded-full bg-[#7A9E77]/8 blur-3xl" />
          </>
        )}

        {/* Summer Ocean Wave Aura */}
        {type === "summer-waves" && (
          <div className="absolute -top-24 right-10 h-72 w-72 rounded-full bg-[#1E4E68]/8 blur-3xl" />
        )}

        {/* Monsoon Rain Mist Aura */}
        {type === "monsoon-raindrops" && (
          <div className="absolute inset-0 bg-gradient-to-b from-[#294336]/4 via-transparent to-[#0F261C]/5" />
        )}

        {/* Winter Hearth Warmth Aura */}
        {type === "winter-warmth" && (
          <div className="absolute -bottom-28 right-10 h-80 w-80 rounded-full bg-[#B8844F]/10 blur-3xl" />
        )}
      </div>
    </>
  );
}

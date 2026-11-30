"use client";

import React, { useMemo, useSyncExternalStore } from "react";
import type { SnowfallIntensity, StickerIntensity } from "@/db/schema";

const MOBILE_MEDIA_QUERY = "(max-width: 767px)";

function subscribeMobileViewport(onStoreChange: () => void) {
  const mediaQuery = window.matchMedia(MOBILE_MEDIA_QUERY);
  mediaQuery.addEventListener("change", onStoreChange);
  return () => mediaQuery.removeEventListener("change", onStoreChange);
}

const getMobileViewportSnapshot = () =>
  window.matchMedia(MOBILE_MEDIA_QUERY).matches;

const getMobileViewportServerSnapshot = () => false;

export interface ChristmasWinterWonderlandProps {
  snowfallEnabled?: boolean;
  snowfallIntensity?: SnowfallIntensity;
  stickersEnabled?: boolean;
  stickerIntensity?: StickerIntensity;
  isInteractivePreview?: boolean;
}

export function ChristmasWinterWonderland({
  snowfallEnabled = true,
  snowfallIntensity = "medium",
  stickersEnabled = true,
  stickerIntensity = "normal",
  isInteractivePreview = false,
}: ChristmasWinterWonderlandProps) {
  const isMobileViewport = useSyncExternalStore(
    subscribeMobileViewport,
    getMobileViewportSnapshot,
    getMobileViewportServerSnapshot
  );

  // Desktop keeps full snowfall counts; phones use a lightweight subset to stay smooth
  const desktopFlakeCount = useMemo(() => {
    switch (snowfallIntensity) {
      case "light":
        return isInteractivePreview ? 14 : 28;
      case "heavy":
        return isInteractivePreview ? 45 : 88;
      case "medium":
      default:
        return isInteractivePreview ? 26 : 52;
    }
  }, [snowfallIntensity, isInteractivePreview]);

  const mobileFlakeCount = useMemo(() => {
    switch (snowfallIntensity) {
      case "light":
        return isInteractivePreview ? 6 : 8;
      case "heavy":
        return isInteractivePreview ? 16 : 22;
      case "medium":
      default:
        return isInteractivePreview ? 10 : 14;
    }
  }, [snowfallIntensity, isInteractivePreview]);

  // Generate realistic, continuous falling snow flakes with varied size, speed, and horizontal sway
  const snowFlakes = useMemo(() => {
    const flakes = [];
    for (let i = 0; i < desktopFlakeCount; i++) {
      // 3 visual depth tiers: foreground (larger/faster), midground, background (smaller/slower)
      const tier = i % 3; // 0 = background, 1 = midground, 2 = foreground
      let size = 2; // px
      let duration = 12; // seconds
      let opacity = 0.5;
      let blur = 0;
      let sway = 12; // px horizontal drift

      if (tier === 0) {
        // Deep background: micro crystalline dust
        size = 1.5 + (i % 2) * 0.8;
        duration = 14 + (i % 7) * 1.5;
        opacity = 0.35 + (i % 3) * 0.08;
        blur = 0.5;
        sway = 8 + (i % 6) * 2;
      } else if (tier === 1) {
        // Midground: soft drifting flakes
        size = 2.8 + (i % 3) * 0.7;
        duration = 9 + (i % 5) * 1.2;
        opacity = 0.65 + (i % 4) * 0.07;
        blur = 0.2;
        sway = 16 + (i % 8) * 3;
      } else {
        // Foreground: crisp glowing flakes
        size = 4.2 + (i % 3) * 1.2;
        duration = 6.5 + (i % 4) * 1.0;
        opacity = 0.85 + (i % 2) * 0.12;
        blur = 0;
        sway = 22 + (i % 5) * 4;
      }

      // Random horizontal start (0% to 100%) and negative delay for instant continuous falling
      const leftPercent = ((i * 137.5) % 100).toFixed(1);
      const delay = -((i * 1.3) % duration).toFixed(1);

      flakes.push({
        id: `snow-${i}`,
        index: i,
        size,
        duration,
        delay,
        opacity,
        blur,
        sway,
        leftPercent,
      });
    }
    return flakes;
  }, [desktopFlakeCount]);

  // Slice post-mount on phone viewports to free extra flake DOM nodes while keeping SSR hydration exact
  const visibleFlakes =
    isMobileViewport && !isInteractivePreview
      ? snowFlakes.slice(0, mobileFlakeCount)
      : snowFlakes;

  const isMinimalStickers = stickerIntensity === "minimal";
  const hideExtraDecorOnMobile = !isInteractivePreview ? "hidden md:block" : "";
  const showExtendedDecor = isInteractivePreview || !isMobileViewport;

  return (
    <>
      {/*
        Scoped keyframes for snowfall and gentle floating drift.
        Hardware-accelerated with translate3d and transform-gpu.
        Respects prefers-reduced-motion and strips heavy blur/drop-shadow filters on mobile.
      */}
      <style jsx global>{`
        @keyframes winterSnowfall {
          0% {
            transform: translate3d(0, -20px, 0);
          }
          50% {
            transform: translate3d(var(--sway-distance, 15px), 50vh, 0);
          }
          100% {
            transform: translate3d(calc(var(--sway-distance, 15px) * -0.7), 105vh, 0);
          }
        }

        @keyframes winterFloatSlow {
          0%, 100% {
            transform: translate3d(0, 0, 0) rotate(0deg);
          }
          50% {
            transform: translate3d(0, -10px, 0) rotate(2.5deg);
          }
        }

        @keyframes winterFloatDrift {
          0%, 100% {
            transform: translate3d(0, 0, 0) rotate(-1.5deg);
          }
          50% {
            transform: translate3d(6px, -12px, 0) rotate(2deg);
          }
        }

        @keyframes winterSparklePulse {
          0%, 100% {
            opacity: 0.25;
            transform: scale(0.85);
          }
          50% {
            opacity: 0.95;
            transform: scale(1.18);
          }
        }

        @media (max-width: 767px) {
          .winter-flake-desktop-only {
            display: none !important;
          }
          .winter-snow-flake {
            filter: none !important;
          }
          .winter-floating-sticker svg {
            filter: none !important;
          }
        }

        @media (prefers-reduced-motion: reduce) {
          .winter-snow-flake {
            animation: none !important;
            opacity: 0.25 !important;
          }
          .winter-floating-sticker {
            animation: none !important;
          }
        }
      `}</style>

      {/* Main Container: Pointer-events-none ensures NO interference with clicks, text, photos, forms */}
      <div
        aria-hidden="true"
        className={`${
          isInteractivePreview
            ? "absolute inset-0 overflow-hidden"
            : "fixed inset-0 overflow-hidden"
        } pointer-events-none z-20 select-none`}
      >
        {/* Subtle Ambient Winter Evening Aura (hidden on mobile where blur overdraw causes lag) */}
        <div className={`${hideExtraDecorOnMobile} absolute -top-32 -left-32 h-[420px] w-[420px] rounded-full bg-[#1E3E62]/12 blur-[100px]`} />
        <div className={`${hideExtraDecorOnMobile} absolute top-1/3 -right-28 h-[480px] w-[480px] rounded-full bg-[#70A3D8]/10 blur-[110px]`} />
        <div className={`${hideExtraDecorOnMobile} absolute -bottom-32 left-1/4 h-[380px] w-[380px] rounded-full bg-[#0B192C]/10 blur-[90px]`} />

        {/* 1. REALISTIC CONTINUOUS FALLING SNOW */}
        {snowfallEnabled && (
          <div className="absolute inset-0 overflow-hidden pointer-events-none">
            {visibleFlakes.map((flake) => (
              <div
                key={flake.id}
                className={`winter-snow-flake ${
                  !isInteractivePreview && flake.index >= mobileFlakeCount
                    ? "winter-flake-desktop-only"
                    : ""
                } absolute rounded-full bg-white md:will-change-transform`}
                style={{
                  left: `${flake.leftPercent}%`,
                  top: "-15px",
                  width: `${flake.size}px`,
                  height: `${flake.size}px`,
                  opacity: flake.opacity,
                  filter:
                    flake.blur > 0
                      ? `blur(${flake.blur}px)`
                      : "drop-shadow(0 0 2px rgba(224, 242, 254, 0.9))",
                  animation: `winterSnowfall ${flake.duration}s linear infinite`,
                  animationDelay: `${flake.delay}s`,
                  // @ts-expect-error custom css variable for horizontal sway
                  "--sway-distance": `${flake.sway}px`,
                }}
              />
            ))}
          </div>
        )}

        {/* 2. TASTEFUL FLOATING CHRISTMAS STICKERS & WINTER ACCENTS */}
        {stickersEnabled && (
          <div className="absolute inset-0 overflow-hidden pointer-events-none">
            {/* STICKER 1: Glass Bauble Christmas Ornament with Silver Cap (Upper Left Margin) */}
            <div
              className="winter-floating-sticker absolute top-16 left-3 sm:top-24 sm:left-8 opacity-80 sm:opacity-90"
              style={{
                animation: "winterFloatSlow 7s ease-in-out infinite",
              }}
            >
              <svg
                width="42"
                height="56"
                viewBox="0 0 42 56"
                fill="none"
                xmlns="http://www.w3.org/2000/svg"
                className="w-8 h-10 sm:w-10 sm:h-14 drop-shadow-[0_8px_16px_rgba(11,25,44,0.3)]"
              >
                {/* Hanging Thread */}
                <line x1="21" y1="0" x2="21" y2="12" stroke="#E2E8F0" strokeWidth="1.2" strokeDasharray="2 2" />
                {/* Silver Cap Loop */}
                <circle cx="21" cy="11" r="2.5" stroke="#E2E8F0" strokeWidth="1" fill="none" />
                {/* Silver Cap Mount */}
                <rect x="17" y="13" width="8" height="3.5" rx="1" fill="url(#silverCap)" />
                {/* Glass Bauble Body with Deep Ocean to Icy Blue Gradient */}
                <circle cx="21" cy="34" r="17" fill="url(#ornamentGrad)" />
                {/* Elegant Embossed Gold Ring Accent */}
                <ellipse cx="21" cy="34" rx="16.5" ry="5.5" stroke="#C5A059" strokeWidth="0.8" strokeOpacity="0.85" fill="none" />
                {/* Specular Light Reflection */}
                <path
                  d="M13 25C14.5 22 17.5 20.5 20 20"
                  stroke="#FFFFFF"
                  strokeWidth="1.8"
                  strokeLinecap="round"
                  strokeOpacity="0.75"
                />
                <circle cx="11.5" cy="28" r="1.2" fill="#FFFFFF" fillOpacity="0.6" />
                {/* Gradients */}
                <defs>
                  <linearGradient id="ornamentGrad" x1="12" y1="20" x2="30" y2="48" gradientUnits="userSpaceOnUse">
                    <stop stopColor="#4A89C8" />
                    <stop offset="0.45" stopColor="#1E3E62" />
                    <stop offset="1" stopColor="#0B192C" />
                  </linearGradient>
                  <linearGradient id="silverCap" x1="17" y1="13" x2="25" y2="16.5" gradientUnits="userSpaceOnUse">
                    <stop stopColor="#FFFFFF" />
                    <stop offset="0.5" stopColor="#CBD5E1" />
                    <stop offset="1" stopColor="#94A3B8" />
                  </linearGradient>
                </defs>
              </svg>
            </div>

            {/* STICKER 2: Delicate Ice Crystal Snowflake (Upper Right Margin) */}
            <div
              className="winter-floating-sticker absolute top-24 right-4 sm:top-28 sm:right-12 opacity-75 sm:opacity-85"
              style={{
                animation: "winterFloatDrift 9s ease-in-out infinite",
                animationDelay: "-3s",
              }}
            >
              <svg
                width="40"
                height="40"
                viewBox="0 0 40 40"
                fill="none"
                xmlns="http://www.w3.org/2000/svg"
                className="w-7 h-7 sm:w-9 sm:h-9 drop-shadow-[0_4px_12px_rgba(112,163,216,0.35)]"
              >
                {/* 6-fold Crystalline Branches */}
                <g stroke="#93C5FD" strokeWidth="1.5" strokeLinecap="round">
                  <line x1="20" y1="4" x2="20" y2="36" />
                  <line x1="6.14" y1="12" x2="33.86" y2="28" />
                  <line x1="6.14" y1="28" x2="33.86" y2="12" />
                  {/* Subtle Ice Chevrons */}
                  <path d="M17 9L20 6L23 9M17 31L20 34L23 31" />
                  <path d="M10 17L7.5 13L11.5 11M30 23L32.5 27L28.5 29" />
                  <path d="M10 23L7.5 27L11.5 29M30 17L32.5 13L28.5 11" />
                </g>
                {/* Silver Star Core */}
                <circle cx="20" cy="20" r="3" fill="#FFFFFF" />
                <circle cx="20" cy="20" r="1.5" fill="#C5A059" />
              </svg>
            </div>

            {/* STICKER 3: Shimmering Silver & Star Gold Celestial Star (Top Center-Right Margin) */}
            {showExtendedDecor && (
              <div
                className={`${hideExtraDecorOnMobile} winter-floating-sticker absolute top-12 right-20 sm:top-14 sm:right-36 opacity-75 sm:opacity-90`}
                style={{
                  animation: "winterFloatSlow 8s ease-in-out infinite",
                  animationDelay: "-1.5s",
                }}
              >
                <svg
                  width="32"
                  height="32"
                  viewBox="0 0 32 32"
                  fill="none"
                  xmlns="http://www.w3.org/2000/svg"
                  className="w-5 h-5 sm:w-7 sm:h-7 drop-shadow-[0_2px_10px_rgba(197,160,89,0.3)]"
                >
                  {/* 8-point Faceted Star */}
                  <path
                    d="M16 2L18.5 11.5L28 14L18.5 16.5L16 26L13.5 16.5L4 14L13.5 11.5L16 2Z"
                    fill="url(#silverStarGrad)"
                  />
                  <circle cx="16" cy="14" r="2.2" fill="#C5A059" />
                  <defs>
                    <linearGradient id="silverStarGrad" x1="4" y1="2" x2="28" y2="26" gradientUnits="userSpaceOnUse">
                      <stop stopColor="#FFFFFF" />
                      <stop offset="0.6" stopColor="#E2E8F0" />
                      <stop offset="1" stopColor="#94A3B8" />
                    </linearGradient>
                  </defs>
                </svg>
              </div>
            )}

            {/* STICKER 4: Boutique Gift Box with Silver Satin Ribbon (Lower Left Margin) */}
            {!isMinimalStickers && showExtendedDecor && (
              <div
                className={`${hideExtraDecorOnMobile} winter-floating-sticker absolute bottom-24 left-3 sm:bottom-32 sm:left-10 opacity-75 sm:opacity-85`}
                style={{
                  animation: "winterFloatDrift 10s ease-in-out infinite",
                  animationDelay: "-4s",
                }}
              >
                <svg
                  width="40"
                  height="44"
                  viewBox="0 0 40 44"
                  fill="none"
                  xmlns="http://www.w3.org/2000/svg"
                  className="w-7 h-8 sm:w-9 sm:h-10 drop-shadow-[0_8px_16px_rgba(11,25,44,0.35)]"
                >
                  {/* Gift Box Base (Deep Ocean Blue) */}
                  <rect x="6" y="16" width="28" height="22" rx="2" fill="url(#giftBoxGrad)" />
                  {/* Gift Box Lid */}
                  <rect x="4" y="11" width="32" height="6" rx="1.5" fill="#162D4A" stroke="#E2E8F0" strokeWidth="0.8" />
                  {/* Vertical Silver Ribbon */}
                  <rect x="18" y="11" width="4" height="27" fill="#E2E8F0" />
                  {/* Horizontal Silver Ribbon */}
                  <rect x="6" y="24" width="28" height="4" fill="#E2E8F0" />
                  {/* Satin Bow */}
                  <path
                    d="M14 9C11 5 15 3 18 8C19 9.5 19.5 11 20 11C20.5 11 21 9.5 22 8C25 3 29 5 26 9C23.5 12 21 11.5 20 11.5C19 11.5 16.5 12 14 9Z"
                    fill="#F8FAFC"
                    stroke="#CBD5E1"
                    strokeWidth="0.8"
                  />
                  <circle cx="20" cy="11" r="2" fill="#C5A059" />
                  <defs>
                    <linearGradient id="giftBoxGrad" x1="6" y1="16" x2="34" y2="38" gradientUnits="userSpaceOnUse">
                      <stop stopColor="#1E3E62" />
                      <stop offset="1" stopColor="#0B192C" />
                    </linearGradient>
                  </defs>
                </svg>
              </div>
            )}

            {/* STICKER 5: Minimalist Winter Pine Tree with Snow-Tipped Branches (Lower Right Margin) */}
            <div
              className="winter-floating-sticker absolute bottom-16 right-3 sm:bottom-24 sm:right-10 opacity-75 sm:opacity-85"
              style={{
                animation: "winterFloatSlow 9s ease-in-out infinite",
                animationDelay: "-2.5s",
              }}
            >
              <svg
                width="38"
                height="50"
                viewBox="0 0 38 50"
                fill="none"
                xmlns="http://www.w3.org/2000/svg"
                className="w-7 h-9 sm:w-9 sm:h-12 drop-shadow-[0_8px_16px_rgba(11,25,44,0.3)]"
              >
                {/* Trunk */}
                <rect x="16.5" y="40" width="5" height="7" rx="1" fill="#78350F" />
                {/* Bottom Foliage Tier */}
                <path d="M6 38L19 23L32 38H6Z" fill="#0E2A47" />
                <path d="M11 38L19 28L27 38H11Z" fill="#16385C" />
                <path d="M19 23L16 28L19 27L22 28L19 23Z" fill="#FFFFFF" fillOpacity="0.95" />
                {/* Middle Foliage Tier */}
                <path d="M9 28L19 15L29 28H9Z" fill="#123254" />
                <path d="M19 15L16.5 20L19 19L21.5 20L19 15Z" fill="#FFFFFF" fillOpacity="0.95" />
                {/* Top Foliage Tier */}
                <path d="M12 18L19 8L26 18H12Z" fill="#1B426D" />
                <path d="M19 8L17 12L19 11.5L21 12L19 8Z" fill="#FFFFFF" fillOpacity="0.95" />
                {/* Star on Top */}
                <polygon
                  points="19,3 20.2,6.5 23.5,6.5 20.8,8.5 21.8,11.8 19,9.8 16.2,11.8 17.2,8.5 14.5,6.5 17.8,6.5"
                  fill="#C5A059"
                />
              </svg>
            </div>

            {/* STICKER 6: Secondary Snowflake (Mid Left Margin) */}
            {!isMinimalStickers && showExtendedDecor && (
              <div
                className={`${hideExtraDecorOnMobile} winter-floating-sticker absolute top-1/2 left-3 sm:left-7 opacity-60 sm:opacity-75`}
                style={{
                  animation: "winterFloatSlow 11s ease-in-out infinite",
                  animationDelay: "-5s",
                }}
              >
                <svg
                  width="28"
                  height="28"
                  viewBox="0 0 28 28"
                  fill="none"
                  xmlns="http://www.w3.org/2000/svg"
                  className="w-5 h-5 sm:w-6 sm:h-6 drop-shadow-[0_2px_8px_rgba(147,197,253,0.3)]"
                >
                  <g stroke="#BAE6FD" strokeWidth="1.2" strokeLinecap="round">
                    <line x1="14" y1="3" x2="14" y2="25" />
                    <line x1="4.5" y1="8.5" x2="23.5" y2="19.5" />
                    <line x1="4.5" y1="19.5" x2="23.5" y2="8.5" />
                  </g>
                  <circle cx="14" cy="14" r="2" fill="#FFFFFF" />
                </svg>
              </div>
            )}

            {/* STICKER 7: Silver Star (Mid Right Margin) */}
            {!isMinimalStickers && showExtendedDecor && (
              <div
                className={`${hideExtraDecorOnMobile} winter-floating-sticker absolute top-2/3 right-3 sm:right-8 opacity-65 sm:opacity-80`}
                style={{
                  animation: "winterFloatDrift 8.5s ease-in-out infinite",
                  animationDelay: "-6.5s",
                }}
              >
                <svg
                  width="24"
                  height="24"
                  viewBox="0 0 24 24"
                  fill="none"
                  xmlns="http://www.w3.org/2000/svg"
                  className="w-4 h-4 sm:w-5 sm:h-5 drop-shadow-[0_2px_8px_rgba(226,232,240,0.4)]"
                >
                  <path
                    d="M12 2L13.8 8.2L20 10L13.8 11.8L12 18L10.2 11.8L4 10L10.2 8.2L12 2Z"
                    fill="#F1F5F9"
                  />
                  <circle cx="12" cy="10" r="1.5" fill="#C5A059" />
                </svg>
              </div>
            )}

            {/* 3. SUBTLE WINTER SPARKLE PARTICLES (Desktop ambient diamond glints) */}
            {showExtendedDecor && (
              <>
                {/* Sparkle 1: Near Top Left */}
                <div
                  className={`${hideExtraDecorOnMobile} absolute top-36 left-20 sm:left-36 text-white`}
                  style={{ animation: "winterSparklePulse 4s ease-in-out infinite" }}
                >
                  <svg width="14" height="14" viewBox="0 0 14 14" fill="none">
                    <path d="M7 0L8.5 5.5L14 7L8.5 8.5L7 14L5.5 8.5L0 7L5.5 5.5L7 0Z" fill="#E2E8F0" />
                  </svg>
                </div>

                {/* Sparkle 2: Near Top Right */}
                <div
                  className={`${hideExtraDecorOnMobile} absolute top-20 right-32 sm:right-60 text-white`}
                  style={{
                    animation: "winterSparklePulse 5s ease-in-out infinite",
                    animationDelay: "-2s",
                  }}
                >
                  <svg width="16" height="16" viewBox="0 0 16 16" fill="none">
                    <path d="M8 0L9.5 6.5L16 8L9.5 9.5L8 16L6.5 9.5L0 8L6.5 6.5L8 0Z" fill="#C5A059" fillOpacity="0.85" />
                  </svg>
                </div>

                {/* Sparkle 3: Lower Left Margin */}
                <div
                  className={`${hideExtraDecorOnMobile} absolute bottom-48 left-16 sm:left-28 text-white`}
                  style={{
                    animation: "winterSparklePulse 4.5s ease-in-out infinite",
                    animationDelay: "-1.2s",
                  }}
                >
                  <svg width="12" height="12" viewBox="0 0 12 12" fill="none">
                    <path d="M6 0L7.2 4.8L12 6L7.2 7.2L6 12L4.8 7.2L0 6L4.8 4.8L6 0Z" fill="#93C5FD" />
                  </svg>
                </div>

                {/* Sparkle 4: Lower Right Margin */}
                {!isMinimalStickers && (
                  <div
                    className={`${hideExtraDecorOnMobile} absolute bottom-36 right-24 sm:right-40 text-white`}
                    style={{
                      animation: "winterSparklePulse 5.5s ease-in-out infinite",
                      animationDelay: "-3.5s",
                    }}
                  >
                    <svg width="13" height="13" viewBox="0 0 13 13" fill="none">
                      <path d="M6.5 0L7.8 5.2L13 6.5L7.8 7.8L6.5 13L5.2 7.8L0 6.5L5.2 5.2L6.5 0Z" fill="#F8FAFC" />
                    </svg>
                  </div>
                )}
              </>
            )}
          </div>
        )}
      </div>
    </>
  );
}

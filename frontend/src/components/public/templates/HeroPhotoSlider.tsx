'use client';

import React, { useEffect, useState } from 'react';
import type { CmsHeroSlide } from '@/lib/cms-templates';

interface HeroPhotoSliderProps {
  slides: CmsHeroSlide[];
  fallbackTitle: string;
  fallbackSubtitle: string;
  primaryColor: string;
  accentColor: string;
  isBn: boolean;
  heightClass?: string;
  captionBarColor?: string;
}

export function HeroPhotoSlider({
  slides,
  fallbackTitle,
  fallbackSubtitle,
  primaryColor,
  accentColor,
  isBn,
  heightClass = 'h-64 sm:h-80 lg:h-[380px]',
  captionBarColor,
}: HeroPhotoSliderProps) {
  const [activeIndex, setActiveIndex] = useState(0);

  useEffect(() => {
    if (slides.length <= 1) return;
    const timer = setInterval(() => {
      setActiveIndex((prev) => (prev + 1) % slides.length);
    }, 5000);
    return () => clearInterval(timer);
  }, [slides.length]);

  const safeIndex = slides.length > 0 ? activeIndex % slides.length : 0;
  const activeSlide = slides[safeIndex];

  if (!activeSlide) {
    return (
      <div
        className={`relative w-full ${heightClass} flex flex-col items-center justify-center text-center px-6 text-white overflow-hidden`}
        style={{
          background: `linear-gradient(135deg, ${primaryColor} 0%, ${accentColor} 100%)`,
        }}
      >
        <div className="max-w-3xl space-y-2.5">
          <h2 className="text-2xl sm:text-4xl font-extrabold tracking-tight leading-tight">
            {fallbackTitle}
          </h2>
          <p className="text-xs sm:text-sm text-white/90 leading-relaxed">{fallbackSubtitle}</p>
        </div>
      </div>
    );
  }

  const caption =
    (isBn
      ? activeSlide.captionBn || activeSlide.captionEn
      : activeSlide.captionEn || activeSlide.captionBn) || fallbackTitle;

  return (
    <div className="w-full overflow-hidden">
      <div className={`relative w-full ${heightClass} bg-slate-900 overflow-hidden group`}>
        <img
          src={activeSlide.imageUrl}
          alt={caption}
          className="w-full h-full object-cover transition-opacity duration-500"
        />

        {slides.length > 1 ? (
          <>
            <button
              type="button"
              onClick={() => setActiveIndex((prev) => (prev - 1 + slides.length) % slides.length)}
              aria-label="Previous slide"
              className="absolute left-3 top-1/2 -translate-y-1/2 w-9 h-9 bg-black/50 hover:bg-black/75 text-white flex items-center justify-center font-bold text-lg cursor-pointer transition-colors"
            >
              &#8249;
            </button>
            <button
              type="button"
              onClick={() => setActiveIndex((prev) => (prev + 1) % slides.length)}
              aria-label="Next slide"
              className="absolute right-3 top-1/2 -translate-y-1/2 w-9 h-9 bg-black/50 hover:bg-black/75 text-white flex items-center justify-center font-bold text-lg cursor-pointer transition-colors"
            >
              &#8250;
            </button>

            <div className="absolute bottom-3 left-1/2 -translate-x-1/2 flex items-center gap-1.5">
              {slides.map((_, idx) => (
                <button
                  key={idx}
                  type="button"
                  onClick={() => setActiveIndex(idx)}
                  aria-label={`Slide ${idx + 1}`}
                  className={`h-2 transition-all cursor-pointer ${
                    idx === safeIndex ? 'w-6 bg-white' : 'w-2 bg-white/50 hover:bg-white/80'
                  }`}
                />
              ))}
            </div>
          </>
        ) : null}
      </div>

      {/* Caption bar beneath slider (like rccipsc.edu.bd) */}
      <div
        className="px-4 py-2 text-white text-xs sm:text-sm font-semibold truncate"
        style={{ backgroundColor: captionBarColor || primaryColor }}
      >
        {caption}
      </div>
    </div>
  );
}

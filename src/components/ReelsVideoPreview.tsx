'use client';

import React, { useState, useRef, useEffect } from 'react';
import Link from 'next/link';
import { Play, Pause, ArrowRight, Volume2, VolumeX } from 'lucide-react';
import { BUNDLE_PRODUCTS } from '@/data/bundles';
import { useCart } from '@/context/CartContext';
import { ReelItem, BundleProduct } from '@/types';
import { getStoreReels, initialStoreReels, parseVideoUrl } from '@/lib/reels';
import { resolveBundleSlug, getProductUrlForReel } from '@/lib/bundleResolver';
import { optimizeImageUrl } from '@/lib/imageOptimized';

export default function ReelsVideoPreview() {
  const { buyNow } = useCart();
  const [reels, setReels] = useState<ReelItem[]>(initialStoreReels);
  const [activeVideoId, setActiveVideoId] = useState<string | null>(null);
  const [isMuted, setIsMuted] = useState(true);
  const videoRefs = useRef<{ [key: string]: HTMLVideoElement | null }>({});

  useEffect(() => {
    let isMounted = true;
    let hasFetched = false;

    const loadLiveReels = () => {
      if (hasFetched || !isMounted) return;
      hasFetched = true;
      cleanup();
      getStoreReels().then((data) => {
        if (isMounted && data && data.length > 0) {
          setReels(data);
        }
      });
    };

    const events = ['scroll', 'pointerdown', 'touchstart', 'keydown'] as const;
    const cleanup = () => {
      events.forEach((evt) => window.removeEventListener(evt, loadLiveReels));
    };

    events.forEach((evt) =>
      window.addEventListener(evt, loadLiveReels, { once: true, passive: true })
    );

    return () => {
      isMounted = false;
      cleanup();
    };
  }, []);

  const handleTogglePlay = (id: string) => {
    const video = videoRefs.current[id];

    if (activeVideoId === id) {
      if (video) video.pause();
      setActiveVideoId(null);
    } else {
      if (activeVideoId && videoRefs.current[activeVideoId]) {
        videoRefs.current[activeVideoId]?.pause();
      }
      setActiveVideoId(id);
    }
  };

  const handleBuy = (reel: ReelItem) => {
    const matched = resolveBundleSlug(reel.bundleSlug || reel.title || '');

    if (matched) {
      buyNow(matched, 'personal');
      return;
    }

    const customBundle: BundleProduct = {
      id: reel.bundleId || `custom-${reel.id}`,
      slug: reel.bundleSlug || 'viral-reels-pack',
      title: reel.bundleTitle || reel.title,
      shortDescription: `Curated digital video reel package: ${reel.title}`,
      category: reel.category || 'AI Reels',
      categorySlug: 'ai-reels',
      reelCount: 1000,
      personalPrice: reel.bundlePrice || 49,
      personalOriginalPrice: (reel.bundlePrice || 49) * 5,
      resellerPrice: (reel.bundlePrice || 49) * 2,
      resellerOriginalPrice: (reel.bundlePrice || 49) * 10,
      thumbnail: reel.poster || 'https://images.unsplash.com/photo-1618005182384-a83a8bd57fbe?w=600',
      galleryImages: [reel.poster || 'https://images.unsplash.com/photo-1618005182384-a83a8bd57fbe?w=600'],
      tags: ['INSTANT ACCESS', 'HD'],
      rating: 5.0,
      reviewCount: 120,
      resolution: '1080P Full HD',
      aspectRatio: '9:16 Vertical',
      format: 'MP4',
      audioIncluded: true,
      googleDriveLink: '',
      features: ['Direct Instant Download', 'Commercial Rights'],
      faqs: [],
    };

    buyNow(customBundle, 'personal');
  };

  return (
    <section id="rbui-preview" className="vz-section-muted py-12 sm:py-14 [contain:layout_style]">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-7">
        {/* Crisp Editorial Header */}
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
          <div className="space-y-1.5">
            <span className="vz-eyebrow block">WATCH SAMPLE REELS • LIVE PREVIEW</span>
            <h2 className="font-display text-2xl sm:text-4xl font-bold text-zinc-950 tracking-tight leading-tight">
              Preview the Reels Before You Buy
            </h2>
            <p className="text-xs sm:text-sm text-zinc-600 font-normal">
              Watch real samples, check video quality, and choose the bundle that fits your content.
            </p>
          </div>

          <Link
            href="/reels"
            prefetch={false}
            className="vz-btn-outline px-4 py-2 text-xs inline-flex items-center gap-1.5 self-start sm:self-auto shrink-0"
          >
            <span>View All Previews</span>
            <ArrowRight className="w-3.5 h-3.5 text-red-600" />
          </Link>
        </div>

        {/* Video Preview Phones Horizontal Track */}
        <div className="flex gap-4 overflow-x-auto pb-4 pt-1 scrollbar-none">
            {reels.slice(0, 10).map((item) => {
              const isPlaying = activeVideoId === item.id;
              const parsed = parseVideoUrl(item.videoUrl);
              const isYouTube = item.videoType === 'youtube' || parsed.videoType === 'youtube' || Boolean(item.youtubeId);
              const ytId = item.youtubeId || parsed.youtubeId;

              const reelPoster =
                item.poster ||
                resolveBundleSlug(item.bundleSlug || item.title)?.thumbnail ||
                '/baby-strawberry-reel.webp';

              return (
                <div
                  key={item.id}
                  className="w-48 sm:w-52 aspect-[9/16] rounded-[18px] bg-zinc-950 p-2.5 shadow-[0_14px_30px_rgba(24,24,27,0.16)] border-[4px] border-zinc-900 relative flex flex-col justify-between overflow-hidden shrink-0 group select-none"
                >
                  {/* YouTube Iframe OR Lazy Poster / HTML5 Video on Play */}
                  {isYouTube && ytId ? (
                    isPlaying ? (
                      <iframe
                        src={`https://www.youtube-nocookie.com/embed/${ytId}?autoplay=1&mute=${
                          isMuted ? 1 : 0
                        }&loop=1&playlist=${ytId}&controls=1&modestbranding=1&playsinline=1&rel=0`}
                        className="absolute inset-0 w-full h-full border-0 z-0"
                        allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                        allowFullScreen
                      />
                    ) : (
                      <img
                        src={optimizeImageUrl(reelPoster, 256, 75)}
                        alt={item.title}
                        width={256}
                        height={455}
                        loading="lazy"
                        decoding="async"
                        onClick={() => handleTogglePlay(item.id)}
                        onError={(e) => {
                          (e.currentTarget as HTMLImageElement).src = '/baby-strawberry-reel.webp';
                        }}
                        className="absolute inset-0 w-full h-full object-cover cursor-pointer"
                      />
                    )
                  ) : isPlaying ? (
                    <video
                      ref={(el) => {
                        videoRefs.current[item.id] = el;
                      }}
                      src={item.videoUrl}
                      poster={optimizeImageUrl(reelPoster, 256, 75)}
                      autoPlay
                      loop
                      playsInline
                      muted={isMuted}
                      onClick={() => handleTogglePlay(item.id)}
                      className="absolute inset-0 w-full h-full object-cover cursor-pointer"
                    />
                  ) : (
                    <img
                      src={optimizeImageUrl(reelPoster, 256, 75)}
                      alt={item.title}
                      width={256}
                      height={455}
                      loading="lazy"
                      decoding="async"
                      onClick={() => handleTogglePlay(item.id)}
                      onError={(e) => {
                        (e.currentTarget as HTMLImageElement).src = '/baby-strawberry-reel.webp';
                      }}
                      className="absolute inset-0 w-full h-full object-cover cursor-pointer"
                    />
                  )}

                  {/* Top bar controls */}
                  <div className="relative z-20 flex justify-between items-center">
                    <span className="px-2 py-0.5 rounded-full text-[9px] font-black uppercase bg-black/80 text-white">
                      {item.category || (isYouTube ? 'YouTube' : 'Reel')}
                    </span>
                    <button
                      type="button"
                      aria-label={isMuted ? `Unmute ${item.title}` : `Mute ${item.title}`}
                      onClick={(e) => {
                        e.stopPropagation();
                        setIsMuted(!isMuted);
                        Object.values(videoRefs.current).forEach((v) => {
                          if (v) v.muted = !isMuted;
                        });
                      }}
                      className="p-1.5 rounded-full bg-black/80 text-white"
                    >
                      {isMuted ? <VolumeX className="w-3.5 h-3.5" /> : <Volume2 className="w-3.5 h-3.5" />}
                    </button>
                  </div>

                  {/* Center Play Button */}
                  {(!isYouTube || !isPlaying) && (
                    <div
                      onClick={() => handleTogglePlay(item.id)}
                      className={`absolute inset-0 z-10 flex items-center justify-center cursor-pointer transition-opacity ${
                        isPlaying ? 'opacity-0 hover:opacity-100 bg-black/20' : 'opacity-100 bg-black/30'
                      }`}
                    >
                      <div className="w-12 h-12 rounded-full bg-gradient-to-r from-red-600 to-rose-600 shadow-xl shadow-red-500/40 flex items-center justify-center text-white transform group-hover:scale-110 transition-transform">
                        {isPlaying ? (
                          <Pause className="w-5 h-5 fill-white" />
                        ) : (
                          <Play className="w-5 h-5 fill-white ml-0.5" />
                        )}
                      </div>
                    </div>
                  )}

                  {/* Bottom Bar: Title & Buy Now */}
                  <div className="relative z-20 flex items-center justify-between gap-1 pt-2 bg-gradient-to-t from-black/95 via-black/75 to-transparent p-2 rounded-xl">
                    <Link
                      href={getProductUrlForReel(item)}
                      prefetch={false}
                      className="text-xs font-bold text-white hover:text-red-400 hover:underline truncate max-w-[95px] transition-colors"
                      title={item.bundleTitle || item.title}
                    >
                      {item.bundleTitle || item.title}
                    </Link>

                      <button
                      type="button"
                      onClick={() => handleBuy(item)}
                      className="px-2.5 py-1 rounded bg-red-600 hover:bg-red-500 text-white text-[11px] font-bold shrink-0 flex items-center gap-0.5 shadow-sm active:scale-95 transition-all"
                    >
                      <span>Buy Now</span>
                      <span className="text-[13px] leading-none">›</span>
                    </button>
                  </div>

                </div>
              );
            })}

            {/* View All Card */}
            <div className="w-48 sm:w-52 aspect-[9/16] rounded-[18px] bg-zinc-950 p-5 shadow-xl border-[3px] border-dashed border-red-500/50 relative flex flex-col items-center justify-center text-center overflow-hidden shrink-0 group select-none">
              <div className="w-12 h-12 rounded-lg bg-red-500/10 border border-red-500/30 flex items-center justify-center mb-3 group-hover:scale-110 transition-transform">
                <ArrowRight className="w-5 h-5 text-red-400" />
              </div>
              <h3 className="font-display text-white font-bold text-base leading-snug">Explore All 60+ Samples</h3>
              <p className="text-xs text-zinc-400 mt-1.5 leading-relaxed">Watch interactive reels from all categories</p>
              <Link
                href="/reels"
                prefetch={false}
                className="mt-4 vz-btn-red px-4 py-2 text-xs"
              >
                View Full Feed →
              </Link>
            </div>
        </div>
      </div>
    </section>
  );
}

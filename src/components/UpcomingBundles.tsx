'use client';

import React, { useState, useRef } from 'react';
import { Bell, Clock, Check, X, ChevronLeft, ChevronRight } from 'lucide-react';
import { BUNDLE_PRODUCTS } from '@/data/bundles';
import { optimizeImageUrl } from '@/lib/imageOptimized';

export default function UpcomingBundles() {
  const upcoming = BUNDLE_PRODUCTS.filter((b) => b.isUpcoming);
  const [selectedBundle, setSelectedBundle] = useState<typeof upcoming[0] | null>(null);
  const [isSuccess, setIsSuccess] = useState(false);
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [whatsapp, setWhatsapp] = useState('');
  const carouselRef = useRef<HTMLDivElement>(null);

  const scrollLeft = () => {
    if (carouselRef.current) {
      carouselRef.current.scrollBy({ left: -320, behavior: 'smooth' });
    }
  };

  const scrollRight = () => {
    if (carouselRef.current) {
      carouselRef.current.scrollBy({ left: 320, behavior: 'smooth' });
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setIsSuccess(true);
    setTimeout(() => {
      setIsSuccess(false);
      setSelectedBundle(null);
      setName('');
      setEmail('');
      setWhatsapp('');
    }, 2500);
  };

  return (
    <section className="py-12 sm:py-14 [contain:layout_style]">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-7">
        {/* Crisp Editorial Header */}
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
          <div className="space-y-1.5">
            <span className="vz-eyebrow block">COMING SOON • ROADMAP</span>
            <h2 className="font-display text-2xl sm:text-4xl font-bold text-zinc-950 tracking-tight leading-tight">
              Upcoming Reels Bundles
            </h2>
            <p className="text-xs sm:text-sm text-zinc-600 font-normal">
              Exciting new bundles currently in preparation for creators.
            </p>
          </div>

          <div className="flex items-center gap-1.5">
            <button
              onClick={scrollLeft}
              className="vz-btn-outline w-9 h-9 flex items-center justify-center cursor-pointer"
              aria-label="Previous"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <button
              onClick={scrollRight}
              className="vz-btn-outline w-9 h-9 flex items-center justify-center cursor-pointer"
              aria-label="Next"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Carousel Slider */}
        <div
          ref={carouselRef}
          className="flex gap-4 sm:gap-5 overflow-x-auto pb-3 scrollbar-none snap-x snap-mandatory"
        >
          {upcoming.map((bundle) => (
            <div
              key={bundle.id}
              className="w-72 sm:w-[290px] vz-card flex flex-col overflow-hidden group shrink-0 snap-start"
            >
              <div className="relative aspect-[4/3] bg-zinc-950 overflow-hidden border-b border-zinc-200">
                <img
                  src={optimizeImageUrl(bundle.thumbnail, 384, 75)}
                  alt={bundle.title}
                  width={384}
                  height={288}
                  loading="lazy"
                  decoding="async"
                  className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500 opacity-90"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-zinc-950/80 via-zinc-950/20 to-transparent flex items-end p-3">
                  <span className="px-2.5 py-1 rounded bg-white text-zinc-950 text-[11px] font-bold shadow-xs flex items-center gap-1.5">
                    <Clock className="w-3 h-3 text-red-600" />
                    <span>Dropping Soon</span>
                  </span>
                </div>
              </div>

              <div className="p-4 flex-1 flex flex-col justify-between space-y-3.5">
                <div className="space-y-1.5">
                  <span className="text-[10px] font-bold text-red-700 bg-red-50 border border-red-200/70 px-2 py-0.5 rounded inline-block">
                    {bundle.category}
                  </span>
                  <h3 className="font-display font-bold text-[15px] text-zinc-950 line-clamp-2 leading-snug">
                    {bundle.title}
                  </h3>
                  <p className="text-xs text-zinc-500 line-clamp-2 font-normal">
                    {bundle.shortDescription}
                  </p>
                </div>

                <button
                  onClick={() => setSelectedBundle(bundle)}
                  className="w-full py-2.5 px-3 vz-btn-outline text-xs flex items-center justify-center gap-1.5 cursor-pointer hover:text-red-600"
                >
                  <Bell className="w-3.5 h-3.5 text-red-600" />
                  <span>Notify Me on Launch</span>
                </button>
              </div>
            </div>
          ))}
        </div>

        {/* Notify Me Modal */}
        {selectedBundle && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-zinc-950/60 backdrop-blur-sm animate-in fade-in">
            <div className="bg-white rounded-xl max-w-md w-full p-6 sm:p-8 shadow-2xl relative border border-zinc-200">
              <button
                onClick={() => setSelectedBundle(null)}
                className="absolute top-5 right-5 p-2 text-zinc-400 hover:text-zinc-700 rounded-md hover:bg-zinc-100 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>

              <div className="w-11 h-11 rounded-lg bg-red-50 border border-red-200 text-red-600 flex items-center justify-center mb-4">
                <Bell className="w-5 h-5" />
              </div>

              <span className="vz-eyebrow block">UPCOMING BUNDLE ALERT</span>
              <h3 className="font-display text-xl font-bold text-zinc-950 mt-1">
                Get notified when it’s live
              </h3>
              <p className="text-xs text-zinc-500 mt-1 leading-relaxed">
                Enter your details to receive an instant WhatsApp alert and early-bird launch pricing for <strong className="text-zinc-800">{selectedBundle.title}</strong>.
              </p>

              {isSuccess ? (
                <div className="mt-6 p-4 rounded-lg bg-emerald-50 border border-emerald-200 text-emerald-800 text-center font-bold text-sm flex items-center justify-center gap-2">
                  <Check className="w-5 h-5 text-emerald-600" />
                  <span>Success! We will notify you directly upon release.</span>
                </div>
              ) : (
                <form onSubmit={handleSubmit} className="mt-5 space-y-3">
                  <div>
                    <label className="block text-xs font-bold text-zinc-700 mb-1">Your Name</label>
                    <input
                      type="text"
                      required
                      placeholder="e.g. Rajat"
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      className="w-full px-3.5 py-2.5 rounded-md border border-zinc-200 text-sm focus:outline-none focus:ring-2 focus:ring-red-500"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-zinc-700 mb-1">Email Address</label>
                    <input
                      type="email"
                      required
                      placeholder="you@gmail.com"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      className="w-full px-3.5 py-2.5 rounded-md border border-zinc-200 text-sm focus:outline-none focus:ring-2 focus:ring-red-500"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-zinc-700 mb-1">WhatsApp Number</label>
                    <input
                      type="tel"
                      required
                      placeholder="+91 98765 43210"
                      value={whatsapp}
                      onChange={(e) => setWhatsapp(e.target.value)}
                      className="w-full px-3.5 py-2.5 rounded-md border border-zinc-200 text-sm focus:outline-none focus:ring-2 focus:ring-red-500"
                    />
                  </div>

                  <button
                    type="submit"
                    className="w-full py-3 vz-btn-red text-sm mt-2 cursor-pointer"
                  >
                    Save &amp; Notify Me →
                  </button>
                  <p className="text-[10px] text-center text-zinc-400">
                    We hate spam. Your contact info will only be used for this bundle release.
                  </p>
                </form>
              )}
            </div>
          </div>
        )}
      </div>
    </section>
  );
}

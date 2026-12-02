import React from 'react';
import { TrendingUp, Users, Star, Award } from 'lucide-react';

export default function CreatorProof() {
  const stats = [
    { value: '14.2M+', label: 'Organic Views Generated', icon: TrendingUp, color: 'text-red-700 bg-red-50 border border-red-200/50' },
    { value: '3,850+', label: 'Creators & Agencies', icon: Users, color: 'text-slate-900 bg-slate-100 border border-slate-200' },
    { value: '4.9 / 5', label: 'Average User Rating', icon: Star, color: 'text-red-600 bg-red-50 border border-red-200/50' },
    { value: '100%', label: 'Watermark-Free HD Quality', icon: Award, color: 'text-emerald-700 bg-emerald-50 border border-emerald-200' },
  ];

  const testimonials = [
    {
      name: 'Aman Verma',
      channel: '@tech_insights_ai',
      followers: '145K Followers',
      quote: 'The AI Reels pack helped me scale from 5K to 100K followers in just 45 days. The 9:16 framing and audio syncing are top tier.',
      metric: '+95K Followers in 30 Days',
    },
    {
      name: 'Pooja Kashyap',
      channel: '@daily_motivation_hub',
      followers: '280K Followers',
      quote: 'I purchased the Reseller Rights plan and started selling niche reels to agency clients. Made back my investment 10x in the first week.',
      metric: '₹45,000+ Resale Revenue',
    },
    {
      name: 'Rohan Mehra',
      channel: '@satisfying_daily_viral',
      followers: '520K Followers',
      quote: 'High retention is guaranteed. My average watch percentage jumped from 60% to 110% on YouTube Shorts with the ASMR pack.',
      metric: '8.4M Views on Single Short',
    },
  ];

  return (
    <section className="vz-section-muted py-14 sm:py-16 [contain:layout_style]">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        {/* Centered Editorial Heading */}
        <div className="text-center max-w-2xl mx-auto mb-10 space-y-2">
          <span className="vz-eyebrow block">PROVEN RESULTS • CREATOR PROOF</span>
          <h2 className="font-display text-2xl sm:text-4xl font-bold text-zinc-950 tracking-tight">
            Creator Growth in Real Numbers
          </h2>
          <p className="text-xs sm:text-sm text-zinc-500 font-normal">
            See how creators and page owners are scaling consistently with our ready-to-post reels.
          </p>
        </div>

        {/* Stats 4-Grid (Crisp Reference Cards) */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mb-10">
          {stats.map((stat, i) => {
            const Icon = stat.icon;
            return (
              <div
                key={i}
                className="vz-card p-6 text-center flex flex-col items-center justify-center space-y-2"
              >
                <div className={`w-10 h-10 rounded-lg flex items-center justify-center ${stat.color} mb-1`}>
                  <Icon className="w-5 h-5" />
                </div>
                <div className="font-display text-2xl sm:text-3xl font-bold text-zinc-950">{stat.value}</div>
                <div className="text-xs font-medium text-zinc-500">{stat.label}</div>
              </div>
            );
          })}
        </div>

        {/* Testimonial Cards */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 sm:gap-5">
          {testimonials.map((t, i) => (
            <div
              key={i}
              className="vz-card p-6 flex flex-col justify-between space-y-4"
            >
              <div className="space-y-3">
                <div className="inline-block px-2.5 py-0.5 rounded text-[10.5px] font-bold uppercase tracking-wider bg-emerald-50 text-emerald-700 border border-emerald-200">
                  {t.metric}
                </div>
                <p className="text-[13.5px] text-zinc-700 font-normal leading-relaxed">
                  &ldquo;{t.quote}&rdquo;
                </p>
              </div>

              <div className="pt-4 border-t border-zinc-100 flex items-center justify-between">
                <div>
                  <h3 className="font-display font-bold text-sm text-zinc-950">{t.name}</h3>
                  <p className="text-xs text-red-600 font-semibold">{t.channel}</p>
                </div>
                <span className="text-xs font-semibold text-zinc-500">{t.followers}</span>
              </div>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}

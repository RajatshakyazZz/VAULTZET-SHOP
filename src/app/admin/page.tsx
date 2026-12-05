import Link from 'next/link';
import { ArrowRight, ExternalLink } from 'lucide-react';
import { DEFAULT_GROWTH_PROOF_SLUG } from '@/lib/growthScreenshots';

export default function AdminHubPage() {
  return (
    <div className="min-h-screen bg-transparent text-zinc-900 p-4 sm:p-8">
      <div className="max-w-5xl mx-auto space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-6 border-b border-zinc-200">
          <div>
            <span className="vz-eyebrow block">VAULTZET STORE ADMIN</span>
            <h1 className="font-display text-2xl sm:text-3xl font-bold text-zinc-950 tracking-tight mt-1">
              Control Center<span className="text-red-600">.</span>
            </h1>
            <p className="text-xs sm:text-sm text-zinc-500 mt-1">
              Manage orders, reseller payouts, growth proof screenshots, WhatsApp broadcasts, and full sales analytics.
            </p>
          </div>
          <div className="flex items-center gap-2 self-start sm:self-auto">
            <a
              href="https://adminp.vaultzet.shop"
              target="_blank"
              rel="noopener noreferrer"
              className="px-4 py-2 rounded-md bg-red-600 hover:bg-red-700 text-xs font-bold text-white inline-flex items-center gap-1.5 transition-colors"
            >
              <span>Sales Portal</span>
              <ExternalLink className="w-3.5 h-3.5" />
            </a>
            <Link
              href="/"
              className="px-4 py-2 rounded-md bg-white hover:bg-zinc-100 border border-zinc-200 text-xs font-bold text-zinc-900 inline-flex items-center gap-1.5 transition-colors"
            >
              <span>Back to Store</span>
              <ExternalLink className="w-3.5 h-3.5 text-zinc-400" />
            </Link>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          <a
            href="https://adminp.vaultzet.shop"
            target="_blank"
            rel="noopener noreferrer"
            className="group p-6 rounded-lg bg-white border border-zinc-200 hover:border-red-300 transition-colors shadow-xs flex flex-col justify-between gap-5"
          >
            <div>
              <span className="vz-eyebrow block">ANALYTICS &amp; ADS</span>
              <h2 className="font-display text-lg font-bold text-zinc-950 mt-1.5">
                Full Sales &amp; Analytics Portal
              </h2>
              <p className="text-xs sm:text-sm text-zinc-600 mt-1.5 leading-relaxed">
                Revenue charts, Meta Ads attribution, ROAS calculator, products, coupons, and WhatsApp cart recovery.
              </p>
            </div>
            <span className="text-xs font-bold text-red-600 inline-flex items-center gap-1.5 group-hover:translate-x-0.5 transition-transform">
              <span>Open adminp.vaultzet.shop</span>
              <ExternalLink className="w-3.5 h-3.5" />
            </span>
          </a>

          <Link
            href="/admin/orders"
            className="group p-6 rounded-lg bg-white border border-zinc-200 hover:border-red-300 transition-colors shadow-xs flex flex-col justify-between gap-5"
          >
            <div>
              <span className="vz-eyebrow block">FULFILLMENT • RESEND MAIL</span>
              <h2 className="font-display text-lg font-bold text-zinc-950 mt-1.5">
                Pending Orders &amp; Resend Email
              </h2>
              <p className="text-xs sm:text-sm text-zinc-600 mt-1.5 leading-relaxed">
                Send Google Drive delivery emails via Resend to pending orders, edit typo emails, and sync Cashfree status.
              </p>
            </div>
            <span className="text-xs font-bold text-red-600 inline-flex items-center gap-1.5 group-hover:translate-x-0.5 transition-transform">
              <span>Manage Orders</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </span>
          </Link>

          <Link
            href="/admin/resellers"
            className="group p-6 rounded-lg bg-white border border-zinc-200 hover:border-red-300 transition-colors shadow-xs flex flex-col justify-between gap-5"
          >
            <div>
              <span className="vz-eyebrow block">PARTNERS &amp; PAYOUTS</span>
              <h2 className="font-display text-lg font-bold text-zinc-950 mt-1.5">
                Resell &amp; Earn Admin
              </h2>
              <p className="text-xs sm:text-sm text-zinc-600 mt-1.5 leading-relaxed">
                Manage resellers, withdrawal requests, product listings, and global commission settings.
              </p>
            </div>
            <span className="text-xs font-bold text-red-600 inline-flex items-center gap-1.5 group-hover:translate-x-0.5 transition-transform">
              <span>Open Reseller Control</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </span>
          </Link>

          <Link
            href="/admin/growth-proof"
            className="group p-6 rounded-lg bg-white border border-zinc-200 hover:border-red-300 transition-colors shadow-xs flex flex-col justify-between gap-5"
          >
            <div>
              <span className="vz-eyebrow block">CONVERSION ASSETS</span>
              <h2 className="font-display text-lg font-bold text-zinc-950 mt-1.5">
                Growth Page Screenshots
              </h2>
              <p className="text-xs sm:text-sm text-zinc-600 mt-1.5 leading-relaxed">
                Upload Instagram / YouTube Insights proof screenshots for ad landing pages.
              </p>
            </div>
            <span className="text-xs font-bold text-red-600 inline-flex items-center gap-1.5 group-hover:translate-x-0.5 transition-transform">
              <span>Open Screenshot Uploader</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </span>
          </Link>

          <Link
            href="/admin/kids-sheet"
            className="group p-6 rounded-lg bg-white border border-zinc-200 hover:border-red-300 transition-colors shadow-xs flex flex-col justify-between gap-5"
          >
            <div>
              <span className="vz-eyebrow block">FUNNEL EDITOR • /KIDS-SHEET</span>
              <h2 className="font-display text-lg font-bold text-zinc-950 mt-1.5">
                Kids Worksheets Landing Editor
              </h2>
              <p className="text-xs sm:text-sm text-zinc-600 mt-1.5 leading-relaxed">
                Edit all copy, prices, screenshots, bonuses, classes, FAQs, Google Drive links &amp; optional Pixel for /kids-sheet.
              </p>
            </div>
            <span className="text-xs font-bold text-red-600 inline-flex items-center gap-1.5 group-hover:translate-x-0.5 transition-transform">
              <span>Edit /kids-sheet Page</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </span>
          </Link>

          <Link
            href="/broad"
            className="group p-6 rounded-lg bg-white border border-zinc-200 hover:border-red-300 transition-colors shadow-xs flex flex-col justify-between gap-5"
          >
            <div>
              <span className="vz-eyebrow block">BROADCAST CRM</span>
              <h2 className="font-display text-lg font-bold text-zinc-950 mt-1.5">
                WhatsApp Broadcast Tool
              </h2>
              <p className="text-xs sm:text-sm text-zinc-600 mt-1.5 leading-relaxed">
                Protected buyer list for targeted 1-click WhatsApp new-bundle announcements.
              </p>
            </div>
            <span className="text-xs font-bold text-red-600 inline-flex items-center gap-1.5 group-hover:translate-x-0.5 transition-transform">
              <span>Open Broadcast Tool</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </span>
          </Link>

          <Link
            href="/admin/whatsapp-delivery"
            className="group p-6 rounded-lg bg-white border border-emerald-200 hover:border-emerald-400 transition-colors shadow-xs flex flex-col justify-between gap-5"
          >
            <div>
              <span className="vz-eyebrow block text-emerald-700">META CLOUD API • AUTO</span>
              <h2 className="font-display text-lg font-bold text-zinc-950 mt-1.5">
                Auto WhatsApp Order Delivery
              </h2>
              <p className="text-xs sm:text-sm text-zinc-600 mt-1.5 leading-relaxed">
                Automatically send Thank-You Note + Google Drive bundle links on buyer&apos;s phone right after payment success.
              </p>
            </div>
            <span className="text-xs font-bold text-emerald-700 inline-flex items-center gap-1.5 group-hover:translate-x-0.5 transition-transform">
              <span>Configure &amp; Test WhatsApp API</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </span>
          </Link>
        </div>

        <div className="p-4 rounded-lg bg-white border border-zinc-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3 shadow-xs">
          <div>
            <p className="text-xs font-bold text-zinc-900">
              Sheru Bhai Paid Ad Landing Page (Admin Preview Mode)
            </p>
            <p className="text-[11px] text-zinc-500 mt-0.5">
              Includes interactive video samples, 2 free bonus packs, growth proof, and exclusive bundle bump.
            </p>
          </div>
          <Link
            href={`/product/${DEFAULT_GROWTH_PROOF_SLUG}?admin=1`}
            target="_blank"
            className="px-4 py-2 rounded-md bg-zinc-950 hover:bg-zinc-800 text-white text-xs font-bold inline-flex items-center justify-center gap-1.5 shrink-0 transition-colors"
          >
            <span>Open Live Page</span>
            <ExternalLink className="w-3.5 h-3.5" />
          </Link>
        </div>
      </div>
    </div>
  );
}

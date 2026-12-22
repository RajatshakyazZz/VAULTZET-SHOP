import React, { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import {
  FileText,
  Upload,
  Plus,
  ExternalLink,
  Film,
  Video,
  Play,
  Check,
  X,
  Trash2,
  Eye,
  Link2,
  FolderOpen,
  Image as ImageIcon,
  Sparkles,
  Heart,
  Radio,
} from 'lucide-react';
import { portalApi } from '../api/client';
import { ContentItem, ReelItem, Product } from '../api/types';
import { formatDate } from '../lib/utils';
import { useToast } from '../context/ToastContext';
import DataTable, { Column } from '../components/common/DataTable';

export default function Content() {
  const queryClient = useQueryClient();
  const { success, error } = useToast();
  const [activeTab, setActiveTab] = useState<'reels' | 'pages'>('reels');
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [activePreviewReel, setActivePreviewReel] = useState<ReelItem | null>(null);

  // Form State for Adding / Uploading Reel
  const [reelForm, setReelForm] = useState({
    title: '',
    videoUrl: '',
    poster: '',
    category: 'AI Reels',
    bundleSlug: '',
    bundleTitle: '',
    bundlePrice: 59,
    bundleOriginalPrice: 499,
    reelCount: 1000,
    isActive: true,
    likes: 0,
    views: 15,
  });

  // Query: Pages & Content
  const { data: contentList = [], isLoading: isPagesLoading } = useQuery({
    queryKey: ['content'],
    queryFn: () => portalApi.getContent(),
  });

  // Query: Store Reels
  const { data: reelsList = [], isLoading: isReelsLoading } = useQuery({
    queryKey: ['reels'],
    queryFn: () => portalApi.getReels(),
  });

  // Query: Products (for linking bundle to reel)
  const { data: productsList = [] } = useQuery({
    queryKey: ['products'],
    queryFn: () => portalApi.getProducts(),
  });

  // Parse video URL to detect YouTube vs Direct
  const parsedVideo = portalApi.parseVideoUrl(reelForm.videoUrl);

  // Auto-fill poster from YouTube if available
  const handleVideoUrlChange = (url: string) => {
    const parsed = portalApi.parseVideoUrl(url);
    setReelForm((prev) => {
      let nextPoster = prev.poster;
      if (!nextPoster && parsed.youtubeId) {
        nextPoster = `https://img.youtube.com/vi/${parsed.youtubeId}/hqdefault.jpg`;
      }
      return {
        ...prev,
        videoUrl: url,
        poster: nextPoster,
      };
    });
  };

  // Direct video file upload from local machine
  const handleDirectVideoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    try {
      const res = await portalApi.uploadMedia(file);
      setReelForm((prev) => ({
        ...prev,
        videoUrl: res.url,
        title: prev.title || file.name.replace(/\.[^/.]+$/, ''),
      }));
      success('Video File Loaded', `${file.name} ready to publish.`);
    } catch {
      error('Upload Failed', 'Could not load video file.');
    }
  };

  // Create Reel Mutation
  const createReelMutation = useMutation({
    mutationFn: (reel: Partial<ReelItem>) => portalApi.createReel(reel),
    onSuccess: (created) => {
      queryClient.setQueryData(['reels'], (old: ReelItem[] = []) => [created, ...old]);
      success('Reel Published', `"${created.title}" is now active in your store's Reels feed!`);
      setIsModalOpen(false);
      setReelForm({
        title: '',
        videoUrl: '',
        poster: '',
        category: 'AI Reels',
        bundleSlug: '',
        bundleTitle: '',
        bundlePrice: 59,
        bundleOriginalPrice: 499,
        reelCount: 1000,
        isActive: true,
        likes: 0,
        views: 15,
      });
    },
    onError: (err: any) => error('Creation Failed', err.message || 'Could not save reel.'),
  });

  // Delete Reel Mutation
  const deleteReelMutation = useMutation({
    mutationFn: (id: string) => portalApi.deleteReel(id),
    onSuccess: (_, deletedId) => {
      queryClient.setQueryData(['reels'], (old: ReelItem[] = []) =>
        old.filter((r) => r.id !== deletedId)
      );
      success('Reel Removed', 'Reel removed from storefront.');
    },
    onError: (err: any) => error('Delete Failed', err.message || 'Could not delete reel.'),
  });

  // Toggle Active Status Mutation
  const toggleReelMutation = useMutation({
    mutationFn: ({ id, isActive }: { id: string; isActive: boolean }) =>
      portalApi.updateReel(id, { isActive }),
    onSuccess: (updated) => {
      queryClient.setQueryData(['reels'], (old: ReelItem[] = []) =>
        old.map((r) => (r.id === updated.id ? { ...r, isActive: updated.isActive } : r))
      );
      success(
        updated.isActive ? 'Reel Enabled' : 'Reel Hidden',
        `Reel is now ${updated.isActive ? 'live' : 'hidden'} on store.`
      );
    },
  });

  const handleSubmitReel = (e: React.FormEvent) => {
    e.preventDefault();
    if (!reelForm.title.trim() || !reelForm.videoUrl.trim()) {
      error('Missing Details', 'Title and Video URL are required.');
      return;
    }

    createReelMutation.mutate({
      title: reelForm.title.trim(),
      videoUrl: reelForm.videoUrl.trim(),
      poster: reelForm.poster.trim(),
      category: reelForm.category,
      bundleSlug: reelForm.bundleSlug || undefined,
      bundleTitle: reelForm.bundleTitle || undefined,
      bundlePrice: Number(reelForm.bundlePrice || 59),
      bundleOriginalPrice: Number(reelForm.bundleOriginalPrice || 499),
      reelCount: Number(reelForm.reelCount || 1000),
      isActive: reelForm.isActive,
      likes: Number(reelForm.likes || 0),
      views: Number(reelForm.views || 15),
    });
  };

  const handleSelectProduct = (slug: string) => {
    const prod = productsList.find((p) => p.slug === slug);
    if (prod) {
      setReelForm((prev) => ({
        ...prev,
        bundleSlug: prod.slug,
        bundleTitle: prod.name,
        bundlePrice: prod.price,
        bundleOriginalPrice: prod.regular_price || prod.price * 5,
        reelCount: prod.reel_count || 1000,
        category: prod.categories?.[0] || prev.category,
      }));
    } else {
      setReelForm((prev) => ({
        ...prev,
        bundleSlug: '',
        bundleTitle: '',
      }));
    }
  };

  const pageColumns: Column<ContentItem>[] = [
    {
      header: 'Title & Slug',
      accessorKey: 'title',
      cell: (item) => (
        <div>
          <div className="font-bold text-zinc-950 text-xs">{item.title}</div>
          <div className="text-[11px] text-zinc-500 font-mono">/{item.slug}</div>
        </div>
      ),
    },
    {
      header: 'Type',
      cell: (item) => (
        <span className="px-2 py-0.5 rounded-md text-[10px] font-black uppercase tracking-wider bg-zinc-100 text-red-600 border border-zinc-300">
          {item.type}
        </span>
      ),
    },
    {
      header: 'Status',
      cell: (item) => (
        <span
          className={`px-2 py-0.5 rounded-md text-[10px] font-black uppercase tracking-wider ${
            item.status === 'publish'
              ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
              : 'bg-amber-50 text-amber-700 border border-amber-200'
          }`}
        >
          {item.status}
        </span>
      ),
    },
    {
      header: 'Last Modified',
      cell: (item) => <span className="text-zinc-500 text-xs">{formatDate(item.date_modified)}</span>,
    },
    {
      header: 'View on Store',
      cell: (item) => (
        <a
          href={`https://vaultzet.shop/${item.slug}`}
          target="_blank"
          rel="noopener noreferrer"
          className="p-1.5 rounded-lg bg-zinc-100 text-zinc-700 hover:text-zinc-950 hover:bg-zinc-200 transition-colors inline-block"
        >
          <ExternalLink className="w-3.5 h-3.5" />
        </a>
      ),
    },
  ];

  return (
    <div className="space-y-6">
      
      {/* Top Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-black text-zinc-950 tracking-tight flex items-center gap-3">
            <span>Content & Video Reels</span>
            <span className="text-xs px-2.5 py-0.5 rounded bg-red-50 text-red-600 font-bold border border-red-200">
              Live Feed
            </span>
          </h1>
          <p className="text-xs sm:text-sm text-zinc-500 font-medium mt-0.5">
            Manage your store's video reels feed (YouTube Shorts, YouTube videos & hosted MP4 streams), plus legal pages.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          {/* Add Reel Button */}
          <button
            onClick={() => setIsModalOpen(true)}
            className="bg-red-600 hover:bg-red-700 px-4 py-2.5 rounded-md text-white font-bold text-xs flex items-center gap-2 shadow-lg transition-all hover:scale-[1.02] active:scale-[0.98]"
          >
            <Plus className="w-4 h-4" />
            <span>+ Add / Upload Reel</span>
          </button>

          {/* View Live Store Reels Feed */}
          <a
            href="https://vaultzet.shop/reels"
            target="_blank"
            rel="noopener noreferrer"
            className="px-3.5 py-2 rounded-md bg-white border border-zinc-200 hover:border-zinc-300 text-zinc-700 hover:text-zinc-950 text-xs font-bold transition-all flex items-center gap-1.5"
          >
            <span>Live Feed</span>
            <ExternalLink className="w-3.5 h-3.5 text-red-600" />
          </a>
        </div>
      </div>

      {/* Tabs Switcher */}
      <div className="flex items-center gap-3 border-b border-zinc-200 pb-3">
        <button
          onClick={() => setActiveTab('reels')}
          className={`flex items-center gap-2 px-4 py-2 rounded-md text-xs font-bold transition-all ${
            activeTab === 'reels'
              ? 'bg-red-600 text-white shadow-md'
              : 'text-zinc-500 hover:text-zinc-950 bg-white hover:bg-zinc-100'
          }`}
        >
          <Film className="w-4 h-4" />
          <span>Reels Feed & Video Previews ({reelsList.length})</span>
        </button>

        <button
          onClick={() => setActiveTab('pages')}
          className={`flex items-center gap-2 px-4 py-2 rounded-md text-xs font-bold transition-all ${
            activeTab === 'pages'
              ? 'bg-red-600 text-white shadow-md'
              : 'text-zinc-500 hover:text-zinc-950 bg-white hover:bg-zinc-100'
          }`}
        >
          <FileText className="w-4 h-4" />
          <span>Legal Pages & Policies ({contentList.length})</span>
        </button>
      </div>

      {/* TAB 1: REELS MANAGEMENT */}
      {activeTab === 'reels' && (
        <div className="space-y-6">
          
          {/* Quick Info Alert */}
          <div className="bg-white p-4 rounded-lg border border-zinc-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h4 className="text-xs font-bold text-zinc-950">Universal Video Player Active</h4>
              <p className="text-[11px] text-zinc-500 mt-0.5">
                You can input <strong>YouTube Shorts</strong>, standard <strong>YouTube links</strong>, or direct <strong>hosted MP4 URLs</strong>. They play smoothly on the homepage and at <code className="text-red-600">/reels</code>.
              </p>
            </div>

            <button
              onClick={() => setIsModalOpen(true)}
              className="px-3.5 py-1.5 rounded-md bg-red-600 hover:bg-red-700 text-white text-xs font-bold shrink-0 self-start sm:self-auto"
            >
              Add Video Now
            </button>
          </div>

          {/* Reels Cards Grid */}
          {isReelsLoading ? (
            <div className="p-12 text-center text-xs text-zinc-500">Loading reels from Firestore...</div>
          ) : reelsList.length === 0 ? (
            <div className="p-12 text-center rounded-lg bg-white border border-zinc-200 space-y-3">
              <Film className="w-10 h-10 text-zinc-500 mx-auto" />
              <h3 className="text-sm font-bold text-zinc-950">No Video Reels Added Yet</h3>
              <p className="text-xs text-zinc-500 max-w-sm mx-auto">
                Add your first YouTube Short or hosted video reel to show in your store's vertical video feed.
              </p>
              <button
                onClick={() => setIsModalOpen(true)}
                className="px-4 py-2 rounded-md bg-red-600 text-white text-xs font-bold hover:bg-red-700"
              >
                + Add First Reel
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-5">
              {reelsList.map((reel) => {
                const isYt = reel.videoType === 'youtube' || reel.youtubeId;
                const embedPreviewUrl = isYt && reel.youtubeId
                  ? `https://www.youtube-nocookie.com/embed/${reel.youtubeId}?autoplay=1&mute=1&loop=1&playlist=${reel.youtubeId}&controls=1`
                  : null;

                return (
                  <div
                    key={reel.id}
                    className={`rounded-lg bg-white border transition-all overflow-hidden flex flex-col justify-between group ${
                      reel.isActive ? 'border-zinc-200 hover:border-red-300' : 'border-red-200 opacity-70'
                    }`}
                  >
                    {/* Video / Poster Frame (9:16 vertical ratio) */}
                    <div className="relative aspect-[9/16] bg-black overflow-hidden flex items-center justify-center">
                      {activePreviewReel?.id === reel.id ? (
                        isYt && embedPreviewUrl ? (
                          <iframe
                            src={embedPreviewUrl}
                            className="w-full h-full border-0"
                            allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                            allowFullScreen
                          />
                        ) : (
                          <video
                            src={reel.videoUrl}
                            autoPlay
                            controls
                            playsInline
                            className="w-full h-full object-cover"
                          />
                        )
                      ) : (
                        <>
                          <img
                            src={
                              reel.poster ||
                              (reel.youtubeId
                                ? `https://img.youtube.com/vi/${reel.youtubeId}/hqdefault.jpg`
                                : 'https://images.unsplash.com/photo-1618005182384-a83a8bd57fbe?w=600')
                            }
                            alt={reel.title}
                            className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                            onError={(e) => {
                              (e.target as HTMLImageElement).src =
                                'https://images.unsplash.com/photo-1618005182384-a83a8bd57fbe?w=600';
                            }}
                          />
                          {/* Play Overlay */}
                          <div
                            onClick={() => setActivePreviewReel(reel)}
                            className="absolute inset-0 bg-black/40 hover:bg-black/20 flex items-center justify-center cursor-pointer transition-colors"
                          >
                            <div className="w-11 h-11 rounded-md bg-zinc-950/90 text-white flex items-center justify-center shadow-md group-hover:scale-105 transition-transform">
                              <Play className="w-5 h-5 fill-white ml-0.5" />
                            </div>
                          </div>
                        </>
                      )}

                      {/* Badges on Top */}
                      <div className="absolute top-3 left-3 right-3 flex items-center justify-between pointer-events-none">
                        <span
                          className={`px-2 py-0.5 rounded text-[10px] font-bold uppercase tracking-wider ${
                            isYt
                              ? 'bg-red-600 text-white'
                              : 'bg-zinc-950/85 text-white'
                          }`}
                        >
                          {isYt ? 'YouTube' : 'Direct Video'}
                        </span>

                        <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-zinc-950/85 text-white">
                          {reel.category || 'Reel'}
                        </span>
                      </div>

                      {/* Close player button if playing */}
                      {activePreviewReel?.id === reel.id && (
                        <button
                          onClick={() => setActivePreviewReel(null)}
                          className="absolute top-3 right-3 p-1.5 rounded-full bg-black/80 text-white hover:bg-black z-30"
                          title="Close Player"
                        >
                          <X className="w-4 h-4" />
                        </button>
                      )}
                    </div>

                    {/* Card Content & Actions */}
                    <div className="p-4 space-y-3">
                      <div>
                        <h3 className="font-bold text-zinc-950 text-xs line-clamp-1">{reel.title}</h3>
                        {reel.bundleTitle && (
                          <p className="text-[11px] text-red-600 font-medium truncate mt-0.5">
                            Linked: {reel.bundleTitle} (₹{reel.bundlePrice})
                          </p>
                        )}
                      </div>

                      {/* Status & Stats */}
                      <div className="flex items-center justify-between pt-2 border-t border-zinc-200 text-[11px] text-zinc-500">
                        <div className="flex items-center gap-1">
                          <Heart className="w-3.5 h-3.5 text-red-700 fill-rose-500" />
                          <span>{reel.likes || 1200}</span>
                        </div>

                        {/* Status Toggle */}
                        <button
                          onClick={() =>
                            toggleReelMutation.mutate({ id: reel.id, isActive: !reel.isActive })
                          }
                          className={`px-2 py-0.5 rounded-md text-[10px] font-black uppercase transition-colors ${
                            reel.isActive
                              ? 'bg-emerald-50 text-emerald-700 hover:bg-emerald-50'
                              : 'bg-red-50 text-red-700 hover:bg-red-50'
                          }`}
                        >
                          {reel.isActive ? 'Active' : 'Hidden'}
                        </button>
                      </div>

                      {/* Action Bar */}
                      <div className="flex items-center justify-between gap-2 pt-2">
                        <a
                          href="https://vaultzet.shop/reels"
                          target="_blank"
                          rel="noopener noreferrer"
                          className="text-[11px] font-bold text-zinc-500 hover:text-zinc-950 flex items-center gap-1"
                        >
                          <span>Test on Feed</span>
                          <ExternalLink className="w-3 h-3" />
                        </a>

                        <button
                          onClick={() => {
                            if (confirm(`Delete reel "${reel.title}"?`)) {
                              deleteReelMutation.mutate(reel.id);
                            }
                          }}
                          className="p-1.5 rounded-lg bg-red-50 text-red-700 hover:bg-red-50 transition-colors"
                          title="Delete Reel"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>

                    </div>
                  </div>
                );
              })}
            </div>
          )}

        </div>
      )}

      {/* TAB 2: LEGAL PAGES & CONTENT */}
      {activeTab === 'pages' && (
        <DataTable
          columns={pageColumns}
          data={contentList}
          searchKey="title"
          searchPlaceholder="Search legal pages or articles..."
          isLoading={isPagesLoading}
        />
      )}

      {/* MODAL: ADD / UPLOAD NEW REEL */}
      {isModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-zinc-950/45 backdrop-blur-xs overflow-y-auto">
          <div className="relative w-full max-w-2xl bg-white border border-zinc-200 rounded-lg p-6 sm:p-8 shadow-xl my-8">
            <button
              onClick={() => setIsModalOpen(false)}
              className="absolute top-5 right-5 p-2 rounded-md text-zinc-500 hover:text-zinc-950 hover:bg-zinc-100 transition-colors"
            >
              <X className="w-5 h-5" />
            </button>

            <div className="mb-6">
              <span className="vz-eyebrow block">NEW REEL</span>
              <h3 className="font-display text-xl font-bold text-zinc-950 mt-0.5">Add Video Reel to Store Feed</h3>
              <p className="text-xs text-zinc-500 mt-0.5">
                Input YouTube Shorts, YouTube URL or direct MP4 video link to stream in Reels section
              </p>
            </div>

            <form onSubmit={handleSubmitReel} className="space-y-5">
              
              {/* 1. Title */}
              <div>
                <label className="block text-xs font-bold text-zinc-700 mb-1.5">
                  Reel Title *
                </label>
                <input
                  type="text"
                  required
                  placeholder="e.g. 1000+ Ulti Dunia Twisted World Viral Reel"
                  value={reelForm.title}
                  onChange={(e) => setReelForm((prev) => ({ ...prev, title: e.target.value }))}
                  className="w-full px-3.5 py-2.5 rounded-md bg-zinc-50 border border-zinc-200 focus:border-red-600 text-sm font-semibold text-zinc-950 focus:outline-none"
                />
              </div>

              {/* 2. Video Link (YouTube Shorts / Hosted Video URL) */}
              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <label className="block text-xs font-bold text-zinc-700">
                    Video URL (YouTube or Hosted Video) *
                  </label>
                  <label className="cursor-pointer text-[11px] font-bold text-red-600 hover:underline flex items-center gap-1">
                    <Upload className="w-3 h-3" />
                    <span>Or Pick Local Video File</span>
                    <input
                      type="file"
                      accept="video/mp4,video/webm,video/*"
                      onChange={handleDirectVideoUpload}
                      className="hidden"
                    />
                  </label>
                </div>

                <div className="flex items-center rounded-md bg-zinc-50 border border-zinc-200 focus-within:border-red-200 px-3 py-2.5">
                  <Link2 className="w-4 h-4 text-red-600 mr-2 shrink-0" />
                  <input
                    type="url"
                    required
                    placeholder="https://www.youtube.com/shorts/... OR https://.../video.mp4"
                    value={reelForm.videoUrl}
                    onChange={(e) => handleVideoUrlChange(e.target.value)}
                    className="w-full bg-transparent text-xs text-zinc-950 placeholder-zinc-400 focus:outline-none"
                  />
                </div>

                {/* Video Type Detection Indicator */}
                {reelForm.videoUrl && (
                  <div className="mt-2 flex items-center gap-2 text-xs">
                    <span
                      className={`px-2 py-0.5 rounded-md font-bold uppercase text-[10px] ${
                        parsedVideo.videoType === 'youtube'
                          ? 'bg-red-50 text-red-700 border border-red-200'
                          : 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                      }`}
                    >
                      {parsedVideo.videoType === 'youtube'
                        ? `YouTube Detected (${parsedVideo.youtubeId})`
                        : 'Direct Hosted Video Stream'}
                    </span>
                    <span className="text-[11px] text-zinc-500">
                      Plays natively in 9:16 vertical feed
                    </span>
                  </div>
                )}
              </div>

              {/* 3. Live Video Preview Inside Modal */}
              {reelForm.videoUrl && (
                <div className="p-3.5 rounded-lg bg-zinc-50 border border-zinc-200 space-y-2">
                  <div className="text-[11px] font-bold text-zinc-500">Live Video Preview:</div>
                  <div className="w-44 aspect-[9/16] mx-auto rounded-lg overflow-hidden bg-black border border-zinc-300 shadow-md">
                    {parsedVideo.videoType === 'youtube' && parsedVideo.embedUrl ? (
                      <iframe
                        src={parsedVideo.embedUrl}
                        className="w-full h-full"
                        allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                        allowFullScreen
                      />
                    ) : (
                      <video
                        src={reelForm.videoUrl}
                        controls
                        playsInline
                        className="w-full h-full object-cover"
                      />
                    )}
                  </div>
                </div>
              )}

              {/* 4. Thumbnail / Poster Image URL */}
              <div>
                <label className="block text-xs font-bold text-zinc-700 mb-1.5">
                  Poster / Thumbnail Image URL
                </label>
                <div className="flex items-center gap-3">
                  <div className="flex-1 flex items-center rounded-md bg-zinc-50 border border-zinc-200 focus-within:border-red-200 px-3 py-2.5">
                    <ImageIcon className="w-4 h-4 text-red-600 mr-2 shrink-0" />
                    <input
                      type="url"
                      placeholder="Auto-detected from YouTube or custom image URL"
                      value={reelForm.poster}
                      onChange={(e) => setReelForm((prev) => ({ ...prev, poster: e.target.value }))}
                      className="w-full bg-transparent text-xs text-zinc-950 placeholder-zinc-400 focus:outline-none"
                    />
                  </div>
                  {reelForm.poster && (
                    <img
                      src={reelForm.poster}
                      alt="Thumbnail Preview"
                      className="w-11 h-11 rounded-md object-cover border border-zinc-300 shrink-0"
                      onError={(e) => {
                        (e.target as HTMLElement).style.display = 'none';
                      }}
                    />
                  )}
                </div>
              </div>

              {/* 5. Category & Linked Bundle */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-bold text-zinc-700 mb-1.5">
                    Category
                  </label>
                  <select
                    value={reelForm.category}
                    onChange={(e) => setReelForm((prev) => ({ ...prev, category: e.target.value }))}
                    className="w-full px-3 py-2.5 rounded-md bg-zinc-50 border border-zinc-200 focus:border-red-600 text-xs font-semibold text-zinc-950 focus:outline-none"
                  >
                    <option value="AI Reels">AI Reels</option>
                    <option value="Luxury & Motivation">Luxury & Motivation</option>
                    <option value="Fitness & Health">Fitness & Health</option>
                    <option value="Comedy Reels">Comedy Reels</option>
                    <option value="Story Reels">Story Reels</option>
                    <option value="Street Food">Street Food</option>
                    <option value="Animals Reels">Animals Reels</option>
                    <option value="Sanatan & Spiritual">Sanatan & Spiritual</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-bold text-zinc-700 mb-1.5">
                    Attach to Product Bundle (For Direct "Buy Now")
                  </label>
                  <select
                    value={reelForm.bundleSlug}
                    onChange={(e) => handleSelectProduct(e.target.value)}
                    className="w-full px-3 py-2.5 rounded-md bg-zinc-50 border border-zinc-200 focus:border-red-600 text-xs font-semibold text-zinc-950 focus:outline-none"
                  >
                    <option value="">-- No Attached Bundle --</option>
                    {productsList.map((p) => (
                      <option key={p.id} value={p.slug}>
                        {p.name} (₹{p.price})
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {/* 6. Visibility Status */}
              <div className="flex items-center justify-between p-3.5 rounded-md bg-zinc-50 border border-zinc-200">
                <div>
                  <h4 className="text-xs font-bold text-zinc-950">Reel Feed Visibility</h4>
                  <p className="text-[11px] text-zinc-500">Stream this reel on store homepage and /reels feed</p>
                </div>
                <button
                  type="button"
                  onClick={() => setReelForm((prev) => ({ ...prev, isActive: !prev.isActive }))}
                  className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-colors ${
                    reelForm.isActive
                      ? 'bg-emerald-500 text-white'
                      : 'bg-zinc-100 text-zinc-500'
                  }`}
                >
                  {reelForm.isActive ? 'Active (Live)' : 'Draft (Hidden)'}
                </button>
              </div>

              {/* Action Buttons */}
              <div className="flex items-center justify-end gap-3 pt-3 border-t border-zinc-200">
                <button
                  type="button"
                  onClick={() => setIsModalOpen(false)}
                  className="px-4 py-2 rounded-md bg-zinc-100 hover:bg-zinc-200 text-zinc-700 font-bold text-xs transition-colors"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={createReelMutation.isPending}
                  className="bg-red-600 hover:bg-red-700 px-5 py-2 rounded-md text-white font-bold text-xs flex items-center gap-2 shadow-lg transition-all disabled:opacity-50"
                >
                  {createReelMutation.isPending ? (
                    <span>Publishing Reel...</span>
                  ) : (
                    <>
                      <Check className="w-4 h-4" />
                      <span>Publish Reel to Store</span>
                    </>
                  )}
                </button>
              </div>

            </form>
          </div>
        </div>
      )}

    </div>
  );
}

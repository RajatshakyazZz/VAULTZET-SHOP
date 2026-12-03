import React from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Paintbrush, Check, ArrowUpCircle, ExternalLink } from 'lucide-react';
import { portalApi } from '../api/client';
import { WpTheme } from '../api/types';
import { useToast } from '../context/ToastContext';

export default function Themes() {
  const queryClient = useQueryClient();
  const { success, error } = useToast();

  const { data: themes = [], isLoading } = useQuery({
    queryKey: ['themes'],
    queryFn: () => portalApi.getThemes(),
  });

  const themeMutation = useMutation({
    mutationFn: ({ action, slug }: { action: 'activate' | 'update'; slug: string }) =>
      portalApi.themeAction(action, slug),
    onSuccess: (_, variables) => {
      queryClient.setQueryData(['themes'], (old: WpTheme[] = []) =>
        old.map((t) => ({
          ...t,
          active: t.slug === variables.slug,
          has_update: t.slug === variables.slug ? false : t.has_update,
        }))
      );
      success('Theme Updated', `Theme ${variables.slug} is now active.`);
    },
    onError: () => error('Action Failed', 'Could not activate theme.'),
  });

  return (
    <div className="space-y-6">
      
      <div>
        <h1 className="text-2xl sm:text-3xl font-black text-zinc-950 tracking-tight">
          WordPress Themes Manager
        </h1>
        <p className="text-xs sm:text-sm text-zinc-500 font-medium mt-0.5">
          Manage storefront templates, activate themes, and apply visual layout updates.
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        {themes.map((theme) => (
          <div
            key={theme.slug}
            className={`rounded-lg overflow-hidden border transition-all ${
              theme.active
                ? 'bg-white border-red-200 shadow-lg'
                : 'bg-white border-zinc-200'
            }`}
          >
            {/* Screenshot preview */}
            <div className="relative aspect-video bg-zinc-50 overflow-hidden">
              <img
                src={theme.screenshot}
                alt={theme.name}
                className="w-full h-full object-cover"
              />
              {theme.active && (
                <span className="absolute top-3 left-3 px-2.5 py-1 rounded-lg bg-emerald-600 text-white font-black text-[10px] uppercase tracking-wider shadow-md">
                  Active Storefront Theme
                </span>
              )}
            </div>

            {/* Info */}
            <div className="p-5 space-y-4">
              <div className="flex items-center justify-between">
                <div>
                  <h3 className="font-bold text-zinc-950 text-sm">{theme.name}</h3>
                  <span className="text-[11px] font-mono text-red-600">v{theme.version}</span>
                </div>
              </div>

              <div className="pt-2 border-t border-zinc-200 flex items-center justify-between">
                {theme.active ? (
                  <span className="text-xs font-bold text-emerald-700 flex items-center gap-1">
                    <Check className="w-4 h-4" />
                    <span>Currently Active</span>
                  </span>
                ) : (
                  <button
                    onClick={() => themeMutation.mutate({ action: 'activate', slug: theme.slug })}
                    className="px-4 py-2 rounded-md bg-red-600 hover:bg-red-700 text-white text-xs font-bold transition-all shadow-md"
                  >
                    Activate Theme
                  </button>
                )}

                {theme.has_update && (
                  <button
                    onClick={() => themeMutation.mutate({ action: 'update', slug: theme.slug })}
                    className="px-3 py-1.5 rounded-lg bg-amber-50 hover:bg-amber-50 text-amber-700 border border-amber-200 text-xs font-bold transition-colors flex items-center gap-1"
                  >
                    <ArrowUpCircle className="w-3.5 h-3.5" />
                    <span>Update</span>
                  </button>
                )}
              </div>
            </div>

          </div>
        ))}
      </div>

    </div>
  );
}

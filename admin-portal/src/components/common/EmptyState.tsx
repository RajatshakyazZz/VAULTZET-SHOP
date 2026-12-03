import React from 'react';
import { LucideIcon } from 'lucide-react';

interface EmptyStateProps {
  title: string;
  description: string;
  icon?: LucideIcon;
  actionText?: string;
  onAction?: () => void;
}

export default function EmptyState({
  title,
  description,
  actionText,
  onAction,
}: EmptyStateProps) {
  return (
    <div className="py-14 px-6 text-center rounded-lg bg-white border border-zinc-200 flex flex-col items-center justify-center space-y-3">
      <div className="max-w-sm space-y-1">
        <h4 className="font-display text-sm font-bold text-zinc-950">{title}</h4>
        <p className="text-xs text-zinc-500 leading-relaxed">{description}</p>
      </div>
      {actionText && onAction && (
        <button
          type="button"
          onClick={onAction}
          className="mt-1 px-4 py-2 rounded-md bg-red-600 hover:bg-red-700 text-white text-xs font-bold transition-colors"
        >
          {actionText}
        </button>
      )}
    </div>
  );
}

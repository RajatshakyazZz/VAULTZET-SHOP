import React from 'react';
import { LucideIcon } from 'lucide-react';

interface StatCardProps {
  title: string;
  value: string | number;
  subtitle?: string;
  icon?: LucideIcon;
  trend?: {
    value: string;
    isPositive: boolean;
  };
  color?: 'purple' | 'emerald' | 'amber' | 'rose' | 'blue';
}

export default function StatCard({
  title,
  value,
  subtitle,
  trend,
}: StatCardProps) {
  return (
    <div className="p-4 sm:p-5 rounded-lg bg-white border border-zinc-200 shadow-xs flex flex-col justify-between space-y-2.5 sm:space-y-3 hover:border-zinc-300 transition-colors">
      <div className="flex items-center justify-between gap-2">
        <span className="text-[11px] font-semibold text-zinc-500 uppercase tracking-wider leading-tight">
          {title}
        </span>
        {trend && (
          <span
            className={`text-[11px] font-bold tabular-nums ${
              trend.isPositive ? 'text-emerald-700' : 'text-red-600'
            }`}
          >
            {trend.value}
          </span>
        )}
      </div>

      <div className="space-y-1">
        <div className="font-display text-xl sm:text-3xl font-bold text-zinc-950 tracking-tight truncate tabular-nums">
          {value}
        </div>
        {subtitle && (
          <p className="text-[11px] sm:text-xs text-zinc-500 font-medium truncate">
            {subtitle}
          </p>
        )}
      </div>
    </div>
  );
}

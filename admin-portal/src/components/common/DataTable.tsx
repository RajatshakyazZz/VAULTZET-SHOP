import React, { useState, useMemo, useEffect } from 'react';
import { Search, ChevronLeft, ChevronRight, X } from 'lucide-react';
import EmptyState from './EmptyState';

export interface Column<T> {
  header: string;
  accessorKey?: keyof T;
  cell?: (row: T) => React.ReactNode;
  className?: string;
}

interface DataTableProps<T> {
  columns: Column<T>[];
  data: T[];
  searchKey?: keyof T;
  searchFn?: (row: T, normalizedQuery: string) => boolean;
  searchPlaceholder?: string;
  isLoading?: boolean;
  emptyTitle?: string;
  emptyDescription?: string;
  actions?: React.ReactNode;
  onRowClick?: (row: T) => void;
  pageSize?: number;
}

export default function DataTable<T extends Record<string, any>>({
  columns,
  data,
  searchKey,
  searchFn,
  searchPlaceholder = 'Search records...',
  isLoading = false,
  emptyTitle = 'No Records Found',
  emptyDescription = 'Try adjusting your search filters.',
  actions,
  onRowClick,
  pageSize = 10,
}: DataTableProps<T>) {
  const [searchTerm, setSearchTerm] = useState('');
  const [currentPage, setCurrentPage] = useState(1);

  const filteredData = useMemo(() => {
    if (!searchTerm.trim()) return data;
    const term = searchTerm.toLowerCase().trim();
    return data.filter((item) => {
      if (searchFn) {
        return searchFn(item, term);
      }

      if (searchKey) {
        const val = item[searchKey];
        if (val !== undefined && val !== null && String(val).toLowerCase().includes(term)) {
          return true;
        }
      }

      const name = String(item.name || item.title || '').toLowerCase();
      const slug = String(item.slug || '').toLowerCase();
      const id = String(item.id || '').toLowerCase();
      const cat = Array.isArray(item.categories)
        ? item.categories.join(' ').toLowerCase()
        : String(item.category || '').toLowerCase();
      const tags = Array.isArray(item.tags)
        ? item.tags.join(' ').toLowerCase()
        : String(item.tags || '').toLowerCase();

      const normalizedTerm = term.replace(/[\s-_]+/g, '');
      const normalizedName = name.replace(/[\s-_]+/g, '');
      const normalizedSlug = slug.replace(/[\s-_]+/g, '');

      return (
        name.includes(term) ||
        slug.includes(term) ||
        id.includes(term) ||
        cat.includes(term) ||
        tags.includes(term) ||
        (normalizedTerm && (normalizedName.includes(normalizedTerm) || normalizedSlug.includes(normalizedTerm)))
      );
    });
  }, [data, searchTerm, searchKey, searchFn]);

  const totalPages = Math.ceil(filteredData.length / pageSize) || 1;

  useEffect(() => {
    if (currentPage > totalPages) {
      setCurrentPage(1);
    }
  }, [currentPage, totalPages]);

  const paginatedData = useMemo(() => {
    const start = (currentPage - 1) * pageSize;
    return filteredData.slice(start, start + pageSize);
  }, [filteredData, currentPage, pageSize]);

  const showSearch = Boolean(searchKey || searchFn);

  return (
    <div className="space-y-4">
      {/* Table Toolbar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        {showSearch && (
          <div className="flex items-center gap-2.5 flex-1 max-w-md w-full">
            <div className="relative flex-1">
              <input
                type="text"
                placeholder={searchPlaceholder}
                value={searchTerm}
                onChange={(e) => {
                  setSearchTerm(e.target.value);
                  setCurrentPage(1);
                }}
                className="w-full pl-9 pr-8 py-2 rounded-md bg-white border border-zinc-300 text-xs text-zinc-900 placeholder-zinc-400 focus:outline-none focus:ring-2 focus:ring-red-600/15 focus:border-red-600 transition-colors font-medium"
              />
              <Search className="w-4 h-4 text-zinc-400 absolute left-3 top-2.5 pointer-events-none" />
              {searchTerm && (
                <button
                  type="button"
                  onClick={() => {
                    setSearchTerm('');
                    setCurrentPage(1);
                  }}
                  aria-label="Clear search"
                  className="absolute right-2.5 top-2.5 text-zinc-400 hover:text-zinc-900"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </div>

            {searchTerm.trim() && (
              <span className="text-[11px] font-semibold text-zinc-600 whitespace-nowrap tabular-nums">
                {filteredData.length} match{filteredData.length === 1 ? '' : 'es'}
              </span>
            )}
          </div>
        )}

        {actions && <div className="flex items-center gap-2">{actions}</div>}
      </div>

      {/* Table Wrapper */}
      <div className="rounded-lg bg-white border border-zinc-200 overflow-hidden shadow-xs">
        {isLoading ? (
          <div className="p-16 text-center flex flex-col items-center justify-center space-y-3">
            <div className="w-7 h-7 border-2 border-zinc-200 border-t-red-600 rounded-full animate-spin" />
            <span className="text-xs text-zinc-500 font-semibold">Loading data...</span>
          </div>
        ) : paginatedData.length === 0 ? (
          <EmptyState title={emptyTitle} description={emptyDescription} />
        ) : (
          <div className="overflow-x-auto -mx-0.5 sm:mx-0">
            <table className="w-full text-left border-collapse min-w-[600px] sm:min-w-0">
              <thead>
                <tr className="border-b border-zinc-200 bg-zinc-50">
                  {columns.map((col, idx) => (
                    <th
                      key={idx}
                      className={`px-3.5 sm:px-4 py-3 text-[11px] font-bold uppercase tracking-wider text-zinc-500 whitespace-nowrap ${
                        col.className || ''
                      }`}
                    >
                      {col.header}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-200/80">
                {paginatedData.map((row, rIdx) => (
                  <tr
                    key={rIdx}
                    onClick={() => onRowClick && onRowClick(row)}
                    className={`text-xs text-zinc-800 transition-colors ${
                      onRowClick ? 'cursor-pointer hover:bg-zinc-50' : 'hover:bg-zinc-50/70'
                    }`}
                  >
                    {columns.map((col, cIdx) => (
                      <td key={cIdx} className={`px-3.5 sm:px-4 py-3.5 ${col.className || ''}`}>
                        {col.cell
                          ? col.cell(row)
                          : col.accessorKey
                          ? String(row[col.accessorKey] ?? '—')
                          : '—'}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {/* Pagination Footer */}
        {filteredData.length > pageSize && (
          <div className="px-4 py-3 border-t border-zinc-200 bg-zinc-50/70 flex flex-col sm:flex-row items-center justify-between gap-2.5 text-xs text-zinc-600 font-medium">
            <span className="tabular-nums">
              Showing {(currentPage - 1) * pageSize + 1} to{' '}
              {Math.min(currentPage * pageSize, filteredData.length)} of {filteredData.length}{' '}
              results
            </span>

            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => setCurrentPage((p) => Math.max(p - 1, 1))}
                disabled={currentPage === 1}
                aria-label="Previous page"
                className="p-2 sm:p-1.5 rounded-md border border-zinc-200 bg-white text-zinc-700 disabled:opacity-40 disabled:cursor-not-allowed hover:bg-zinc-100 transition-colors"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>

              <span className="px-2.5 py-1 text-xs font-bold text-zinc-950 tabular-nums">
                {currentPage} / {totalPages}
              </span>

              <button
                type="button"
                onClick={() => setCurrentPage((p) => Math.min(p + 1, totalPages))}
                disabled={currentPage === totalPages}
                aria-label="Next page"
                className="p-2 sm:p-1.5 rounded-md border border-zinc-200 bg-white text-zinc-700 disabled:opacity-40 disabled:cursor-not-allowed hover:bg-zinc-100 transition-colors"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

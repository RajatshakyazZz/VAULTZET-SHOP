import React, { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import {
  Activity,
  ShieldCheck,
  Search,
  Filter,
  RefreshCw,
  Clock,
  User,
  Database,
  ArrowDownToLine,
} from 'lucide-react';
import { getRecentAuditLogs, AdminAuditEntry } from '../lib/firebase';
import { useToast } from '../context/ToastContext';
import { formatDate } from '../lib/utils';

export default function AuditLogs() {
  const { addToast } = useToast();
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedModule, setSelectedModule] = useState('ALL');

  const { data: logs = [], isLoading, refetch, isFetching } = useQuery<AdminAuditEntry[]>({
    queryKey: ['admin-audit-logs'],
    queryFn: () => getRecentAuditLogs(),
    refetchInterval: 15000, // auto-refresh every 15s
  });

  const modules = ['ALL', ...Array.from(new Set(logs.map((l) => l.module).filter(Boolean)))];

  const filteredLogs = logs.filter((log) => {
    const matchesSearch =
      log.adminEmail.toLowerCase().includes(searchTerm.toLowerCase()) ||
      log.details.toLowerCase().includes(searchTerm.toLowerCase()) ||
      log.action.toLowerCase().includes(searchTerm.toLowerCase());
    const matchesModule = selectedModule === 'ALL' || log.module === selectedModule;
    return matchesSearch && matchesModule;
  });

  const handleExport = () => {
    const blob = new Blob([JSON.stringify(logs, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `vaultzet_audit_logs_${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
    addToast({
      type: 'success',
      title: 'Audit Logs Exported',
      message: `Exported ${logs.length} audit entries to JSON.`,
    });
  };

  return (
    <div className="space-y-6 max-w-6xl">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-black text-zinc-950 tracking-tight flex items-center gap-2">
            <Activity className="w-6 h-6 text-red-600" />
            Security & Audit Trail
          </h1>
          <p className="text-sm text-zinc-500 mt-1">
            Immutable admin activity logs streamed live to Firebase Firestore with timestamping and role tracking.
          </p>
        </div>

        <div className="flex items-center gap-2.5">
          <button
            onClick={() => refetch()}
            disabled={isFetching}
            className="flex items-center gap-2 px-3.5 py-2 rounded-md bg-white border border-zinc-300 hover:border-zinc-300 text-zinc-700 text-xs font-bold transition-all disabled:opacity-50"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${isFetching ? 'animate-spin text-red-600' : ''}`} />
            <span>Sync Trail</span>
          </button>

          <button
            onClick={handleExport}
            className="flex items-center gap-2 px-3.5 py-2 rounded-md bg-white hover:bg-zinc-100 text-zinc-900 border border-zinc-200 text-xs font-bold transition-colors"
          >
            <ArrowDownToLine className="w-3.5 h-3.5 text-red-600" />
            <span>Export JSON</span>
          </button>
        </div>
      </div>

      {/* Security Status Card */}
      <div className="p-4 rounded-lg bg-white border border-zinc-200 flex flex-wrap items-center justify-between gap-4">
        <div>
          <div className="text-xs font-bold text-zinc-950 flex items-center gap-2">
            <span className="w-1.5 h-1.5 rounded-full bg-emerald-600 animate-pulse" />
            <span>Firebase Cloud Firestore Auditing</span>
          </div>
          <div className="text-[11px] text-zinc-500 mt-0.5">
            Collection: <code className="text-red-600 font-mono">admin_audit_logs</code> • Retention: 90 Days
          </div>
        </div>

        <div className="flex items-center gap-4 text-xs font-medium text-zinc-500">
          <div>
            Total Entries: <span className="font-bold text-zinc-950">{logs.length}</span>
          </div>
          <div>•</div>
          <div>
            Filter Matches: <span className="font-bold text-red-600">{filteredLogs.length}</span>
          </div>
        </div>
      </div>

      {/* Filters */}
      <div className="flex flex-col sm:flex-row items-center gap-3">
        <div className="relative flex-1 w-full">
          <Search className="w-4 h-4 text-zinc-500 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            placeholder="Search by admin email, action or details..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="w-full pl-9 pr-4 py-2 rounded-md bg-white border border-zinc-200 text-xs text-zinc-950 placeholder-zinc-400 focus:outline-none focus:border-red-600"
          />
        </div>

        <div className="flex items-center gap-2 w-full sm:w-auto">
          <Filter className="w-4 h-4 text-zinc-500" />
          <select
            value={selectedModule}
            onChange={(e) => setSelectedModule(e.target.value)}
            className="px-3 py-2 rounded-md bg-white border border-zinc-200 text-xs text-zinc-700 focus:outline-none focus:border-red-600 font-medium w-full sm:w-auto"
          >
            {modules.map((m) => (
              <option key={m} value={m}>
                {m === 'ALL' ? 'All Modules' : m}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Logs Table */}
      <div className="rounded-lg border border-zinc-200 bg-white overflow-hidden shadow-lg">
        {isLoading ? (
          <div className="p-12 text-center text-zinc-500 text-xs">
            <RefreshCw className="w-6 h-6 animate-spin mx-auto mb-2 text-red-600" />
            Loading live audit logs...
          </div>
        ) : filteredLogs.length === 0 ? (
          <div className="p-12 text-center text-zinc-500 text-xs">No audit log records match your filter criteria.</div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-zinc-50 border-b border-zinc-200 text-[11px] font-black uppercase tracking-wider text-zinc-500">
                <tr>
                  <th className="py-3 px-4">Timestamp</th>
                  <th className="py-3 px-4">Admin Operator</th>
                  <th className="py-3 px-4">Action</th>
                  <th className="py-3 px-4">Module</th>
                  <th className="py-3 px-4">Details</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-200 font-medium">
                {filteredLogs.map((log, idx) => (
                  <tr key={log.id || idx} className="hover:bg-zinc-100 transition-colors">
                    <td className="py-3 px-4 text-zinc-500 whitespace-nowrap">
                      <div className="flex items-center gap-1.5 font-mono text-[11px]">
                        <Clock className="w-3.5 h-3.5 text-zinc-500" />
                        <span>{formatDate(log.timestamp)}</span>
                      </div>
                    </td>

                    <td className="py-3 px-4 whitespace-nowrap">
                      <div className="flex items-center gap-2">
                        <div className="w-6 h-6 rounded-md bg-red-50 text-red-600 flex items-center justify-center font-bold text-[10px]">
                          <User className="w-3 h-3" />
                        </div>
                        <span className="font-semibold text-zinc-950">{log.adminEmail}</span>
                      </div>
                    </td>

                    <td className="py-3 px-4 whitespace-nowrap">
                      <span className="px-2 py-0.5 rounded text-[10px] font-black uppercase tracking-wider bg-zinc-100 text-red-600 border border-zinc-300">
                        {log.action}
                      </span>
                    </td>

                    <td className="py-3 px-4 whitespace-nowrap">
                      <span className="text-xs font-bold text-zinc-700">{log.module}</span>
                    </td>

                    <td className="py-3 px-4 text-zinc-700 max-w-md truncate" title={log.details}>
                      {log.details}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}

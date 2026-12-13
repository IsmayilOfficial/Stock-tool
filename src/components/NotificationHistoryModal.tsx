import { useEffect } from 'react';
import {
  BellRing,
  Download,
  History,
  Trash2,
  TrendingDown,
  TrendingUp,
  X,
} from 'lucide-react';
import {
  NotificationAlertSource,
  NotificationHistoryEntry,
} from '../data/brokers';

interface NotificationHistoryModalProps {
  isOpen: boolean;
  entries: NotificationHistoryEntry[];
  onClose: () => void;
  onClearHistory: () => void;
}

function formatSourceLabel(source: NotificationAlertSource): string {
  switch (source) {
    case 'SPX_ALERT':
      return 'SPX Price Alert';
    case 'STARRED_MOVE':
      return 'Watchlist >2% Move';
    case 'PREVIEW':
      return 'Test Preview';
  }
}

function formatTriggeredTimestamp(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return 'Recent';
  const time = date.toLocaleTimeString('en-US', {
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  });
  const day = date.toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
  });
  return `${day} · ${time}`;
}

function escapeCsvField(value: string): string {
  const normalized = value.replace(/\r?\n/g, ' ');
  return `"${normalized.replace(/"/g, '""')}"`;
}

function exportHistoryToCsv(entries: NotificationHistoryEntry[]): void {
  const headers = [
    'Triggered At (ISO)',
    'Local Time',
    'Source',
    'Direction',
    'Alert Title',
    'Details',
  ];

  const rows = entries.map((entry) => {
    const localTime = formatTriggeredTimestamp(entry.triggeredAt);
    return [
      escapeCsvField(entry.triggeredAt),
      escapeCsvField(localTime),
      escapeCsvField(formatSourceLabel(entry.source)),
      escapeCsvField(entry.direction === 'above' ? 'Upward / Above' : 'Downward / Below'),
      escapeCsvField(entry.title),
      escapeCsvField(entry.detail),
    ].join(',');
  });

  const csvContent = `\uFEFF${[headers.map(escapeCsvField).join(','), ...rows].join('\r\n')}`;
  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);

  const dateStamp = new Date().toISOString().slice(0, 10);
  const link = document.createElement('a');
  link.href = url;
  link.setAttribute('download', `brokerhub-notification-history-${dateStamp}.csv`);
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

export function NotificationHistoryModal({
  isOpen,
  entries,
  onClose,
  onClearHistory,
}: NotificationHistoryModalProps) {
  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-xs p-4"
      onClick={onClose}
      role="presentation"
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="notification-history-title"
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-xl max-h-[85vh] flex flex-col rounded-xl border border-[#2B384B] bg-[#11161F] shadow-2xl overflow-hidden"
      >
        <div className="flex items-center justify-between gap-3 border-b border-[#1E293B] bg-[#161D28] px-5 py-4">
          <div className="flex items-center gap-2.5">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#10B981]/15 text-[#34D399]">
              <History className="h-4 w-4" aria-hidden="true" />
            </div>
            <div>
              <h2
                id="notification-history-title"
                className="font-display text-base font-bold text-[#F1F5F9]"
              >
                Notification History
              </h2>
              <p className="text-xs text-[#94A3B8]">
                Last 10 triggered price alerts ({entries.length}/10)
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            {entries.length > 0 && (
              <>
                <button
                  type="button"
                  onClick={() => exportHistoryToCsv(entries)}
                  className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-[#10B981]/35 bg-[#10B981]/15 px-2.5 text-xs font-semibold text-[#34D399] hover:bg-[#10B981]/25 whitespace-nowrap"
                >
                  <Download className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Export CSV</span>
                </button>
                <button
                  type="button"
                  onClick={onClearHistory}
                  className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-[#1E293B] bg-[#0A0E14] px-2.5 text-xs font-semibold text-[#94A3B8] hover:border-[#F43F5E]/40 hover:text-[#FB7185] whitespace-nowrap"
                >
                  <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Clear</span>
                </button>
              </>
            )}
            <button
              type="button"
              onClick={onClose}
              aria-label="Close notification history"
              className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-[#1E293B] bg-[#0A0E14] text-[#94A3B8] hover:text-[#F1F5F9]"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>
        </div>

        <div className="overflow-y-auto px-5 py-2">
          {entries.length === 0 ? (
            <div className="py-12 text-center">
              <BellRing
                className="mx-auto h-7 w-7 text-[#64748B]"
                aria-hidden="true"
              />
              <p className="mt-3 font-display text-sm font-semibold text-[#F1F5F9]">
                No price alerts triggered yet
              </p>
              <p className="mt-1 max-w-sm mx-auto text-xs text-[#94A3B8] leading-relaxed">
                When an SPX threshold alert crosses or a starred stock moves more than 2% in a refresh cycle, it will be logged here for review.
              </p>
            </div>
          ) : (
            <ul className="divide-y divide-[#1E293B]">
              {entries.map((entry) => {
                const isUp = entry.direction === 'above';
                return (
                  <li
                    key={entry.id}
                    className="py-3.5 flex items-start gap-3"
                  >
                    <div
                      className={`mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg ${
                        isUp
                          ? 'bg-[#10B981]/15 text-[#34D399]'
                          : 'bg-[#F43F5E]/15 text-[#FB7185]'
                      }`}
                    >
                      {isUp ? (
                        <TrendingUp className="h-4 w-4" aria-hidden="true" />
                      ) : (
                        <TrendingDown className="h-4 w-4" aria-hidden="true" />
                      )}
                    </div>

                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                        <span
                          className={`font-semibold ${
                            isUp ? 'text-[#34D399]' : 'text-[#FB7185]'
                          }`}
                        >
                          {formatSourceLabel(entry.source)}
                        </span>
                        <span className="font-mono-num text-[#64748B]">
                          {formatTriggeredTimestamp(entry.triggeredAt)}
                        </span>
                      </div>
                      <p className="mt-1 font-display text-sm font-semibold text-[#F1F5F9]">
                        {entry.title}
                      </p>
                      <p className="mt-0.5 font-mono-num text-xs text-[#94A3B8]">
                        {entry.detail}
                      </p>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      </div>
    </div>
  );
}

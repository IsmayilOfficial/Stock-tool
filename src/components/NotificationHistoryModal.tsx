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
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#121820]/45 p-4"
      onClick={onClose}
      role="presentation"
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="notification-history-title"
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-xl max-h-[85vh] flex flex-col rounded-xl border border-[#E2E6EA] bg-white shadow-xl"
      >
        <div className="flex items-center justify-between gap-3 border-b border-[#E2E6EA] px-5 py-4">
          <div className="flex items-center gap-2.5">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#E6F3EE] text-[#0B6B4A]">
              <History className="h-4 w-4" aria-hidden="true" />
            </div>
            <div>
              <h2
                id="notification-history-title"
                className="font-display text-base font-bold text-[#121820]"
              >
                Notification History
              </h2>
              <p className="text-xs text-[#5A6573]">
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
                  className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-[#0B6B4A]/35 bg-[#E6F3EE] px-2.5 text-xs font-semibold text-[#0B6B4A] hover:bg-[#D8ECE4] whitespace-nowrap"
                >
                  <Download className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Export CSV</span>
                </button>
                <button
                  type="button"
                  onClick={onClearHistory}
                  className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-[#E2E6EA] bg-white px-2.5 text-xs font-semibold text-[#5A6573] hover:bg-[#F7F8FA] hover:text-[#C62828] whitespace-nowrap"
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
              className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-[#5A6573] hover:bg-[#F7F8FA] hover:text-[#121820]"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>
        </div>

        <div className="overflow-y-auto px-5 py-2">
          {entries.length === 0 ? (
            <div className="py-12 text-center">
              <BellRing
                className="mx-auto h-7 w-7 text-[#9AA5B1]"
                aria-hidden="true"
              />
              <p className="mt-3 font-display text-sm font-semibold text-[#121820]">
                No price alerts triggered yet
              </p>
              <p className="mt-1 max-w-sm mx-auto text-xs text-[#5A6573] leading-relaxed">
                When an SPX threshold alert crosses or a starred stock moves more than 2% in a refresh cycle, it will be logged here for review.
              </p>
            </div>
          ) : (
            <ul className="divide-y divide-[#E2E6EA]">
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
                          ? 'bg-[#E6F3EE] text-[#0B6B4A]'
                          : 'bg-[#FEF2F2] text-[#C62828]'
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
                            isUp ? 'text-[#0B6B4A]' : 'text-[#C62828]'
                          }`}
                        >
                          {formatSourceLabel(entry.source)}
                        </span>
                        <span className="font-mono-num text-[#5A6573]">
                          {formatTriggeredTimestamp(entry.triggeredAt)}
                        </span>
                      </div>
                      <p className="mt-1 font-display text-sm font-semibold text-[#121820]">
                        {entry.title}
                      </p>
                      <p className="mt-0.5 font-mono-num text-xs text-[#5A6573]">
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

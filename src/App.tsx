import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  BellRing,
  BookOpen,
  Building2,
  Calculator,
  HelpCircle,
  Home,
  LineChart,
  X,
} from 'lucide-react';
import {
  BROKERS,
  CalculatorState,
  MarketSnapshot,
  NotificationHistoryEntry,
  QuizState,
  SpxAlertDirection,
  SpxAlertToast,
  SpxPriceAlert,
  TradeJournalEntry,
  calculateYearlyCosts,
  getQuizTop2Brokers,
} from './data/brokers';
import { HomeScreen } from './screens/HomeScreen';
import { BrokersScreen } from './screens/BrokersScreen';
import { BrokerDetailScreen } from './screens/BrokerDetailScreen';
import { CompareScreen } from './screens/CompareScreen';
import { CalculatorScreen } from './screens/CalculatorScreen';
import { QuizScreen } from './screens/QuizScreen';
import { LiveScreen } from './screens/LiveScreen';
import { TradeJournalScreen } from './screens/TradeJournalScreen';
import { playPriceAlertChime, unlockAudioContext } from './utils/soundAlerts';

type TabRoute = 'home' | 'brokers' | 'calculator' | 'quiz' | 'live' | 'journal';
type ViewRoute =
  | { type: 'tab'; tab: TabRoute }
  | { type: 'detail'; brokerId: string; returnTo: TabRoute }
  | { type: 'compare'; returnTo: TabRoute };

const NAV_ITEMS: { id: TabRoute; label: string; icon: typeof Home }[] = [
  { id: 'home', label: 'Home', icon: Home },
  { id: 'brokers', label: 'Brokers', icon: Building2 },
  { id: 'calculator', label: 'Calculator', icon: Calculator },
  { id: 'quiz', label: 'Quiz', icon: HelpCircle },
  { id: 'live', label: 'Live', icon: LineChart },
  { id: 'journal', label: 'Journal', icon: BookOpen },
];

export default function App() {
  const [route, setRoute] = useState<ViewRoute>({ type: 'tab', tab: 'home' });
  const [searchQuery, setSearchQuery] = useState('');
  const [onlyAzerbaijan, setOnlyAzerbaijan] = useState(false);

  const [compareBrokerAId, setCompareBrokerAId] = useState(BROKERS[0].id);
  const [compareBrokerBId, setCompareBrokerBId] = useState(BROKERS[2].id);

  const [calculator, setCalculator] = useState<CalculatorState>({
    tradesPerMonth: '12',
    averageTradeSizeUsd: '1000',
    selectedAsset: 'STOCKS',
    holdingDays: '5',
  });

  const [quiz, setQuiz] = useState<QuizState>({
    experience: 'Beginner',
    budget: '$100 – $500',
    whatToTrade: 'Stocks & ETFs',
    country: 'Azerbaijan',
    submitted: false,
  });

  const [marketData, setMarketData] = useState<MarketSnapshot | null>(null);
  const [marketLoading, setMarketLoading] = useState(true);
  const [marketRefreshing, setMarketRefreshing] = useState(false);
  const [marketError, setMarketError] = useState<string | null>(null);
  const [autoRefresh, setAutoRefresh] = useState(true);
  const [spxAlert, setSpxAlert] = useState<SpxPriceAlert | null>(null);
  const [alertToast, setAlertToast] = useState<SpxAlertToast | null>(null);
  const [starredSymbols, setStarredSymbols] = useState<string[]>(() => {
    try {
      const saved = window.localStorage.getItem('brokerhub_watchlist');
      if (!saved) return [];
      const parsed = JSON.parse(saved);
      return Array.isArray(parsed)
        ? parsed.filter((item): item is string => typeof item === 'string')
        : [];
    } catch {
      return [];
    }
  });

  useEffect(() => {
    try {
      window.localStorage.setItem(
        'brokerhub_watchlist',
        JSON.stringify(starredSymbols)
      );
    } catch {
      // Ignore storage errors in restricted environments
    }
  }, [starredSymbols]);

  const [pushAlertsEnabled, setPushAlertsEnabled] = useState<boolean>(() => {
    try {
      return window.localStorage.getItem('brokerhub_push_alerts') === 'true';
    } catch {
      return false;
    }
  });
  const [notificationPermission, setNotificationPermission] = useState<
    NotificationPermission | 'unsupported'
  >(() => {
    if (typeof window === 'undefined' || !('Notification' in window)) {
      return 'unsupported';
    }
    return Notification.permission;
  });

  useEffect(() => {
    try {
      window.localStorage.setItem(
        'brokerhub_push_alerts',
        String(pushAlertsEnabled)
      );
    } catch {
      // Ignore storage errors in restricted environments
    }
  }, [pushAlertsEnabled]);

  const [soundAlertsEnabled, setSoundAlertsEnabled] = useState<boolean>(() => {
    try {
      const saved = window.localStorage.getItem('brokerhub_sound_alerts');
      return saved === null ? true : saved === 'true';
    } catch {
      return true;
    }
  });

  useEffect(() => {
    try {
      window.localStorage.setItem(
        'brokerhub_sound_alerts',
        String(soundAlertsEnabled)
      );
    } catch {
      // Ignore storage errors in restricted environments
    }
  }, [soundAlertsEnabled]);

  const [notificationHistory, setNotificationHistory] = useState<
    NotificationHistoryEntry[]
  >(() => {
    try {
      const saved = window.localStorage.getItem('brokerhub_notification_history');
      if (!saved) return [];
      const parsed = JSON.parse(saved);
      return Array.isArray(parsed) ? parsed.slice(0, 10) : [];
    } catch {
      return [];
    }
  });

  useEffect(() => {
    try {
      window.localStorage.setItem(
        'brokerhub_notification_history',
        JSON.stringify(notificationHistory.slice(0, 10))
      );
    } catch {
      // Ignore storage errors in restricted environments
    }
  }, [notificationHistory]);

  const appendNotificationHistory = useCallback(
    (entries: Array<Omit<NotificationHistoryEntry, 'id' | 'triggeredAt'>>) => {
      if (entries.length === 0) return;
      const nowIso = new Date().toISOString();
      const baseTime = Date.now();
      const created: NotificationHistoryEntry[] = entries.map((entry, idx) => ({
        ...entry,
        id: `${baseTime}-${idx}-${Math.random().toString(36).slice(2, 7)}`,
        triggeredAt: nowIso,
      }));
      setNotificationHistory((prev) => [...created, ...prev].slice(0, 10));
    },
    []
  );

  const handleClearNotificationHistory = useCallback(() => {
    setNotificationHistory([]);
  }, []);

  const [tradeJournal, setTradeJournal] = useState<TradeJournalEntry[]>(() => {
    try {
      const saved = window.localStorage.getItem('brokerhub_trade_journal');
      if (!saved) return [];
      const parsed = JSON.parse(saved);
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  });

  useEffect(() => {
    try {
      window.localStorage.setItem(
        'brokerhub_trade_journal',
        JSON.stringify(tradeJournal)
      );
    } catch {
      // Ignore storage errors in restricted environments
    }
  }, [tradeJournal]);

  const handleAddTradeJournalEntry = useCallback(
    (entry: Omit<TradeJournalEntry, 'id' | 'createdAt'>) => {
      const created: TradeJournalEntry = {
        ...entry,
        id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
        createdAt: new Date().toISOString(),
      };
      setTradeJournal((prev) => [created, ...prev]);
    },
    []
  );

  const handleDeleteTradeJournalEntry = useCallback((id: string) => {
    setTradeJournal((prev) => prev.filter((item) => item.id !== id));
  }, []);

  const handleToggleStar = useCallback((symbol: string) => {
    setStarredSymbols((prev) =>
      prev.includes(symbol)
        ? prev.filter((item) => item !== symbol)
        : [...prev, symbol]
    );
  }, []);

  const spxPriceRef = useRef<number | null>(null);
  const spxAlertRef = useRef(spxAlert);
  const prevStockPricesRef = useRef<Map<string, number> | null>(null);
  const starredSymbolsRef = useRef(starredSymbols);
  const pushAlertsEnabledRef = useRef(pushAlertsEnabled);
  const soundAlertsEnabledRef = useRef(soundAlertsEnabled);

  useEffect(() => {
    starredSymbolsRef.current = starredSymbols;
  }, [starredSymbols]);

  useEffect(() => {
    pushAlertsEnabledRef.current = pushAlertsEnabled;
  }, [pushAlertsEnabled]);

  useEffect(() => {
    soundAlertsEnabledRef.current = soundAlertsEnabled;
  }, [soundAlertsEnabled]);

  useEffect(() => {
    spxAlertRef.current = spxAlert;
  }, [spxAlert]);

  useEffect(() => {
    if (!alertToast) return;
    const timeout = window.setTimeout(() => {
      setAlertToast((current) =>
        current && current.id === alertToast.id ? null : current
      );
    }, 8000);
    return () => window.clearTimeout(timeout);
  }, [alertToast]);

  const loadMarketData = useCallback(async (isInitial: boolean) => {
    if (isInitial) {
      setMarketLoading(true);
    } else {
      setMarketRefreshing(true);
    }

    try {
      const response = await fetch('/api/market', { cache: 'no-store' });
      const payload = await response.json();
      if (!response.ok) {
        throw new Error(payload?.error || `HTTP ${response.status}`);
      }

      const snapshot = payload as MarketSnapshot;
      const prev = spxPriceRef.current;
      const next = snapshot.spx.price;
      spxPriceRef.current = next;

      const prevStockPrices = prevStockPricesRef.current;
      const nextStockPrices = new Map<string, number>();
      for (const stock of snapshot.stocks) {
        nextStockPrices.set(stock.symbol, stock.price);
      }
      prevStockPricesRef.current = nextStockPrices;

      setMarketData(snapshot);
      setMarketError(null);

      if (prevStockPrices && pushAlertsEnabledRef.current) {
        const starred = new Set(starredSymbolsRef.current);
        const significantMoves: Array<{
          symbol: string;
          name: string;
          prevPrice: number;
          nextPrice: number;
          pct: number;
        }> = [];

        for (const stock of snapshot.stocks) {
          if (!starred.has(stock.symbol)) continue;
          const previousPrice = prevStockPrices.get(stock.symbol);
          if (previousPrice === undefined || previousPrice <= 0) continue;
          const cyclePct = ((stock.price - previousPrice) / previousPrice) * 100;
          if (Math.abs(cyclePct) > 2) {
            significantMoves.push({
              symbol: stock.symbol,
              name: stock.name,
              prevPrice: previousPrice,
              nextPrice: stock.price,
              pct: cyclePct,
            });
          }
        }

        if (significantMoves.length > 0) {
          significantMoves.sort((a, b) => Math.abs(b.pct) - Math.abs(a.pct));
          if (typeof window !== 'undefined' && 'Notification' in window && Notification.permission === 'granted') {
            for (const move of significantMoves) {
              const sign = move.pct >= 0 ? '+' : '';
              try {
                new Notification(`${move.symbol} moved ${sign}${move.pct.toFixed(2)}%`, {
                  body: `${move.name}: $${move.prevPrice.toFixed(2)} → $${move.nextPrice.toFixed(2)} in last refresh cycle`,
                  tag: `starred-move-${move.symbol}`,
                });
              } catch {
                // Ignore browser notification errors in restricted iframes
              }
            }
          }

          const topMove = significantMoves[0];
          const topSign = topMove.pct >= 0 ? '+' : '';
          const extraSuffix =
            significantMoves.length > 1
              ? ` (+${significantMoves.length - 1} more starred)`
              : '';
          const moveDirection: SpxAlertDirection =
            topMove.pct >= 0 ? 'above' : 'below';

          if (soundAlertsEnabledRef.current) {
            void playPriceAlertChime(moveDirection);
          }

          setAlertToast({
            id: Date.now(),
            direction: moveDirection,
            message: `${topMove.symbol} moved ${topSign}${topMove.pct.toFixed(2)}%${extraSuffix}`,
            detail: `${topMove.name}: $${topMove.prevPrice.toFixed(2)} → $${topMove.nextPrice.toFixed(2)}`,
          });

          appendNotificationHistory(
            significantMoves.map((move) => {
              const sign = move.pct >= 0 ? '+' : '';
              return {
                title: `${move.symbol} moved ${sign}${move.pct.toFixed(2)}%`,
                detail: `${move.name}: $${move.prevPrice.toFixed(2)} → $${move.nextPrice.toFixed(2)}`,
                direction: move.pct >= 0 ? 'above' : 'below',
                source: 'STARRED_MOVE' as const,
              };
            })
          );
        }
      }

      const activeAlert = spxAlertRef.current;
      if (prev !== null && activeAlert && !activeAlert.triggered) {
        const crossedAbove =
          activeAlert.direction === 'above' &&
          prev < activeAlert.threshold &&
          next >= activeAlert.threshold;
        const crossedBelow =
          activeAlert.direction === 'below' &&
          prev > activeAlert.threshold &&
          next <= activeAlert.threshold;

        if (crossedAbove || crossedBelow) {
          const updatedAlert: SpxPriceAlert = {
            ...activeAlert,
            triggered: true,
            triggeredAtPrice: next,
          };
          spxAlertRef.current = updatedAlert;
          setSpxAlert(updatedAlert);
          if (soundAlertsEnabledRef.current) {
            void playPriceAlertChime(activeAlert.direction);
          }
          const alertTitle = `SPX crossed ${activeAlert.direction} ${activeAlert.threshold.toLocaleString(
            'en-US',
            { minimumFractionDigits: 2, maximumFractionDigits: 2 }
          )}`;
          const alertDetail = `Live index reached ${next.toLocaleString('en-US', {
            minimumFractionDigits: 2,
            maximumFractionDigits: 2,
          })}`;

          setAlertToast({
            id: Date.now(),
            direction: activeAlert.direction,
            message: alertTitle,
            detail: alertDetail,
          });

          appendNotificationHistory([
            {
              title: alertTitle,
              detail: alertDetail,
              direction: activeAlert.direction,
              source: 'SPX_ALERT',
            },
          ]);
        }
      }
    } catch (err) {
      const message =
        err instanceof Error ? err.message : 'Unable to reach market feed.';
      setMarketError(message);
    } finally {
      setMarketLoading(false);
      setMarketRefreshing(false);
    }
  }, [appendNotificationHistory]);

  useEffect(() => {
    void loadMarketData(true);
  }, [loadMarketData]);

  useEffect(() => {
    if (!autoRefresh) return;
    const timer = window.setInterval(() => {
      void loadMarketData(false);
    }, 15_000);
    return () => window.clearInterval(timer);
  }, [autoRefresh, loadMarketData]);

  const handleSetSpxAlert = (
    threshold: number,
    direction: SpxAlertDirection
  ) => {
    void unlockAudioContext();
    const nextAlert: SpxPriceAlert = {
      threshold,
      direction,
      triggered: false,
    };
    spxAlertRef.current = nextAlert;
    setSpxAlert(nextAlert);
  };

  const handleClearSpxAlert = () => {
    spxAlertRef.current = null;
    setSpxAlert(null);
  };

  const handleToggleSoundAlerts = useCallback(() => {
    setSoundAlertsEnabled((prev) => {
      const next = !prev;
      if (next) {
        void playPriceAlertChime('above');
      }
      return next;
    });
  }, []);

  const handleTogglePushAlerts = useCallback(async () => {
    void unlockAudioContext();
    if (pushAlertsEnabled) {
      setPushAlertsEnabled(false);
      return;
    }

    if (typeof window === 'undefined' || !('Notification' in window)) {
      setNotificationPermission('unsupported');
      setPushAlertsEnabled(true);
      return;
    }

    let permission = Notification.permission;
    if (permission === 'default') {
      try {
        permission = await Notification.requestPermission();
      } catch {
        permission = 'denied';
      }
    }
    setNotificationPermission(permission);
    setPushAlertsEnabled(true);
  }, [pushAlertsEnabled]);

  const handleTestPushAlert = useCallback(() => {
    const sampleSymbol = starredSymbols[0] ?? marketData?.stocks[0]?.symbol ?? 'AAPL';
    const matched = marketData?.stocks.find((s) => s.symbol === sampleSymbol);
    const title = `${sampleSymbol} alert preview (+2.35%)`;
    const body = matched
      ? `${matched.name} at $${matched.price.toFixed(2)} — push alerts active for >2% cycle moves`
      : 'Push-style notifications active for starred stocks moving >2% per refresh cycle';

    if (soundAlertsEnabledRef.current) {
      void playPriceAlertChime('above');
    }

    if (
      typeof window !== 'undefined' &&
      'Notification' in window &&
      Notification.permission === 'granted'
    ) {
      try {
        new Notification(title, { body, tag: 'starred-move-preview' });
      } catch {
        // Fallback to in-app toast when browser blocks constructor inside iframe
      }
    }

    setAlertToast({
      id: Date.now(),
      direction: 'above',
      message: title,
      detail: body,
    });

    appendNotificationHistory([
      {
        title,
        detail: body,
        direction: 'above',
        source: 'PREVIEW',
      },
    ]);
  }, [appendNotificationHistory, marketData, starredSymbols]);

  const activeTab: TabRoute =
    route.type === 'tab' ? route.tab : route.returnTo;

  const getBrokerById = (id: string) =>
    BROKERS.find((b) => b.id === id) ?? BROKERS[0];

  const calculatorResults = useMemo(
    () => calculateYearlyCosts(calculator),
    [calculator]
  );

  const quizTop2 = useMemo(() => getQuizTop2Brokers(quiz), [quiz]);

  const openDetail = (brokerId: string) => {
    setRoute({ type: 'detail', brokerId, returnTo: activeTab });
    window.scrollTo({ top: 0, behavior: 'auto' });
  };

  const openCompare = (brokerAId?: string) => {
    if (brokerAId) {
      const secondId =
        BROKERS.find((b) => b.id !== brokerAId)?.id ?? brokerAId;
      setCompareBrokerAId(brokerAId);
      setCompareBrokerBId(secondId);
    }
    setRoute({ type: 'compare', returnTo: activeTab });
    window.scrollTo({ top: 0, behavior: 'auto' });
  };

  const navigateTab = (tab: TabRoute) => {
    setRoute({ type: 'tab', tab });
    window.scrollTo({ top: 0, behavior: 'auto' });
  };

  return (
    <div className="min-h-screen bg-white text-[#121820]">
      <header className="sticky top-0 z-30 border-b border-[#E2E6EA] bg-white">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-8 px-4 sm:px-6">
          <button
            type="button"
            onClick={() => navigateTab('home')}
            className="font-display text-lg font-bold tracking-tight text-[#0B6B4A] whitespace-nowrap shrink-0"
          >
            BrokerHub
          </button>

          <nav
            aria-label="Primary navigation"
            className="hidden md:flex items-center gap-6"
          >
            {NAV_ITEMS.map((item) => {
              const isActive =
                route.type === 'tab' && route.tab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => navigateTab(item.id)}
                  className={`py-1 text-sm font-medium transition-colors whitespace-nowrap shrink-0 border-b-2 ${
                    isActive
                      ? 'border-[#0B6B4A] text-[#0B6B4A] font-semibold'
                      : 'border-transparent text-[#5A6573] hover:text-[#121820]'
                  }`}
                >
                  {item.label}
                </button>
              );
            })}
          </nav>

          <div className="shrink-0">
            <button
              type="button"
              onClick={() => openCompare()}
              className="rounded-lg bg-[#0B6B4A] px-4 py-2 text-xs sm:text-sm font-semibold text-white transition-colors hover:bg-[#09593D] whitespace-nowrap shrink-0"
            >
              Compare Brokers
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-4 sm:px-6 py-6 sm:py-8 pb-24 md:pb-12">
        {route.type === 'tab' && route.tab === 'home' && (
          <HomeScreen
            searchQuery={searchQuery}
            brokers={BROKERS}
            onSearchChange={setSearchQuery}
            onBrokerClick={openDetail}
            onCompareClick={() => openCompare()}
            onViewAllBrokers={() => navigateTab('brokers')}
          />
        )}

        {route.type === 'tab' && route.tab === 'brokers' && (
          <BrokersScreen
            brokers={BROKERS}
            onlyAzerbaijan={onlyAzerbaijan}
            onToggleAzerbaijan={setOnlyAzerbaijan}
            onBrokerClick={openDetail}
            onCompareClick={() => openCompare()}
          />
        )}

        {route.type === 'tab' && route.tab === 'calculator' && (
          <CalculatorScreen
            state={calculator}
            results={calculatorResults}
            onTradesPerMonthChange={(tradesPerMonth) =>
              setCalculator((prev) => ({ ...prev, tradesPerMonth }))
            }
            onTradeSizeChange={(averageTradeSizeUsd) =>
              setCalculator((prev) => ({ ...prev, averageTradeSizeUsd }))
            }
            onAssetChange={(selectedAsset) =>
              setCalculator((prev) => ({ ...prev, selectedAsset }))
            }
            onHoldingDaysChange={(holdingDays) =>
              setCalculator((prev) => ({ ...prev, holdingDays }))
            }
            onBrokerClick={openDetail}
          />
        )}

        {route.type === 'tab' && route.tab === 'quiz' && (
          <QuizScreen
            state={quiz}
            top2Brokers={quizTop2}
            onExperienceChange={(experience) =>
              setQuiz((prev) => ({ ...prev, experience }))
            }
            onBudgetChange={(budget) =>
              setQuiz((prev) => ({ ...prev, budget }))
            }
            onWhatToTradeChange={(whatToTrade) =>
              setQuiz((prev) => ({ ...prev, whatToTrade }))
            }
            onCountryChange={(country) =>
              setQuiz((prev) => ({ ...prev, country }))
            }
            onSubmit={() => setQuiz((prev) => ({ ...prev, submitted: true }))}
            onBrokerClick={openDetail}
          />
        )}

        {route.type === 'tab' && route.tab === 'live' && (
          <LiveScreen
            marketData={marketData}
            loading={marketLoading}
            refreshing={marketRefreshing}
            error={marketError}
            autoRefresh={autoRefresh}
            onToggleAutoRefresh={() => setAutoRefresh((prev) => !prev)}
            onRefreshNow={() => void loadMarketData(false)}
            spxAlert={spxAlert}
            onSetAlert={handleSetSpxAlert}
            onClearAlert={handleClearSpxAlert}
            starredSymbols={starredSymbols}
            onToggleStar={handleToggleStar}
            pushAlertsEnabled={pushAlertsEnabled}
            notificationPermission={notificationPermission}
            onTogglePushAlerts={() => void handleTogglePushAlerts()}
            onTestPushAlert={handleTestPushAlert}
            soundAlertsEnabled={soundAlertsEnabled}
            onToggleSoundAlerts={handleToggleSoundAlerts}
            notificationHistory={notificationHistory}
            onClearNotificationHistory={handleClearNotificationHistory}
          />
        )}

        {route.type === 'tab' && route.tab === 'journal' && (
          <TradeJournalScreen
            entries={tradeJournal}
            onAddEntry={handleAddTradeJournalEntry}
            onDeleteEntry={handleDeleteTradeJournalEntry}
          />
        )}

        {route.type === 'detail' && (
          <BrokerDetailScreen
            broker={getBrokerById(route.brokerId)}
            onBack={() => navigateTab(route.returnTo)}
            onCompareBroker={(id) => openCompare(id)}
          />
        )}

        {route.type === 'compare' && (
          <CompareScreen
            allBrokers={BROKERS}
            brokerA={getBrokerById(compareBrokerAId)}
            brokerB={getBrokerById(compareBrokerBId)}
            onSelectBrokerA={setCompareBrokerAId}
            onSelectBrokerB={setCompareBrokerBId}
            onBack={() => navigateTab(route.returnTo)}
            onBrokerClick={openDetail}
          />
        )}
      </main>

      <nav
        aria-label="Mobile navigation"
        className="fixed bottom-0 left-0 right-0 z-30 border-t border-[#E2E6EA] bg-white md:hidden"
      >
        <div className="grid grid-cols-6 h-16">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const isActive =
              route.type === 'tab' && route.tab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => navigateTab(item.id)}
                className={`flex flex-col items-center justify-center gap-1 text-[11px] font-medium transition-colors ${
                  isActive ? 'text-[#0B6B4A] font-semibold' : 'text-[#5A6573]'
                }`}
              >
                <Icon className="h-5 w-5" aria-hidden="true" />
                <span className="whitespace-nowrap">{item.label}</span>
              </button>
            );
          })}
        </div>
      </nav>
      {alertToast && (
        <div
          role="status"
          aria-live="polite"
          className={`fixed bottom-20 left-4 right-4 sm:left-auto sm:right-6 md:bottom-6 z-50 sm:w-96 rounded-xl border bg-white p-4 shadow-lg ${
            alertToast.direction === 'below'
              ? 'border-[#C62828]/35'
              : 'border-[#0B6B4A]/35'
          }`}
        >
          <div className="flex items-start gap-3">
            <div
              className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-lg ${
                alertToast.direction === 'below'
                  ? 'bg-[#FEF2F2] text-[#C62828]'
                  : 'bg-[#E6F3EE] text-[#0B6B4A]'
              }`}
            >
              <BellRing className="h-4 w-4" aria-hidden="true" />
            </div>
            <div className="min-w-0 flex-1">
              <p className="font-display text-sm font-bold text-[#121820]">
                {alertToast.message}
              </p>
              <p className="mt-0.5 font-mono-num text-xs text-[#5A6573]">
                {alertToast.detail}
              </p>
              {!(route.type === 'tab' && route.tab === 'live') && (
                <button
                  type="button"
                  onClick={() => {
                    navigateTab('live');
                    setAlertToast(null);
                  }}
                  className="mt-2 text-xs font-semibold text-[#0B6B4A] hover:underline"
                >
                  View Live Market
                </button>
              )}
            </div>
            <button
              type="button"
              onClick={() => setAlertToast(null)}
              aria-label="Dismiss notification"
              className="rounded p-1 text-[#5A6573] hover:bg-[#F7F8FA] hover:text-[#121820]"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

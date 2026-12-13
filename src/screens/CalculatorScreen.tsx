import { useCallback, useEffect, useState } from 'react';
import {
  AlertCircle,
  ArrowLeftRight,
  ChevronRight,
  Coins,
  RefreshCw,
} from 'lucide-react';
import {
  ALL_ASSETS,
  ASSET_LABELS,
  AssetType,
  BrokerCostResult,
  CURRENCY_LIST,
  CalculatorState,
  CurrencyCode,
  CurrencyMeta,
  ForexRatesSnapshot,
  MarketStock,
} from '../data/brokers';
import { DisclaimerBanner } from '../components/DisclaimerBanner';
import { PositionSizingCalculator } from '../components/PositionSizingCalculator';

interface CalculatorScreenProps {
  state: CalculatorState;
  results: BrokerCostResult[];
  stocks?: MarketStock[];
  onTradesPerMonthChange: (val: string) => void;
  onTradeSizeChange: (val: string) => void;
  onAssetChange: (asset: AssetType) => void;
  onHoldingDaysChange: (val: string) => void;
  onBrokerClick: (id: string) => void;
}

function getCurrencyMeta(code: CurrencyCode): CurrencyMeta {
  return CURRENCY_LIST.find((c) => c.code === code) ?? CURRENCY_LIST[0];
}

function formatMoney(
  amount: number,
  code: CurrencyCode,
  maxFractionDigits?: number
): string {
  const meta = getCurrencyMeta(code);
  const decimals = maxFractionDigits ?? meta.decimals;
  const formatted = amount.toLocaleString('en-US', {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  });
  return `${meta.symbol}${formatted}`;
}

export function CalculatorScreen({
  state,
  results,
  stocks = [],
  onTradesPerMonthChange,
  onTradeSizeChange,
  onAssetChange,
  onHoldingDaysChange,
  onBrokerClick,
}: CalculatorScreenProps) {
  const [displayCurrency, setDisplayCurrency] = useState<CurrencyCode>('USD');
  const [converterAmount, setConverterAmount] = useState<string>(
    () => state.averageTradeSizeUsd || '1000'
  );
  const [fromCurrency, setFromCurrency] = useState<CurrencyCode>('USD');
  const [toCurrency, setToCurrency] = useState<CurrencyCode>('EUR');

  const [forex, setForex] = useState<ForexRatesSnapshot | null>(null);
  const [forexLoading, setForexLoading] = useState<boolean>(true);
  const [forexRefreshing, setForexRefreshing] = useState<boolean>(false);
  const [forexError, setForexError] = useState<string | null>(null);

  const loadForexRates = useCallback(
    async (isManual: boolean, signal?: AbortSignal) => {
      if (isManual) {
        setForexRefreshing(true);
      } else {
        setForexLoading(true);
      }
      setForexError(null);

      try {
        const response = await fetch('/api/forex', {
          cache: 'no-store',
          signal,
        });
        const payload = await response.json();
        if (!response.ok) {
          throw new Error(payload?.error || `HTTP ${response.status}`);
        }
        setForex(payload as ForexRatesSnapshot);
      } catch (err) {
        if (err instanceof DOMException && err.name === 'AbortError') {
          return;
        }
        setForexError(
          err instanceof Error ? err.message : 'Unable to fetch live forex rates.'
        );
      } finally {
        setForexLoading(false);
        setForexRefreshing(false);
      }
    },
    []
  );

  useEffect(() => {
    const controller = new AbortController();
    void loadForexRates(false, controller.signal);
    return () => controller.abort();
  }, [loadForexRates]);

  const sanitizeDigits = (value: string) => value.replace(/\D/g, '');
  const sanitizeDecimal = (value: string) => {
    const cleaned = value.replace(/[^0-9.]/g, '');
    const parts = cleaned.split('.');
    if (parts.length <= 2) return cleaned;
    return `${parts[0]}.${parts.slice(1).join('')}`;
  };

  const getRateFromUsd = (code: CurrencyCode): number => {
    if (code === 'USD') return 1;
    return forex?.rates[code] ?? 1;
  };

  const canConvertEstimate =
    displayCurrency === 'USD' || Boolean(forex?.rates[displayCurrency]);
  const activeDisplayCurrency: CurrencyCode = canConvertEstimate
    ? displayCurrency
    : 'USD';
  const displayRate = getRateFromUsd(activeDisplayCurrency);

  const numericAmount = Number.parseFloat(converterAmount) || 0;
  const fromRate = getRateFromUsd(fromCurrency);
  const toRate = getRateFromUsd(toCurrency);
  const crossRate = fromRate > 0 ? toRate / fromRate : 1;
  const convertedValue = numericAmount * crossRate;

  const lowestCostUsd = results[0]?.yearlyCostUsd ?? 0;
  const tradeSizeUsd = Number.parseFloat(state.averageTradeSizeUsd) || 0;

  const quickCompareCodes: CurrencyCode[] = (
    ['EUR', 'GBP', 'AZN', 'TRY', 'AED'] as CurrencyCode[]
  )
    .filter((code) => code !== fromCurrency)
    .slice(0, 4);

  const updatedTimeLabel = forex
    ? new Date(forex.updatedAt).toLocaleTimeString('en-US', {
        hour: '2-digit',
        minute: '2-digit',
        second: '2-digit',
      })
    : null;

  const handleSwapCurrencies = () => {
    setFromCurrency(toCurrency);
    setToCurrency(fromCurrency);
  };

  return (
    <div className="space-y-6">
      <div className="border-b border-[#1E293B] pb-5">
        <h1 className="font-display text-2xl font-bold text-[#F1F5F9]">
          Cost, Risk Sizing &amp; FX Desk
        </h1>
        <p className="mt-1 text-sm text-[#94A3B8]">
          Estimate illustrative yearly broker commissions &amp; overnight financing, plan 2× ATR risk size, and convert across 10 live FX pairs.
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <section className="lg:col-span-5 rounded-xl border border-[#1E293B] bg-[#11161F] p-5 sm:p-6 space-y-5">
          <h2 className="font-display text-base font-semibold text-[#F1F5F9]">
            Trading Parameters
          </h2>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-1 gap-4">
            <div>
              <label
                htmlFor="calc-trades"
                className="block text-xs font-medium text-[#94A3B8] mb-1.5"
              >
                Trades per month
              </label>
              <input
                id="calc-trades"
                type="text"
                inputMode="numeric"
                value={state.tradesPerMonth}
                onChange={(e) => onTradesPerMonthChange(sanitizeDigits(e.target.value))}
                className="font-mono-num h-11 w-full rounded-lg border border-[#1E293B] bg-[#0A0E14] px-3.5 text-sm text-[#F1F5F9] focus:border-[#10B981] focus:outline-none"
              />
            </div>

            <div>
              <label
                htmlFor="calc-size"
                className="block text-xs font-medium text-[#94A3B8] mb-1.5"
              >
                Average trade size ($ USD)
              </label>
              <input
                id="calc-size"
                type="text"
                inputMode="numeric"
                value={state.averageTradeSizeUsd}
                onChange={(e) => onTradeSizeChange(sanitizeDigits(e.target.value))}
                className="font-mono-num h-11 w-full rounded-lg border border-[#1E293B] bg-[#0A0E14] px-3.5 text-sm text-[#F1F5F9] focus:border-[#10B981] focus:outline-none"
              />
            </div>

            <div>
              <label
                htmlFor="calc-holding"
                className="block text-xs font-medium text-[#94A3B8] mb-1.5"
              >
                Holding period (days per trade)
              </label>
              <input
                id="calc-holding"
                type="text"
                inputMode="numeric"
                value={state.holdingDays}
                onChange={(e) => onHoldingDaysChange(sanitizeDigits(e.target.value))}
                className="font-mono-num h-11 w-full rounded-lg border border-[#1E293B] bg-[#0A0E14] px-3.5 text-sm text-[#F1F5F9] focus:border-[#10B981] focus:outline-none"
              />
            </div>
          </div>

          <div>
            <span className="block text-xs font-medium text-[#94A3B8] mb-2">
              Asset Class
            </span>
            <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-2 gap-2">
              {ALL_ASSETS.map((asset) => {
                const selected = state.selectedAsset === asset;
                return (
                  <button
                    key={asset}
                    type="button"
                    onClick={() => onAssetChange(asset)}
                    aria-pressed={selected}
                    className={`h-10 rounded-lg border px-3 text-sm font-medium transition-colors whitespace-nowrap shrink-0 ${
                      selected
                        ? 'border-[#10B981] bg-[#10B981]/15 text-[#34D399] font-semibold'
                        : 'border-[#1E293B] bg-[#0A0E14] text-[#94A3B8] hover:text-[#F1F5F9]'
                    }`}
                  >
                    {ASSET_LABELS[asset]}
                  </button>
                );
              })}
            </div>
          </div>
        </section>

        <section className="lg:col-span-7 space-y-3">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
            <div>
              <h2 className="font-display text-base font-semibold text-[#F1F5F9]">
                Estimated Yearly Cost
              </h2>
              <p className="text-xs text-[#94A3B8]">
                Sorted lowest to highest
                {activeDisplayCurrency !== 'USD' && forex
                  ? ` · 1 USD = ${displayRate.toFixed(4)} ${activeDisplayCurrency}`
                  : ''}
              </p>
            </div>

            <div className="flex items-center gap-2">
              <label
                htmlFor="estimate-currency"
                className="text-xs font-medium text-[#94A3B8] whitespace-nowrap"
              >
                Estimate in
              </label>
              <select
                id="estimate-currency"
                value={displayCurrency}
                onChange={(e) => setDisplayCurrency(e.target.value as CurrencyCode)}
                disabled={!forex && forexLoading}
                className="font-mono-num h-9 rounded-lg border border-[#1E293B] bg-[#11161F] px-2.5 text-xs font-semibold text-[#F1F5F9] focus:border-[#10B981] focus:outline-none disabled:opacity-60"
              >
                {CURRENCY_LIST.map((cur) => (
                  <option key={cur.code} value={cur.code}>
                    {cur.code} — {cur.name}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="space-y-3">
            {results.map((item) => {
              const convertedYearly = item.yearlyCostUsd * displayRate;
              return (
                <button
                  key={item.broker.id}
                  type="button"
                  onClick={() => onBrokerClick(item.broker.id)}
                  className="group w-full text-left rounded-xl border border-[#1E293B] bg-[#11161F] p-4 transition-colors hover:border-[#10B981]/50 hover:bg-[#161D28] focus-visible:outline-2 focus-visible:outline-[#10B981]"
                >
                  <div className="flex items-center justify-between gap-4">
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <h3 className="font-display text-base font-semibold text-[#F1F5F9] group-hover:text-[#34D399] transition-colors">
                          {item.broker.name}
                        </h3>
                        {item.hasUnverifiedFinancing && (
                          <span className="rounded border border-[#F59E0B]/40 bg-[#F59E0B]/10 px-1.5 py-0.5 text-[10px] font-semibold text-[#FBBF24]">
                            Financing Unverified (Benchmark Used)
                          </span>
                        )}
                      </div>
                      <p className="mt-0.5 text-xs text-[#94A3B8]">
                        {item.supportsAsset
                          ? `Supports ${ASSET_LABELS[state.selectedAsset]} · Score ${item.broker.score}/100`
                          : `${ASSET_LABELS[state.selectedAsset]} not directly listed (illustrative estimate)`}
                      </p>
                    </div>

                    <div className="flex items-center gap-3 shrink-0">
                      <div className="text-right">
                        <span className="block font-mono-num text-base font-bold text-[#34D399]">
                          {formatMoney(convertedYearly, activeDisplayCurrency, 0)}/yr
                        </span>
                        {activeDisplayCurrency !== 'USD' && (
                          <span className="block font-mono-num text-[11px] text-[#94A3B8]">
                            ≈ $
                            {item.yearlyCostUsd.toLocaleString('en-US', {
                              maximumFractionDigits: 0,
                            })}{' '}
                            USD
                          </span>
                        )}
                      </div>
                      <ChevronRight
                        className="h-4 w-4 text-[#64748B] group-hover:text-[#34D399]"
                        aria-hidden="true"
                      />
                    </div>
                  </div>
                </button>
              );
            })}
          </div>
        </section>
      </div>

      <PositionSizingCalculator
        displayCurrency={activeDisplayCurrency}
        displayRate={displayRate}
        formatMoney={formatMoney}
        stocks={stocks}
        onApplyPositionSizeUsd={(positionUsd) =>
          onTradeSizeChange(String(positionUsd))
        }
      />

      <section
        aria-label="Currency Converter"
        className="rounded-xl border border-[#1E293B] bg-[#11161F] p-5 sm:p-6 space-y-5"
      >
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 pb-4 border-b border-[#1E293B]">
          <div>
            <div className="flex items-center gap-2">
              <Coins className="h-4 w-4 text-[#10B981]" aria-hidden="true" />
              <h2 className="font-display text-lg font-semibold text-[#F1F5F9]">
                Live FX Currency Converter
              </h2>
            </div>
            <p className="mt-0.5 text-xs text-[#94A3B8] font-mono-num">
              {forex
                ? `Live FX via ${forex.source} · Updated ${updatedTimeLabel}${
                    forex.isStale ? ' (Stale Cache)' : ''
                  }`
                : forexLoading
                ? 'Loading live forex rates...'
                : 'Live forex rates unavailable'}
            </p>
          </div>

          <button
            type="button"
            onClick={() => void loadForexRates(true)}
            disabled={forexLoading || forexRefreshing}
            className="inline-flex h-9 items-center justify-center gap-1.5 rounded-lg border border-[#1E293B] bg-[#161D28] px-3 text-xs font-semibold text-[#F1F5F9] hover:border-[#2B384B] disabled:opacity-60 self-start sm:self-auto whitespace-nowrap"
          >
            <RefreshCw
              className={`h-3.5 w-3.5 ${forexRefreshing ? 'animate-spin' : ''}`}
              aria-hidden="true"
            />
            <span>{forexRefreshing ? 'Updating' : 'Refresh Rates'}</span>
          </button>
        </div>

        {forexError && (
          <div
            role="alert"
            className="flex items-center justify-between gap-3 rounded-lg border border-[#F43F5E]/40 bg-[#F43F5E]/10 px-4 py-2.5 text-xs text-[#FB7185]"
          >
            <span className="inline-flex items-center gap-2">
              <AlertCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>{forexError}</span>
            </span>
            <button
              type="button"
              onClick={() => void loadForexRates(true)}
              className="font-semibold underline whitespace-nowrap"
            >
              Retry
            </button>
          </div>
        )}

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-end">
          <div className="lg:col-span-4 space-y-2">
            <label
              htmlFor="fx-amount"
              className="block text-xs font-medium text-[#94A3B8]"
            >
              Amount
            </label>
            <input
              id="fx-amount"
              type="text"
              inputMode="decimal"
              value={converterAmount}
              onChange={(e) => setConverterAmount(sanitizeDecimal(e.target.value))}
              placeholder="1000"
              className="font-mono-num h-11 w-full rounded-lg border border-[#1E293B] bg-[#0A0E14] px-3.5 text-sm text-[#F1F5F9] focus:border-[#10B981] focus:outline-none"
            />
          </div>

          <div className="lg:col-span-8 flex flex-col sm:flex-row sm:items-end gap-3">
            <div className="flex-1">
              <label
                htmlFor="fx-from"
                className="block text-xs font-medium text-[#94A3B8] mb-2"
              >
                From
              </label>
              <select
                id="fx-from"
                value={fromCurrency}
                onChange={(e) => setFromCurrency(e.target.value as CurrencyCode)}
                className="font-mono-num h-11 w-full rounded-lg border border-[#1E293B] bg-[#0A0E14] px-3 text-sm font-medium text-[#F1F5F9] focus:border-[#10B981] focus:outline-none"
              >
                {CURRENCY_LIST.map((cur) => (
                  <option key={cur.code} value={cur.code}>
                    {cur.code} — {cur.name}
                  </option>
                ))}
              </select>
            </div>

            <button
              type="button"
              onClick={handleSwapCurrencies}
              aria-label="Swap currencies"
              className="inline-flex h-11 w-full sm:w-11 shrink-0 items-center justify-center rounded-lg border border-[#1E293B] bg-[#161D28] text-[#94A3B8] hover:border-[#10B981]/40 hover:text-[#34D399] transition-colors"
            >
              <ArrowLeftRight className="h-4 w-4" aria-hidden="true" />
            </button>

            <div className="flex-1">
              <label
                htmlFor="fx-to"
                className="block text-xs font-medium text-[#94A3B8] mb-2"
              >
                To
              </label>
              <select
                id="fx-to"
                value={toCurrency}
                onChange={(e) => setToCurrency(e.target.value as CurrencyCode)}
                className="font-mono-num h-11 w-full rounded-lg border border-[#1E293B] bg-[#0A0E14] px-3 text-sm font-medium text-[#F1F5F9] focus:border-[#10B981] focus:outline-none"
              >
                {CURRENCY_LIST.map((cur) => (
                  <option key={cur.code} value={cur.code}>
                    {cur.code} — {cur.name}
                  </option>
                ))}
              </select>
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <span className="text-xs text-[#94A3B8]">Quick fill:</span>
          <button
            type="button"
            onClick={() => {
              setFromCurrency('USD');
              setConverterAmount(String(tradeSizeUsd));
            }}
            className="inline-flex h-8 items-center rounded-lg border border-[#1E293B] bg-[#161D28] px-2.5 font-mono-num text-xs font-medium text-[#F1F5F9] hover:border-[#10B981]/50 hover:text-[#34D399]"
          >
            Trade Size (${tradeSizeUsd.toLocaleString('en-US')})
          </button>
          <button
            type="button"
            onClick={() => {
              setFromCurrency('USD');
              setConverterAmount(lowestCostUsd.toFixed(2));
            }}
            className="inline-flex h-8 items-center rounded-lg border border-[#1E293B] bg-[#161D28] px-2.5 font-mono-num text-xs font-medium text-[#F1F5F9] hover:border-[#10B981]/50 hover:text-[#34D399]"
          >
            Lowest Yearly Cost (${lowestCostUsd.toFixed(0)})
          </button>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 pt-2 border-t border-[#1E293B]">
          <div className="lg:col-span-5 rounded-lg border border-[#1E293B] bg-[#161D28] p-4">
            <p className="text-xs font-medium text-[#94A3B8]">
              Converted Estimate
            </p>
            {forex ? (
              <>
                <p className="mt-1 font-mono-num text-2xl font-bold text-[#34D399]">
                  {formatMoney(convertedValue, toCurrency)}
                </p>
                <p className="mt-1.5 font-mono-num text-xs text-[#94A3B8]">
                  {formatMoney(numericAmount, fromCurrency)} ={' '}
                  {formatMoney(convertedValue, toCurrency)}
                </p>
                <p className="mt-1 font-mono-num text-xs text-[#64748B]">
                  1 {fromCurrency} = {crossRate.toFixed(4)} {toCurrency}
                </p>
              </>
            ) : (
              <p className="mt-2 font-mono-num text-sm text-[#94A3B8]">
                {forexLoading ? 'Fetching exchange rates...' : 'Rate data unavailable'}
              </p>
            )}
          </div>

          <div className="lg:col-span-7 grid grid-cols-2 sm:grid-cols-4 gap-2.5">
            {quickCompareCodes.map((code) => {
              const targetRate = getRateFromUsd(code);
              const unitRate = fromRate > 0 ? targetRate / fromRate : 1;
              const val = numericAmount * unitRate;
              const meta = getCurrencyMeta(code);
              return (
                <button
                  key={code}
                  type="button"
                  onClick={() => setToCurrency(code)}
                  className={`rounded-lg border p-3 text-left transition-colors ${
                    toCurrency === code
                      ? 'border-[#10B981] bg-[#10B981]/10'
                      : 'border-[#1E293B] bg-[#161D28] hover:border-[#2B384B]'
                  }`}
                >
                  <span className="font-display text-xs font-bold text-[#F1F5F9]">
                    {code}
                  </span>
                  <p className="mt-1 font-mono-num text-sm font-semibold text-[#34D399] truncate">
                    {forex ? formatMoney(val, code) : '—'}
                  </p>
                  <p className="mt-0.5 truncate text-[11px] text-[#94A3B8]">
                    {meta.name}
                  </p>
                </button>
              );
            })}
          </div>
        </div>
      </section>

      <DisclaimerBanner />
    </div>
  );
}

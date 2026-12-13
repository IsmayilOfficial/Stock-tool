import { useState } from 'react';
import { AlertTriangle, Calculator, Info, ShieldCheck } from 'lucide-react';
import { CurrencyCode, MarketStock } from '../data/brokers';

interface PositionSizingCalculatorProps {
  displayCurrency: CurrencyCode;
  displayRate: number;
  formatMoney: (
    amount: number,
    code: CurrencyCode,
    maxFractionDigits?: number
  ) => string;
  stocks?: MarketStock[];
  onApplyPositionSizeUsd?: (positionValueUsd: number) => void;
}

type Direction = 'LONG' | 'SHORT';

const RISK_PRESETS = ['0.5', '1', '2', '3'] as const;

export function PositionSizingCalculator({
  displayCurrency,
  displayRate,
  formatMoney,
  stocks = [],
  onApplyPositionSizeUsd,
}: PositionSizingCalculatorProps) {
  const [accountBalance, setAccountBalance] = useState('10000');
  const [riskPercent, setRiskPercent] = useState('1');
  const [direction, setDirection] = useState<Direction>('LONG');
  const [entryPrice, setEntryPrice] = useState('185.00');
  const [stopLossPrice, setStopLossPrice] = useState('179.50');
  const [takeProfitPrice, setTakeProfitPrice] = useState('198.00');
  const [allowFractional, setAllowFractional] = useState(false);
  const [selectedRefSymbol, setSelectedRefSymbol] = useState('');

  const sanitizeDecimal = (value: string) => {
    const cleaned = value.replace(/[^0-9.]/g, '');
    const parts = cleaned.split('.');
    if (parts.length <= 2) return cleaned;
    return `${parts[0]}.${parts.slice(1).join('')}`;
  };

  const applyAtrTemplate = (sym: string) => {
    setSelectedRefSymbol(sym);
    const match = stocks.find((s) => s.symbol === sym);
    if (!match) return;
    const price = match.price;
    const atr = match.analytics?.atr14 ?? Math.max(price * 0.02, 0.5);
    const stopDist = atr * 2;
    setEntryPrice(price.toFixed(2));
    if (direction === 'LONG') {
      setStopLossPrice(Math.max(0.01, price - stopDist).toFixed(2));
      setTakeProfitPrice((price + stopDist * 2).toFixed(2));
    } else {
      setStopLossPrice((price + stopDist).toFixed(2));
      setTakeProfitPrice(Math.max(0.01, price - stopDist * 2).toFixed(2));
    }
  };

  const handleDirectionChange = (next: Direction) => {
    setDirection(next);
    const entry = Number.parseFloat(entryPrice);
    const stop = Number.parseFloat(stopLossPrice);
    const target = Number.parseFloat(takeProfitPrice);

    if (Number.isFinite(entry) && entry > 0 && Number.isFinite(stop) && stop > 0) {
      const stopDist = Math.abs(entry - stop);
      if (stopDist > 0) {
        if (next === 'SHORT' && stop < entry) {
          setStopLossPrice((entry + stopDist).toFixed(2));
          if (Number.isFinite(target) && target > entry) {
            const targetDist = target - entry;
            setTakeProfitPrice(Math.max(0.01, entry - targetDist).toFixed(2));
          }
        } else if (next === 'LONG' && stop > entry) {
          setStopLossPrice(Math.max(0.01, entry - stopDist).toFixed(2));
          if (Number.isFinite(target) && target < entry) {
            const targetDist = entry - target;
            setTakeProfitPrice((entry + targetDist).toFixed(2));
          }
        }
      }
    }
  };

  const balance = Number.parseFloat(accountBalance);
  const riskPct = Number.parseFloat(riskPercent);
  const entry = Number.parseFloat(entryPrice);
  const stop = Number.parseFloat(stopLossPrice);
  const target = Number.parseFloat(takeProfitPrice);

  const hasValidAccount = Number.isFinite(balance) && balance > 0;
  const hasValidRisk =
    Number.isFinite(riskPct) && riskPct > 0 && riskPct <= 100;
  const hasValidEntry = Number.isFinite(entry) && entry > 0;
  const hasValidStop = Number.isFinite(stop) && stop > 0;

  let stopError: string | null = null;
  if (hasValidEntry && hasValidStop) {
    if (direction === 'LONG' && stop >= entry) {
      stopError = 'For a Long trade, Stop-Loss must be below Entry Price.';
    } else if (direction === 'SHORT' && stop <= entry) {
      stopError = 'For a Short trade, Stop-Loss must be above Entry Price.';
    }
  }

  let targetError: string | null = null;
  const hasTargetInput = takeProfitPrice.trim().length > 0;
  const hasValidTargetNumber = Number.isFinite(target) && target > 0;
  if (hasValidEntry && hasTargetInput && hasValidTargetNumber) {
    if (direction === 'LONG' && target <= entry) {
      targetError = 'For a Long trade, Take-Profit should be above Entry Price.';
    } else if (direction === 'SHORT' && target >= entry) {
      targetError = 'For a Short trade, Take-Profit should be below Entry Price.';
    }
  }

  const canCalculate =
    hasValidAccount &&
    hasValidRisk &&
    hasValidEntry &&
    hasValidStop &&
    stopError === null;

  const maxRiskUsd = canCalculate ? (balance * riskPct) / 100 : 0;
  const riskPerUnitUsd = canCalculate ? Math.abs(entry - stop) : 0;
  const stopDistancePercent =
    canCalculate && entry > 0 ? (riskPerUnitUsd / entry) * 100 : 0;

  const rawUnits =
    canCalculate && riskPerUnitUsd > 0 ? maxRiskUsd / riskPerUnitUsd : 0;
  const recommendedUnits = allowFractional
    ? Math.floor(rawUnits * 100) / 100
    : Math.floor(rawUnits);

  const positionValueUsd = recommendedUnits * (hasValidEntry ? entry : 0);
  const actualRiskUsd = recommendedUnits * riskPerUnitUsd;
  const accountAllocationPercent =
    hasValidAccount && positionValueUsd > 0
      ? (positionValueUsd / balance) * 100
      : 0;
  const exceedsAccountCash = accountAllocationPercent > 100;
  const highConcentrationWarning =
    accountAllocationPercent > 25 && accountAllocationPercent <= 100;

  const hasValidTarget =
    canCalculate &&
    hasTargetInput &&
    hasValidTargetNumber &&
    targetError === null;
  const rewardPerUnitUsd = hasValidTarget ? Math.abs(target - entry) : 0;
  const potentialProfitUsd = recommendedUnits * rewardPerUnitUsd;
  const riskRewardRatio =
    hasValidTarget && riskPerUnitUsd > 0
      ? rewardPerUnitUsd / riskPerUnitUsd
      : null;
  const breakevenWinRate =
    riskRewardRatio !== null && riskRewardRatio > 0
      ? (1 / (1 + riskRewardRatio)) * 100
      : null;

  const showConverted = displayCurrency !== 'USD';
  const riskBarTotal = actualRiskUsd + potentialProfitUsd;
  const riskSegmentPct =
    hasValidTarget && riskBarTotal > 0
      ? (actualRiskUsd / riskBarTotal) * 100
      : 50;

  // Compound drawdown risk under consecutive stop-outs
  const streakCounts = [3, 5, 10] as const;

  return (
    <section
      aria-label="Position Sizing and Risk Management Calculator"
      className="rounded-xl border border-[#1E293B] bg-[#11161F] p-5 sm:p-6 space-y-5"
    >
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 pb-4 border-b border-[#1E293B]">
        <div>
          <div className="flex items-center gap-2">
            <ShieldCheck
              className="h-4 w-4 text-[#10B981]"
              aria-hidden="true"
            />
            <h2 className="font-display text-lg font-semibold text-[#F1F5F9]">
              Position Sizing &amp; Risk Management
            </h2>
          </div>
          <p className="mt-0.5 text-xs text-[#94A3B8]">
            Calculate volatility-aware position size, stop-loss risk, concentration limits, and consecutive drawdown impact.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          {stocks.length > 0 && (
            <select
              aria-label="Load 2x ATR volatility stop-loss preset from live stock"
              value={selectedRefSymbol}
              onChange={(e) => applyAtrTemplate(e.target.value)}
              className="font-mono-num h-9 rounded-lg border border-[#1E293B] bg-[#0A0E14] px-2.5 text-xs text-[#F1F5F9] focus:border-[#10B981] focus:outline-none"
            >
              <option value="">2× ATR Preset (Live Feed)...</option>
              {stocks.map((s) => (
                <option key={s.symbol} value={s.symbol}>
                  {s.symbol} (${s.price.toFixed(2)}
                  {s.analytics?.atr14 ? ` · ATR $${s.analytics.atr14.toFixed(2)}` : ''})
                </option>
              ))}
            </select>
          )}

          <div
            role="group"
            aria-label="Position direction"
            className="grid grid-cols-2 h-9 rounded-lg border border-[#1E293B] bg-[#0A0E14] p-0.5"
          >
            <button
              type="button"
              onClick={() => handleDirectionChange('LONG')}
              aria-pressed={direction === 'LONG'}
              className={`rounded-md px-3 text-xs font-semibold transition-colors ${
                direction === 'LONG'
                  ? 'bg-[#10B981]/20 text-[#34D399]'
                  : 'text-[#94A3B8] hover:text-[#F1F5F9]'
              }`}
            >
              Long
            </button>
            <button
              type="button"
              onClick={() => handleDirectionChange('SHORT')}
              aria-pressed={direction === 'SHORT'}
              className={`rounded-md px-3 text-xs font-semibold transition-colors ${
                direction === 'SHORT'
                  ? 'bg-[#F43F5E]/20 text-[#FB7185]'
                  : 'text-[#94A3B8] hover:text-[#F1F5F9]'
              }`}
            >
              Short
            </button>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <div className="lg:col-span-6 space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <div>
              <label
                htmlFor="risk-account-balance"
                className="block text-xs font-medium text-[#94A3B8] mb-1.5"
              >
                Account Balance ($ USD)
              </label>
              <input
                id="risk-account-balance"
                type="text"
                inputMode="decimal"
                value={accountBalance}
                onChange={(e) =>
                  setAccountBalance(sanitizeDecimal(e.target.value))
                }
                placeholder="10000"
                className="font-mono-num h-10 w-full rounded-lg border border-[#1E293B] bg-[#0A0E14] px-3 text-sm text-[#F1F5F9] focus:border-[#10B981] focus:outline-none"
              />
            </div>

            <div>
              <div className="flex items-center justify-between mb-1.5">
                <label
                  htmlFor="risk-percent"
                  className="text-xs font-medium text-[#94A3B8]"
                >
                  Risk per Trade (%)
                </label>
                <div className="flex items-center gap-1">
                  {RISK_PRESETS.map((preset) => (
                    <button
                      key={preset}
                      type="button"
                      onClick={() => setRiskPercent(preset)}
                      className={`rounded px-1.5 py-0.5 font-mono-num text-[11px] font-semibold transition-colors ${
                        riskPercent === preset
                          ? 'bg-[#10B981]/20 text-[#34D399]'
                          : 'bg-[#161D28] text-[#94A3B8] hover:text-[#F1F5F9]'
                      }`}
                    >
                      {preset}%
                    </button>
                  ))}
                </div>
              </div>
              <input
                id="risk-percent"
                type="text"
                inputMode="decimal"
                value={riskPercent}
                onChange={(e) => setRiskPercent(sanitizeDecimal(e.target.value))}
                placeholder="1"
                className="font-mono-num h-10 w-full rounded-lg border border-[#1E293B] bg-[#0A0E14] px-3 text-sm text-[#F1F5F9] focus:border-[#10B981] focus:outline-none"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label
                htmlFor="risk-entry-price"
                className="block text-xs font-medium text-[#94A3B8] mb-1.5"
              >
                Entry Price ($)
              </label>
              <input
                id="risk-entry-price"
                type="text"
                inputMode="decimal"
                value={entryPrice}
                onChange={(e) => setEntryPrice(sanitizeDecimal(e.target.value))}
                placeholder="185.00"
                className="font-mono-num h-10 w-full rounded-lg border border-[#1E293B] bg-[#0A0E14] px-3 text-sm text-[#F1F5F9] focus:border-[#10B981] focus:outline-none"
              />
            </div>

            <div>
              <label
                htmlFor="risk-stop-loss"
                className="block text-xs font-medium text-[#94A3B8] mb-1.5"
              >
                Stop-Loss ($)
              </label>
              <input
                id="risk-stop-loss"
                type="text"
                inputMode="decimal"
                value={stopLossPrice}
                onChange={(e) =>
                  setStopLossPrice(sanitizeDecimal(e.target.value))
                }
                placeholder="179.50"
                className={`font-mono-num h-10 w-full rounded-lg border bg-[#0A0E14] px-3 text-sm text-[#F1F5F9] focus:outline-none ${
                  stopError
                    ? 'border-[#F43F5E] focus:border-[#F43F5E]'
                    : 'border-[#1E293B] focus:border-[#10B981]'
                }`}
              />
            </div>

            <div>
              <label
                htmlFor="risk-take-profit"
                className="block text-xs font-medium text-[#94A3B8] mb-1.5"
              >
                Take-Profit ($)
              </label>
              <input
                id="risk-take-profit"
                type="text"
                inputMode="decimal"
                value={takeProfitPrice}
                onChange={(e) =>
                  setTakeProfitPrice(sanitizeDecimal(e.target.value))
                }
                placeholder="Optional"
                className={`font-mono-num h-10 w-full rounded-lg border bg-[#0A0E14] px-3 text-sm text-[#F1F5F9] focus:outline-none ${
                  targetError
                    ? 'border-[#F43F5E] focus:border-[#F43F5E]'
                    : 'border-[#1E293B] focus:border-[#10B981]'
                }`}
              />
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
            <label className="inline-flex items-center gap-2 text-xs text-[#94A3B8] cursor-pointer select-none">
              <input
                type="checkbox"
                checked={allowFractional}
                onChange={(e) => setAllowFractional(e.target.checked)}
                className="h-4 w-4 rounded border-[#2B384B] accent-[#10B981]"
              />
              <span>Allow fractional shares / units</span>
            </label>

            {onApplyPositionSizeUsd && canCalculate && positionValueUsd > 0 && (
              <button
                type="button"
                onClick={() =>
                  onApplyPositionSizeUsd(Math.max(1, Math.round(positionValueUsd)))
                }
                className="text-xs font-semibold text-[#34D399] hover:underline whitespace-nowrap"
              >
                Use ${Math.round(positionValueUsd).toLocaleString('en-US')} in Cost Calculator
              </button>
            )}
          </div>

          {(stopError || targetError) && (
            <div
              role="alert"
              className="rounded-lg border border-[#F43F5E]/40 bg-[#F43F5E]/10 px-3.5 py-2.5 text-xs text-[#FB7185] space-y-1"
            >
              {stopError && <p>{stopError}</p>}
              {targetError && <p>{targetError}</p>}
            </div>
          )}

          {/* Calculation Explanations */}
          <div className="rounded-lg border border-[#1E293B] bg-[#0A0E14] p-3.5 text-[11px] text-[#94A3B8] space-y-1.5">
            <p className="font-semibold text-[#F1F5F9] flex items-center gap-1.5">
              <Calculator className="h-3.5 w-3.5 text-[#38BDF8]" aria-hidden="true" />
              <span>Formula Breakdown</span>
            </p>
            <p className="font-mono-num">
              • Position Units = (Equity × Risk%) ÷ |Entry − Stop|
            </p>
            <p className="font-mono-num">
              • Risk/Reward = |Target − Entry| ÷ |Entry − Stop|
            </p>
            <p className="font-mono-num">
              • Breakeven Win Rate = 1 ÷ (1 + R:R)
            </p>
          </div>
        </div>

        <div className="lg:col-span-6 space-y-3">
          <div className="grid grid-cols-2 gap-3">
            <div className="rounded-xl border border-[#1E293B] bg-[#161D28] p-4">
              <p className="text-xs font-medium text-[#94A3B8]">
                Recommended Position Size
              </p>
              <p className="mt-1 font-mono-num text-2xl font-bold text-[#34D399]">
                {canCalculate
                  ? `${recommendedUnits.toLocaleString('en-US', {
                      maximumFractionDigits: allowFractional ? 2 : 0,
                    })} units`
                  : '—'}
              </p>
              <p className="mt-1 font-mono-num text-xs text-[#94A3B8]">
                {canCalculate
                  ? `$${positionValueUsd.toLocaleString('en-US', {
                      minimumFractionDigits: 2,
                      maximumFractionDigits: 2,
                    })} (${accountAllocationPercent.toFixed(1)}% of equity)`
                  : 'Enter valid account, entry & stop'}
              </p>
              {showConverted && canCalculate && (
                <p className="mt-0.5 font-mono-num text-[11px] text-[#64748B]">
                  ≈ {formatMoney(positionValueUsd * displayRate, displayCurrency)}
                </p>
              )}
            </div>

            <div className="rounded-xl border border-[#1E293B] bg-[#161D28] p-4">
              <p className="text-xs font-medium text-[#94A3B8]">
                Max Dollar Risk (Stop)
              </p>
              <p className="mt-1 font-mono-num text-2xl font-bold text-[#FB7185]">
                {canCalculate
                  ? `$${actualRiskUsd.toLocaleString('en-US', {
                      minimumFractionDigits: 2,
                      maximumFractionDigits: 2,
                    })}`
                  : '—'}
              </p>
              <p className="mt-1 font-mono-num text-xs text-[#94A3B8]">
                {canCalculate
                  ? `Stop: $${riskPerUnitUsd.toFixed(2)}/sh (${stopDistancePercent.toFixed(2)}%)`
                  : `Target budget: ${hasValidAccount && hasValidRisk ? `$${((balance * riskPct) / 100).toFixed(2)}` : '—'}`}
              </p>
              {showConverted && canCalculate && (
                <p className="mt-0.5 font-mono-num text-[11px] text-[#64748B]">
                  ≈ {formatMoney(actualRiskUsd * displayRate, displayCurrency)}
                </p>
              )}
            </div>
          </div>

          <div className="rounded-xl border border-[#1E293B] bg-[#161D28] p-4 space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <p className="text-xs font-medium text-[#94A3B8]">
                  Risk / Reward Profile
                </p>
                <p className="mt-0.5 font-mono-num text-base font-bold text-[#F1F5F9]">
                  {riskRewardRatio !== null ? (
                    <>
                      <span>1 : {riskRewardRatio.toFixed(2)}</span>
                      <span className="mx-2 text-[#64748B]" aria-hidden="true">
                        ·
                      </span>
                      <span className="text-[#34D399]">
                        +${potentialProfitUsd.toLocaleString('en-US', {
                          minimumFractionDigits: 2,
                          maximumFractionDigits: 2,
                        })}{' '}
                        target
                      </span>
                    </>
                  ) : (
                    'Add Take-Profit price to compute R:R'
                  )}
                </p>
              </div>

              {breakevenWinRate !== null && (
                <div className="text-right font-mono-num">
                  <p className="text-[11px] text-[#94A3B8]">Breakeven Win Rate</p>
                  <p className="text-sm font-bold text-[#F1F5F9]">
                    {breakevenWinRate.toFixed(1)}%
                  </p>
                </div>
              )}
            </div>

            {hasValidTarget && riskBarTotal > 0 && (
              <div className="space-y-1">
                <div
                  className="flex h-2 w-full overflow-hidden rounded-full bg-[#1E293B]"
                  aria-hidden="true"
                >
                  <div
                    className="bg-[#F43F5E]"
                    style={{ width: `${riskSegmentPct}%` }}
                  />
                  <div
                    className="bg-[#10B981]"
                    style={{ width: `${100 - riskSegmentPct}%` }}
                  />
                </div>
                <div className="flex items-center justify-between font-mono-num text-[11px] text-[#94A3B8]">
                  <span>Risk −${actualRiskUsd.toFixed(2)}</span>
                  <span>Reward +${potentialProfitUsd.toFixed(2)}</span>
                </div>
              </div>
            )}
          </div>

          {hasValidAccount && hasValidRisk && (
            <div className="rounded-xl border border-[#1E293B] bg-[#161D28] p-3.5 space-y-2">
              <p className="text-xs font-medium text-[#94A3B8] flex items-center gap-1.5">
                <Info className="h-3.5 w-3.5 text-[#38BDF8]" aria-hidden="true" />
                <span>Consecutive Stop-Out Drawdown Impact ({riskPct}% compounded)</span>
              </p>
              <div className="grid grid-cols-3 gap-2 font-mono-num text-xs">
                {streakCounts.map((losses) => {
                  const remainingFactor = (1 - riskPct / 100) ** losses;
                  const ddPct = (1 - remainingFactor) * 100;
                  const remainingUsd = balance * remainingFactor;
                  return (
                    <div
                      key={losses}
                      className="rounded-lg border border-[#1E293B] bg-[#0A0E14] px-2.5 py-2"
                    >
                      <p className="text-[10px] text-[#64748B]">{losses} Losses</p>
                      <p className="font-bold text-[#FB7185]">-{ddPct.toFixed(1)}%</p>
                      <p className="text-[10px] text-[#94A3B8]">
                        ${Math.round(remainingUsd).toLocaleString('en-US')} left
                      </p>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {canCalculate && (exceedsAccountCash || highConcentrationWarning) && (
            <div className="flex items-start gap-2 rounded-lg border border-[#F59E0B]/40 bg-[#F59E0B]/10 px-3.5 py-2.5 text-xs text-[#FDE68A]">
              <AlertTriangle
                className="h-4 w-4 shrink-0 text-[#F59E0B] mt-0.5"
                aria-hidden="true"
              />
              <span>
                {exceedsAccountCash
                  ? `Position value (${accountAllocationPercent.toFixed(0)}% of equity) exceeds cash balance and requires margin/leverage, or widen your stop-loss.`
                  : `Concentration warning: Position consumes ${accountAllocationPercent.toFixed(1)}% of total equity (>25% single-position guideline).`}
              </span>
            </div>
          )}
        </div>
      </div>
    </section>
  );
}

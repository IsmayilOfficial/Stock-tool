import test from 'node:test';
import assert from 'node:assert/strict';
import {
  evaluatePortfolio,
  exportPortfolioTransactionsCsv,
  parsePortfolioTransactionsCsv,
  PortfolioAccount,
} from '../src/lib/portfolioMath';
import { MarketStock } from '../src/lib/marketTypes';

const liveQuotes: MarketStock[] = [
  {
    symbol: 'AAPL',
    name: 'Apple Inc.',
    sector: 'Tech',
    price: 230,
    previousClose: 225,
    history: [225, 230],
  },
  {
    symbol: 'JPM',
    name: 'JPMorgan Chase',
    sector: 'Finance',
    price: 210,
    previousClose: 212,
    history: [212, 210],
  },
];

test('evaluatePortfolio calculates weighted average cost basis, realized P&L net of fees, and unrealized valuation', () => {
  const account: PortfolioAccount = {
    id: 'test-sim',
    name: 'Test Portfolio',
    accountType: 'SIMULATED',
    description: 'Unit test ledger',
    createdAt: '2026-01-01T00:00:00.000Z',
    transactions: [
      {
        id: 't1',
        date: '2026-01-02',
        type: 'DEPOSIT',
        amountUsd: 10000,
        feeUsd: 0,
        notes: 'Initial deposit',
        createdAt: '2026-01-02T09:00:00Z',
      },
      {
        id: 't2',
        date: '2026-01-03',
        type: 'BUY',
        symbol: 'AAPL',
        assetType: 'STOCKS',
        sector: 'Tech',
        quantity: 10,
        price: 200,
        feeUsd: 5, // Total cost lot 1 = 2005 => 200.50/sh
        notes: 'Lot 1',
        createdAt: '2026-01-03T10:00:00Z',
      },
      {
        id: 't3',
        date: '2026-01-04',
        type: 'BUY',
        symbol: 'AAPL',
        assetType: 'STOCKS',
        sector: 'Tech',
        quantity: 10,
        price: 220,
        feeUsd: 5, // Total cost lot 2 = 2205 => Combined 20 sh, 4210 => avg 210.50/sh
        notes: 'Lot 2',
        createdAt: '2026-01-04T10:00:00Z',
      },
      {
        id: 't4',
        date: '2026-01-10',
        type: 'SELL',
        symbol: 'AAPL',
        assetType: 'STOCKS',
        sector: 'Tech',
        quantity: 5,
        price: 240,
        feeUsd: 5, // Proceeds = 1200 - 5 = 1195; costOfSold = 5 * 210.50 = 1052.50 => realized = +142.50
        notes: 'Trim 5 shares',
        createdAt: '2026-01-10T11:00:00Z',
      },
    ],
  };

  const valuation = evaluatePortfolio(account, liveQuotes, () => 'Tech');

  assert.equal(valuation.accountingWarnings.length, 0);
  // Cash: 10000 - 2005 - 2205 + 1195 = 6985
  assert.equal(valuation.cashBalance, 6985);
  assert.equal(valuation.realizedPnlUsd, 142.5);
  assert.equal(valuation.holdings.length, 1);

  const aapl = valuation.holdings[0];
  assert.equal(aapl.quantity, 15);
  assert.equal(aapl.averageCostBasis, 210.5);
  assert.equal(aapl.totalCostBasis, 3157.5);
  // Live price 230 * 15 = 3450
  assert.equal(aapl.marketValue, 3450);
  // Unrealized: 3450 - 3157.5 = +292.50
  assert.equal(valuation.unrealizedPnlUsd, 292.5);
  assert.equal(valuation.totalEquityUsd, 10435);
  assert.equal(valuation.totalNetPnlUsd, 435); // 142.50 + 292.50
  assert.equal(valuation.risk.hhiConcentrationIndex, 10000);
  assert.equal(valuation.risk.concentrationLabel, 'Concentrated');
});

test('evaluatePortfolio emits accounting warnings for oversell and negative cash', () => {
  const badAccount: PortfolioAccount = {
    id: 'bad',
    name: 'Warning Ledger',
    accountType: 'SIMULATED',
    description: 'Tests guardrails',
    createdAt: '2026-01-01T00:00:00Z',
    transactions: [
      {
        id: 'b1',
        date: '2026-01-05',
        type: 'BUY',
        symbol: 'JPM',
        quantity: 10,
        price: 200,
        feeUsd: 0,
        notes: 'No cash deposited first',
        createdAt: '2026-01-05T10:00:00Z',
      },
      {
        id: 'b2',
        date: '2026-01-06',
        type: 'SELL',
        symbol: 'JPM',
        quantity: 20, // Oversell beyond 10 held
        price: 210,
        feeUsd: 0,
        notes: 'Oversell test',
        createdAt: '2026-01-06T10:00:00Z',
      },
    ],
  };

  const result = evaluatePortfolio(badAccount, liveQuotes, () => 'Finance');
  assert.equal(result.accountingWarnings.length, 2);
  assert.equal(result.holdings.length, 0); // Capped at 10 shares sold => 0 left
  assert.equal(result.realizedPnlUsd, 100); // 10 * (210 - 200)
});

test('Portfolio CSV export and import round-trip preserves valid rows and rejects malformed ones', () => {
  const sampleTxs: PortfolioAccount['transactions'] = [
    {
      id: 'c1',
      date: '2026-03-01',
      type: 'DEPOSIT',
      amountUsd: 5000,
      feeUsd: 0,
      notes: 'Wire transfer, "initial"',
      createdAt: '2026-03-01T08:00:00Z',
    },
    {
      id: 'c2',
      date: '2026-03-02',
      type: 'BUY',
      symbol: 'AAPL',
      assetType: 'STOCKS',
      quantity: 12.5,
      price: 224.4,
      feeUsd: 1.5,
      notes: 'Scaling in',
      createdAt: '2026-03-02T14:30:00Z',
    },
  ];

  const csv = exportPortfolioTransactionsCsv(sampleTxs);
  const parsed = parsePortfolioTransactionsCsv(csv);
  assert.equal(parsed.errors.length, 0);
  assert.equal(parsed.transactions.length, 2);
  assert.equal(parsed.transactions[0].amountUsd, 5000);
  assert.equal(parsed.transactions[0].notes, 'Wire transfer, "initial"');
  assert.equal(parsed.transactions[1].symbol, 'AAPL');
  assert.equal(parsed.transactions[1].quantity, 12.5);
  assert.equal(parsed.transactions[1].feeUsd, 1.5);

  const malformed = parsePortfolioTransactionsCsv(
    'Date,Type,Symbol,AssetClass,Quantity,PriceUSD,AmountUSD,FeeUSD,Notes\nbad-date,BUY,AAPL,STOCKS,5,100,,0,Test'
  );
  assert.equal(malformed.transactions.length, 0);
  assert.equal(malformed.errors.length, 1);
});

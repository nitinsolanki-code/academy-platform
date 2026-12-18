import { useState } from 'react';
import Layout from '../components/Layout';
import { useUser } from '../hooks/useUser';

const TERMS = [
  { term: 'Asset', def: 'Something of value that you own, like cash, stocks, real estate, or equipment.' },
  { term: 'Balance Sheet', def: 'A financial statement showing what a company owns (assets), owes (liabilities), and the difference (equity) at a specific point in time.' },
  { term: 'Break-even Point', def: 'The number of units you need to sell to cover all your costs. Below this, you lose money; above it, you profit.' },
  { term: 'Capital', def: 'Money or assets used to start or grow a business. Can come from savings, investors, or loans.' },
  { term: 'Cash Flow', def: 'The movement of money in and out of a business. Positive cash flow means more money coming in than going out.' },
  { term: 'Compound Interest', def: 'Interest calculated on both the initial amount and the accumulated interest. This is how investments grow exponentially over time.' },
  { term: 'Cost of Goods Sold (COGS)', def: 'The direct cost of making or buying the products you sell. Does not include overhead like rent or marketing.' },
  { term: 'Debt', def: 'Money borrowed that must be repaid, usually with interest. Can be good (investing in growth) or bad (spending beyond means).' },
  { term: 'Diversification', def: 'Spreading investments across different types (stocks, bonds, real estate) to reduce risk. The idea: do not put all your eggs in one basket.' },
  { term: 'Dividend', def: 'A portion of a company profits paid to shareholders, usually quarterly. Not all stocks pay dividends.' },
  { term: 'Equity', def: 'Ownership. In a company, it is assets minus liabilities. In a home, it is the value minus what you owe on the mortgage.' },
  { term: 'ETF (Exchange-Traded Fund)', def: 'A basket of investments (stocks, bonds) that trades on an exchange like a single stock. Usually has lower fees than mutual funds.' },
  { term: 'Expense', def: 'Money spent to operate a business that is not directly tied to making a product. Rent, salaries, marketing, insurance.' },
  { term: 'Fixed Cost', def: 'A cost that stays the same regardless of how much you sell. Examples: rent, insurance, salaries.' },
  { term: 'Gross Profit', def: 'Revenue minus cost of goods sold. Shows how much money is left after paying for what you sell, before overhead expenses.' },
  { term: 'Income Statement', def: 'A financial statement showing revenue, expenses, and profit over a period of time (month, quarter, year).' },
  { term: 'Interest Rate', def: 'The percentage charged on borrowed money, or earned on saved/invested money. Usually expressed as an annual rate.' },
  { term: 'Liability', def: 'Something you owe. Loans, credit card balances, accounts payable. The opposite of an asset.' },
  { term: 'Margin', def: 'The percentage of revenue that is profit. A 25% margin means you keep 25 cents of every dollar in revenue.' },
  { term: 'Market Cap', def: 'The total value of a company stock. Calculated as share price times number of shares outstanding.' },
  { term: 'Mutual Fund', def: 'A pool of money from many investors, managed by a professional, invested in stocks, bonds, or other assets.' },
  { term: 'Net Profit', def: 'Revenue minus ALL expenses (including COGS, overhead, taxes). The bottom line, what you actually keep.' },
  { term: 'P/E Ratio', def: 'Price-to-Earnings ratio. A stock price divided by its earnings per share. Used to judge if a stock is expensive or cheap relative to its profits.' },
  { term: 'Revenue', def: 'The total money a business brings in from sales, before subtracting any costs. Also called top line or gross sales.' },
  { term: 'ROI (Return on Investment)', def: 'The profit from an investment divided by its cost, expressed as a percentage. A 50% ROI means you earned half your investment back as profit.' },
  { term: 'Stock', def: 'A share of ownership in a company. When you buy stock, you own a small piece of that business.' },
  { term: 'Supply and Demand', def: 'The economic principle that prices rise when demand exceeds supply, and fall when supply exceeds demand.' },
  { term: 'Tax Deduction', def: 'An expense that reduces your taxable income. Business expenses, charitable donations, and mortgage interest are common deductions.' },
  { term: 'Variable Cost', def: 'A cost that changes based on how much you produce or sell. Examples: materials, shipping, sales commissions.' },
  { term: 'Yield', def: 'The income returned on an investment, expressed as a percentage. For stocks, it is the annual dividend divided by the stock price.' },
];

export default function Glossary() {
  const { profile } = useUser();
  const [search, setSearch] = useState('');
  const [openIdx, setOpenIdx] = useState(null);

  const filtered = search
    ? TERMS.filter(t => t.term.toLowerCase().includes(search.toLowerCase()) || t.def.toLowerCase().includes(search.toLowerCase()))
    : TERMS;

  return (
    <Layout userName={profile?.display_name} backTo="/" backLabel="Home">
      <h1 className="page-title" style={{ fontSize: '1.6rem' }}>Glossary</h1>
      <p className="page-subtitle" style={{ marginBottom: 16 }}>
        {TERMS.length} financial terms you should know.
      </p>

      <input type="text" value={search} onChange={e => setSearch(e.target.value)}
        placeholder="Search terms..."
        style={{
          width: '100%', padding: '10px 12px', fontSize: '0.88rem',
          border: '1px solid var(--border)', background: 'var(--bg)',
          fontFamily: 'var(--font-sans)', color: 'var(--text)', fontWeight: 300,
          marginBottom: 16,
        }} />

      {filtered.length === 0 && (
        <div className="card" style={{ textAlign: 'center', padding: '32px 24px' }}>
          <p style={{ color: 'var(--text-mid)', fontWeight: 300 }}>No matching terms found.</p>
        </div>
      )}

      {filtered.map((t, i) => (
        <div key={t.term} className="card" style={{ marginBottom: 4, padding: 0, cursor: 'pointer' }}
          onClick={() => setOpenIdx(openIdx === i ? null : i)}>
          <div style={{
            display: 'flex', justifyContent: 'space-between', alignItems: 'center',
            padding: '14px 20px'
          }}>
            <span style={{ fontSize: '0.88rem', fontWeight: 500 }}>{t.term}</span>
            <span style={{ fontSize: '0.82rem', color: 'var(--text-mid)', transform: openIdx === i ? 'rotate(180deg)' : 'none', transition: 'transform 0.2s' }}>
              {'\u25be'}
            </span>
          </div>
          {openIdx === i && (
            <div style={{
              padding: '0 20px 14px', fontSize: '0.85rem', fontWeight: 300,
              lineHeight: 1.7, color: 'var(--text-mid)',
              borderTop: '1px solid var(--border)', paddingTop: 12
            }}>
              {t.def}
            </div>
          )}
        </div>
      ))}
    </Layout>
  );
}

import { useParams, useNavigate } from 'react-router-dom';
import { useState } from 'react';
import Layout from '../components/Layout';
import { useUser } from '../hooks/useUser';

export default function BusinessCalc() {
  const { programId } = useParams();
  const { profile } = useUser();

  const [price, setPrice] = useState(10);
  const [cost, setCost] = useState(3);
  const [sales, setSales] = useState(50);
  const [expenses, setExpenses] = useState(100);

  const revenue = price * sales;
  const totalCosts = cost * sales + expenses;
  const profit = revenue - totalCosts;
  const margin = revenue > 0 ? (profit / revenue * 100) : 0;
  const breakEven = price > cost ? Math.ceil(expenses / (price - cost)) : null;

  const sliderStyle = {
    width: '100%', height: 6, appearance: 'none', WebkitAppearance: 'none',
    background: 'var(--accent)', outline: 'none', borderRadius: 0, cursor: 'pointer'
  };

  const statBox = (label, value, color) => (
    <div style={{
      textAlign: 'center', padding: '20px 16px',
      background: 'var(--bg)', border: '1px solid var(--border)', flex: 1
    }}>
      <div style={{ fontSize: '0.6rem', fontWeight: 500, letterSpacing: 2, textTransform: 'uppercase', color: 'var(--text-mid)', marginBottom: 8 }}>
        {label}
      </div>
      <div style={{ fontFamily: 'var(--font-serif)', fontSize: '1.6rem', fontWeight: 300, color: color || 'var(--text)' }}>
        {value}
      </div>
    </div>
  );

  return (
    <Layout userName={profile?.display_name} backTo={`/program/${programId}`} backLabel="Back to challenge">
      <div style={{ maxWidth: 640, margin: '0 auto' }}>
        <h1 className="page-title" style={{ fontSize: '1.6rem' }}>Will my business make money?</h1>
        <p className="page-subtitle" style={{ marginBottom: 28 }}>
          Adjust the sliders to see how pricing, sales and expenses affect your profit.
        </p>

        <div className="card" style={{ padding: '28px 32px' }}>
          {/* Price */}
          <div style={{ marginBottom: 24 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 8 }}>
              <label style={{ fontSize: '0.88rem', fontWeight: 300 }}>Selling price per product</label>
              <span style={{ fontFamily: 'var(--font-serif)', fontSize: '1.1rem', fontWeight: 300 }}>${price}</span>
            </div>
            <input type="range" min={1} max={100} value={price} onChange={e => setPrice(Number(e.target.value))}
              style={sliderStyle} />
          </div>

          {/* Cost */}
          <div style={{ marginBottom: 24 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 8 }}>
              <label style={{ fontSize: '0.88rem', fontWeight: 300 }}>Cost to make each product</label>
              <span style={{ fontFamily: 'var(--font-serif)', fontSize: '1.1rem', fontWeight: 300 }}>${cost}</span>
            </div>
            <input type="range" min={0} max={80} value={cost} onChange={e => setCost(Number(e.target.value))}
              style={sliderStyle} />
          </div>

          {/* Sales */}
          <div style={{ marginBottom: 24 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 8 }}>
              <label style={{ fontSize: '0.88rem', fontWeight: 300 }}>Products sold per month</label>
              <span style={{ fontFamily: 'var(--font-serif)', fontSize: '1.1rem', fontWeight: 300 }}>{sales}</span>
            </div>
            <input type="range" min={0} max={500} step={5} value={sales} onChange={e => setSales(Number(e.target.value))}
              style={sliderStyle} />
          </div>

          {/* Fixed expenses */}
          <div style={{ marginBottom: 28 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 8 }}>
              <label style={{ fontSize: '0.88rem', fontWeight: 300 }}>Other monthly expenses (rent, marketing, etc.)</label>
              <span style={{ fontFamily: 'var(--font-serif)', fontSize: '1.1rem', fontWeight: 300 }}>${expenses}</span>
            </div>
            <input type="range" min={0} max={1000} step={10} value={expenses} onChange={e => setExpenses(Number(e.target.value))}
              style={sliderStyle} />
          </div>

          {/* Divider */}
          <div style={{ height: 2, background: 'var(--text)', marginBottom: 24 }} />

          {/* Results grid */}
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12, marginBottom: 16 }}>
            {statBox('Monthly revenue', `$${revenue.toLocaleString()}`)}
            {statBox('Monthly expenses', `$${totalCosts.toLocaleString()}`)}
            {statBox('Monthly profit', `${profit < 0 ? '−' : ''}$${Math.abs(profit).toLocaleString()}`,
              profit > 0 ? 'var(--success)' : profit < 0 ? 'var(--error)' : 'var(--text)'
            )}
            {statBox('Profit margin', revenue > 0 ? `${margin.toFixed(1)}%` : 'N/A',
              margin > 20 ? 'var(--success)' : margin > 0 ? 'var(--warning)' : 'var(--error)'
            )}
          </div>

          {/* Break-even */}
          <div style={{
            textAlign: 'center', padding: '16px 20px', marginTop: 8,
            background: breakEven && breakEven <= sales ? 'var(--success-bg)' : 'var(--warning-bg)',
            border: `1px solid ${breakEven && breakEven <= sales ? 'var(--success)' : 'var(--warning)'}`
          }}>
            <div style={{ fontSize: '0.6rem', fontWeight: 500, letterSpacing: 2, textTransform: 'uppercase', color: 'var(--text-mid)', marginBottom: 6 }}>
              Monthly break-even
            </div>
            <div style={{ fontFamily: 'var(--font-serif)', fontSize: '1.3rem', fontWeight: 300 }}>
              {breakEven !== null ? `${breakEven} products` : 'Not achievable at these prices'}
            </div>
            {breakEven !== null && (
              <div style={{ fontSize: '0.78rem', color: 'var(--text-mid)', marginTop: 4 }}>
                {breakEven <= sales
                  ? `✓ You're selling ${sales - breakEven} more than you need to break even`
                  : `You need to sell ${breakEven - sales} more products to break even`
                }
              </div>
            )}
          </div>
        </div>

        {/* Learning section */}
        <div className="card" style={{ marginTop: 16, padding: '24px 32px' }}>
          <div className="eyebrow" style={{ marginBottom: 12 }}>What do these numbers mean?</div>
          <div style={{ fontSize: '0.88rem', fontWeight: 300, lineHeight: 1.8 }}>
            <p style={{ marginBottom: 12 }}>
              <strong>Revenue</strong> is the total money your business brings in: price × sales = ${price} × {sales} = ${revenue.toLocaleString()}.
            </p>
            <p style={{ marginBottom: 12 }}>
              <strong>Expenses</strong> include the cost to make each product (${cost} × {sales} = ${(cost * sales).toLocaleString()}) plus fixed costs like rent and marketing (${expenses.toLocaleString()}). Total: ${totalCosts.toLocaleString()}.
            </p>
            <p style={{ marginBottom: 12 }}>
              <strong>Profit</strong> is what's left after expenses: ${revenue.toLocaleString()} − ${totalCosts.toLocaleString()} = {profit < 0 ? '−' : ''}${Math.abs(profit).toLocaleString()}.
              {profit < 0 ? ' A negative number means you\'re losing money.' : profit === 0 ? ' You\'re breaking even — not making or losing money.' : ' This is money you keep.'}
            </p>
            <p style={{ marginBottom: 12 }}>
              <strong>Profit margin</strong> tells you what percentage of your revenue is actual profit: {margin.toFixed(1)}%.
              {margin > 30 ? ' That\'s excellent — most successful businesses aim for 20%+.' : margin > 15 ? ' That\'s decent, but look for ways to reduce costs.' : margin > 0 ? ' That\'s tight — small changes in cost or price can make a big difference.' : ' You need to increase your price or reduce your costs.'}
            </p>
            <p>
              <strong>Break-even</strong> is the minimum number of products you must sell each month to cover all your costs.
              {breakEven !== null ? ` At $${price} per product and $${cost} cost, you need ${breakEven} sales just to break even.` : ''}
            </p>
          </div>
        </div>

        {/* Try different scenarios */}
        <div className="card" style={{ marginTop: 16, padding: '24px 32px' }}>
          <div className="eyebrow" style={{ marginBottom: 12 }}>Try these scenarios</div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
            {[
              { label: 'Lemonade stand', p: 3, c: 1, s: 40, e: 20 },
              { label: 'T-shirt business', p: 25, c: 8, s: 30, e: 200 },
              { label: 'Tutoring service', p: 40, c: 0, s: 20, e: 50 },
              { label: 'App subscription', p: 5, c: 0, s: 100, e: 500 },
            ].map(sc => (
              <button key={sc.label} onClick={() => { setPrice(sc.p); setCost(sc.c); setSales(sc.s); setExpenses(sc.e); window.scrollTo({ top: 0, behavior: 'smooth' }); }}
                className="btn-secondary" style={{ padding: '10px 16px', fontSize: '0.75rem', textAlign: 'left' }}>
                {sc.label} — ${sc.p}/product, {sc.s} sales/mo
              </button>
            ))}
          </div>
        </div>
      </div>
    </Layout>
  );
}

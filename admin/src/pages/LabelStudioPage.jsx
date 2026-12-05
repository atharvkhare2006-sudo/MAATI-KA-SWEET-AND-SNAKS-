import { useEffect, useState } from 'react';
import { Printer } from 'lucide-react';
import { adminRequest } from '../api/client.js';

export default function LabelStudioPage() {
  const [products, setProducts] = useState([]);
  const [selectedId, setSelectedId] = useState('');
  const [styleType, setStyleType] = useState('wrap'); // 'wrap' (belly band) or 'lid' (top cover)
  const [batchCode, setBatchCode] = useState('MK-2612-A1');
  const [mfdDate, setMfdDate] = useState('05 Dec 2026');
  const [fssaiNo, setFssaiNo] = useState('11526XXXXXXXXX');
  const [tagline, setTagline] = useState('Handcrafted in Pure A2 Cow Ghee · Zero Preservatives');

  useEffect(() => {
    adminRequest('/api/products?includeUnavailable=true').then((res) => {
      const list = res.products || [];
      setProducts(list);
      if (list.length > 0) setSelectedId(String(list[0].id));
    });
  }, []);

  const item = products.find((p) => String(p.id) === String(selectedId)) || products[0];

  return (
    <div>
      <div
        className="no-print"
        style={{
          display: 'flex',
          flexWrap: 'wrap',
          justifyContent: 'space-between',
          alignItems: 'center',
          gap: '1rem',
          marginBottom: '1.25rem',
        }}
      >
        <div>
          <h1 style={{ fontSize: '2rem' }}>Box Packaging Label Studio</h1>
          <p style={{ margin: 0, color: 'var(--ink-secondary)' }}>
            Rebrand generic sweet boxes into authentic Maati Ka packaging with opaque sticker /
            belly-band sleeve templates.
          </p>
        </div>
        <button type="button" className="btn btn-primary" onClick={() => window.print()}>
          <Printer size={17} />
          <span>Print Sticker Sheet</span>
        </button>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(290px, 1fr))', gap: '1.5rem', alignItems: 'start' }}>
        <div className="panel no-print">
          <div className="field">
            <label htmlFor="lbl-product">Select Menu Item</label>
            <select
              id="lbl-product"
              className="select"
              value={selectedId}
              onChange={(e) => setSelectedId(e.target.value)}
            >
              {products.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name} ({p.weight} · ₹{Number(p.price).toFixed(0)})
                </option>
              ))}
            </select>
          </div>

          <div className="field">
            <label>Label Format (To Cover Existing Box Branding)</label>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.5rem' }}>
              <button
                type="button"
                className={`btn btn-sm ${styleType === 'wrap' ? 'btn-primary' : 'btn-secondary'}`}
                onClick={() => setStyleType('wrap')}
              >
                Wraparound Sleeve
              </button>
              <button
                type="button"
                className={`btn btn-sm ${styleType === 'lid' ? 'btn-primary' : 'btn-secondary'}`}
                onClick={() => setStyleType('lid')}
              >
                Top-Lid Sticker
              </button>
            </div>
          </div>

          <div className="field">
            <label htmlFor="lbl-batch">Batch Code</label>
            <input
              id="lbl-batch"
              className="input"
              value={batchCode}
              onChange={(e) => setBatchCode(e.target.value)}
            />
          </div>
          <div className="field">
            <label htmlFor="lbl-mfd">Packed / MFD Date</label>
            <input
              id="lbl-mfd"
              className="input"
              value={mfdDate}
              onChange={(e) => setMfdDate(e.target.value)}
            />
          </div>
          <div className="field">
            <label htmlFor="lbl-fssai">FSSAI License No.</label>
            <input
              id="lbl-fssai"
              className="input"
              value={fssaiNo}
              onChange={(e) => setFssaiNo(e.target.value)}
            />
          </div>
          <div className="field">
            <label htmlFor="lbl-tag">Front Tagline</label>
            <input
              id="lbl-tag"
              className="input"
              value={tagline}
              onChange={(e) => setTagline(e.target.value)}
            />
          </div>
        </div>

        {/* Printable Label Preview */}
        {item && (
          <div className="panel" style={{ background: '#fff' }}>
            <div
              style={{
                border: '2px solid #1E1713',
                borderRadius: styleType === 'lid' ? '14px' : '4px',
                overflow: 'hidden',
                background: '#FAF6F0',
                color: '#1E1713',
              }}
            >
              {/* Top Terracotta Brand Band */}
              <div
                style={{
                  background: '#A83C24',
                  color: '#FAF6F0',
                  padding: '1.1rem 1.4rem',
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                }}
              >
                <div>
                  <strong style={{ fontFamily: 'var(--font-display)', fontSize: '1.65rem' }}>
                    MAATI KA
                  </strong>
                  <div style={{ fontSize: '0.82rem', opacity: 0.92 }}>
                    SWEETS &amp; SNACKS · PUNE ARTISAN KITCHEN
                  </div>
                </div>
                <div
                  style={{
                    background: '#FAF6F0',
                    color: '#225B3E',
                    padding: '0.35rem 0.65rem',
                    borderRadius: '6px',
                    fontWeight: 800,
                    fontSize: '0.78rem',
                    display: 'flex',
                    alignItems: 'center',
                    gap: '0.4rem',
                  }}
                >
                  <span
                    style={{
                      width: '12px',
                      height: '12px',
                      border: '1.5px solid #225B3E',
                      display: 'inline-grid',
                      placeItems: 'center',
                    }}
                  >
                    <span
                      style={{
                        width: '6px',
                        height: '6px',
                        borderRadius: '50%',
                        background: '#225B3E',
                      }}
                    />
                  </span>
                  100% VEG
                </div>
              </div>

              {/* Main Product Face */}
              <div style={{ padding: '1.4rem' }}>
                <div
                  style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'flex-start',
                    gap: '1rem',
                    borderBottom: '1px solid #D9CBB9',
                    paddingBottom: '1rem',
                  }}
                >
                  <div>
                    <h2 style={{ fontSize: '2rem', marginBottom: '0.35rem' }}>{item.name}</h2>
                    <p style={{ margin: 0, fontSize: '0.92rem', color: '#5E4D42' }}>{tagline}</p>
                  </div>
                  <div
                    style={{
                      background: '#1E1713',
                      color: '#FAF6F0',
                      padding: '0.55rem 0.95rem',
                      borderRadius: '8px',
                      textAlign: 'right',
                    }}
                  >
                    <div style={{ fontSize: '0.72rem', opacity: 0.8 }}>NET WEIGHT</div>
                    <strong className="tabular-nums" style={{ fontSize: '1.15rem' }}>
                      {item.weight}
                    </strong>
                  </div>
                </div>

                {/* Ingredients & Storage + Back/Side Flap Details */}
                <div
                  style={{
                    display: 'grid',
                    gridTemplateColumns: styleType === 'wrap' ? '1.3fr 1fr' : '1fr',
                    gap: '1.25rem',
                    paddingTop: '1rem',
                    fontSize: '0.86rem',
                  }}
                >
                  <div>
                    <strong>INGREDIENTS:</strong>
                    <p style={{ margin: '0.2rem 0 0.7rem', color: '#5E4D42' }}>
                      {item.ingredients || item.description}
                    </p>
                    <strong>STORAGE &amp; BEST BEFORE:</strong>
                    <p style={{ margin: '0.2rem 0 0', color: '#5E4D42' }}>
                      Store in a cool, dry airtight container. Best before{' '}
                      <strong>{item.shelf_life || '15 days'}</strong> from MFD.
                    </p>
                  </div>

                  <div
                    style={{
                      background: '#F2EBE0',
                      padding: '0.9rem 1rem',
                      borderRadius: '8px',
                      display: 'grid',
                      gap: '0.35rem',
                    }}
                  >
                    <div>
                      <strong>MRP:</strong>{' '}
                      <span className="tabular-nums">₹{Number(item.price).toFixed(2)} (Incl. of all taxes)</span>
                    </div>
                    <div>
                      <strong>PKD / MFD:</strong> <span className="tabular-nums">{mfdDate}</span>
                    </div>
                    <div>
                      <strong>BATCH NO:</strong> <span className="tabular-nums">{batchCode}</span>
                    </div>
                    <div>
                      <strong>FSSAI LIC:</strong> <span className="tabular-nums">{fssaiNo}</span>
                    </div>
                    <div style={{ marginTop: '0.25rem', fontSize: '0.78rem', color: '#5E4D42' }}>
                      Order &amp; Track Live: <strong>maatika.in/track</strong>
                    </div>
                  </div>
                </div>
              </div>
            </div>

            <div className="no-print" style={{ marginTop: '1rem', fontSize: '0.88rem', color: 'var(--ink-secondary)' }}>
              <strong>Tip for covering another brand&apos;s box:</strong> Print on opaque matte
              kraft/ivory vinyl sticker paper (120–150 GSM) so underlying print never shows through. Use
              a full top-lid sticker for main branding + a side tamper-seal strip across the opening flap.
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

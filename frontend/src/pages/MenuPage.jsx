import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Search, SlidersHorizontal } from 'lucide-react';
import { apiRequest } from '../api/client.js';
import ProductCard from '../components/ProductCard.jsx';

export default function MenuPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const initialCategory = searchParams.get('category') || 'all';

  const [categories, setCategories] = useState([]);
  const [products, setProducts] = useState([]);
  const [selectedCategory, setSelectedCategory] = useState(initialCategory);
  const [searchQuery, setSearchQuery] = useState('');
  const [sortBy, setSortBy] = useState('featured');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    setSelectedCategory(searchParams.get('category') || 'all');
  }, [searchParams]);

  useEffect(() => {
    apiRequest('/api/categories').then((res) => setCategories(res.categories || []));
  }, []);

  useEffect(() => {
    setLoading(true);
    const params = new URLSearchParams();
    if (selectedCategory !== 'all') params.set('category', selectedCategory);
    if (searchQuery.trim()) params.set('search', searchQuery.trim());
    if (sortBy) params.set('sort', sortBy);

    const timer = setTimeout(() => {
      apiRequest(`/api/products?${params.toString()}`)
        .then((res) => setProducts(res.products || []))
        .finally(() => setLoading(false));
    }, 150);

    return () => clearTimeout(timer);
  }, [selectedCategory, searchQuery, sortBy]);

  function selectCategory(slug) {
    setSelectedCategory(slug);
    if (slug === 'all') {
      setSearchParams({});
    } else {
      setSearchParams({ category: slug });
    }
  }

  return (
    <main className="section-block">
      <div className="container">
        <div className="section-header" style={{ marginBottom: '1.5rem' }}>
          <div>
            <h1>Full Sweet &amp; Snack Menu</h1>
            <p>Browse every handcrafted sweet, crunchy namkeen, and fasting specialty.</p>
          </div>
        </div>

        <div
          className="panel"
          style={{
            marginBottom: '1.75rem',
            display: 'grid',
            gridTemplateColumns: '1fr auto',
            gap: '1rem',
            alignItems: 'center',
          }}
        >
          <div style={{ position: 'relative' }}>
            <Search
              size={18}
              style={{
                position: 'absolute',
                left: '0.9rem',
                top: '50%',
                transform: 'translateY(-50%)',
                color: 'var(--ink-muted)',
              }}
            />
            <input
              type="search"
              className="input"
              style={{ paddingLeft: '2.6rem' }}
              placeholder="Search modak, puran poli, chakli, chivda, ghee..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              aria-label="Search sweets and snacks"
            />
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
            <SlidersHorizontal size={16} color="var(--ink-secondary)" />
            <select
              className="select"
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value)}
              aria-label="Sort menu items"
            >
              <option value="featured">Recommended</option>
              <option value="price_asc">Price: Low to High</option>
              <option value="price_desc">Price: High to Low</option>
              <option value="newest">Newest Additions</option>
            </select>
          </div>
        </div>

        <div className="pill-group" style={{ marginBottom: '1.8rem' }}>
          <button
            type="button"
            className={`filter-pill ${selectedCategory === 'all' ? 'active' : ''}`}
            onClick={() => selectCategory('all')}
          >
            All Categories
          </button>
          {categories.map((cat) => (
            <button
              key={cat.id}
              type="button"
              className={`filter-pill ${selectedCategory === cat.slug ? 'active' : ''}`}
              onClick={() => selectCategory(cat.slug)}
            >
              {cat.name}
            </button>
          ))}
        </div>

        {loading ? (
          <p style={{ color: 'var(--ink-secondary)' }}>Loading menu items...</p>
        ) : products.length === 0 ? (
          <div className="panel" style={{ textAlign: 'center', padding: '3rem' }}>
            <h3 style={{ marginBottom: '0.5rem' }}>No sweets or snacks matched your search</h3>
            <p style={{ color: 'var(--ink-secondary)', marginInline: 'auto', marginBottom: '1.25rem' }}>
              Try clearing your search or exploring another category.
            </p>
            <button
              type="button"
              className="btn btn-primary"
              onClick={() => {
                setSearchQuery('');
                selectCategory('all');
              }}
            >
              Reset Filters
            </button>
          </div>
        ) : (
          <div className="product-grid">
            {products.map((product) => (
              <ProductCard key={product.id} product={product} />
            ))}
          </div>
        )}
      </div>
    </main>
  );
}

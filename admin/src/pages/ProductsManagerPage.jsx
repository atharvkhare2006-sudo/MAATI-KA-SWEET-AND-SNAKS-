import { useEffect, useState } from 'react';
import { Pencil, Plus, Trash2, Upload, X } from 'lucide-react';
import { adminRequest, resolveImageUrl } from '../api/client.js';

const EMPTY_FORM = {
  category_id: '',
  name: '',
  description: '',
  price: '',
  compare_at_price: '',
  weight: '250g',
  stock: 40,
  image_url: '/images/modak.jpg',
  badge: '',
  shelf_life: '15 days airtight',
  ingredients: '',
  is_featured: false,
  is_available: true,
};

export default function ProductsManagerPage() {
  const [products, setProducts] = useState([]);
  const [categories, setCategories] = useState([]);
  const [search, setSearch] = useState('');
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState(EMPTY_FORM);
  const [modalOpen, setModalOpen] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [feedback, setFeedback] = useState('');

  async function loadAll() {
    const [prodRes, catRes] = await Promise.all([
      adminRequest('/api/products?includeUnavailable=true'),
      adminRequest('/api/categories'),
    ]);
    setProducts(prodRes.products || []);
    setCategories(catRes.categories || []);
  }

  useEffect(() => {
    loadAll().catch((err) => setError(err.message));
  }, []);

  function openCreateModal() {
    setEditing(null);
    setForm({
      ...EMPTY_FORM,
      category_id: categories[0]?.id || '',
    });
    setModalOpen(true);
  }

  function openEditModal(product) {
    setEditing(product);
    setForm({
      category_id: product.category_id,
      name: product.name,
      description: product.description,
      price: product.price,
      compare_at_price: product.compare_at_price ?? '',
      weight: product.weight,
      stock: product.stock,
      image_url: product.image_url,
      badge: product.badge || '',
      shelf_life: product.shelf_life || '',
      ingredients: product.ingredients || '',
      is_featured: Boolean(product.is_featured),
      is_available: Boolean(product.is_available),
    });
    setModalOpen(true);
  }

  async function handleImageUpload(e) {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(true);
    setError('');
    try {
      const fd = new FormData();
      fd.append('image', file);
      const res = await adminRequest('/api/products/upload-image', {
        method: 'POST',
        body: fd,
        isFormData: true,
      });
      setForm((prev) => ({ ...prev, image_url: res.imageUrl }));
    } catch (err) {
      setError(err.message);
    } finally {
      setUploading(false);
    }
  }

  async function handleSave(e) {
    e.preventDefault();
    setSaving(true);
    setError('');
    setFeedback('');
    try {
      if (editing) {
        await adminRequest(`/api/products/${editing.id}`, {
          method: 'PUT',
          body: form,
        });
        setFeedback(`Updated "${form.name}" successfully.`);
      } else {
        await adminRequest('/api/products', {
          method: 'POST',
          body: form,
        });
        setFeedback(`Added "${form.name}" to the storefront.`);
      }
      setModalOpen(false);
      await loadAll();
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete(product) {
    if (!window.confirm(`Delete "${product.name}" from menu?`)) return;
    setError('');
    try {
      await adminRequest(`/api/products/${product.id}`, { method: 'DELETE' });
      setFeedback(`Deleted "${product.name}".`);
      await loadAll();
    } catch (err) {
      setError(err.message);
    }
  }

  const filtered = products.filter(
    (p) =>
      !search.trim() ||
      p.name.toLowerCase().includes(search.toLowerCase()) ||
      p.category_name.toLowerCase().includes(search.toLowerCase())
  );

  return (
    <div>
      <div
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
          <h1 style={{ fontSize: '2rem' }}>Menu Items &amp; Pricing</h1>
          <p style={{ margin: 0, color: 'var(--ink-secondary)' }}>
            Add new sweets or snacks, adjust weights/stock, and upload product photos.
          </p>
        </div>
        <button type="button" className="btn btn-primary" onClick={openCreateModal}>
          <Plus size={17} />
          <span>Add New Item</span>
        </button>
      </div>

      {error && (
        <div className="alert alert-error" style={{ marginBottom: '1rem' }}>
          {error}
        </div>
      )}
      {feedback && (
        <div className="alert alert-success" style={{ marginBottom: '1rem' }}>
          {feedback}
        </div>
      )}

      <div className="panel" style={{ marginBottom: '1.25rem' }}>
        <input
          type="search"
          className="input"
          placeholder="Filter menu items by name or category..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
      </div>

      <div className="panel data-table-wrap">
        <table className="data-table">
          <thead>
            <tr>
              <th>Item</th>
              <th>Category</th>
              <th>Weight</th>
              <th>Price</th>
              <th>Stock</th>
              <th>Status</th>
              <th>Actions</th>
            </tr>
          </thead>
          <tbody>
            {filtered.map((product) => (
              <tr key={product.id}>
                <td>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
                    <img
                      src={resolveImageUrl(product.image_url)}
                      alt={product.name}
                      style={{ width: '48px', height: '48px', objectFit: 'cover', borderRadius: '6px' }}
                    />
                    <div>
                      <strong>{product.name}</strong>
                      {product.badge && (
                        <div style={{ fontSize: '0.78rem', color: 'var(--ink-secondary)' }}>
                          {product.badge}
                        </div>
                      )}
                    </div>
                  </div>
                </td>
                <td>{product.category_name}</td>
                <td className="tabular-nums">{product.weight}</td>
                <td className="tabular-nums">
                  <strong>₹{Number(product.price).toFixed(0)}</strong>
                </td>
                <td className="tabular-nums">{product.stock}</td>
                <td>
                  <span
                    className={`status-badge ${
                      product.is_available ? 'status-DELIVERED' : 'status-CANCELLED'
                    }`}
                  >
                    {product.is_available ? 'Active' : 'Hidden'}
                  </span>
                </td>
                <td>
                  <div style={{ display: 'flex', gap: '0.45rem' }}>
                    <button
                      type="button"
                      className="btn btn-secondary btn-sm"
                      onClick={() => openEditModal(product)}
                    >
                      <Pencil size={14} />
                      <span>Edit</span>
                    </button>
                    <button
                      type="button"
                      className="btn btn-danger btn-sm"
                      onClick={() => handleDelete(product)}
                    >
                      <Trash2 size={14} />
                    </button>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {modalOpen && (
        <div className="modal-backdrop" role="dialog" aria-modal="true" aria-label="Product editor">
          <div className="modal-card">
            <div
              style={{
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                marginBottom: '1rem',
              }}
            >
              <h2 style={{ fontSize: '1.45rem' }}>{editing ? `Edit ${editing.name}` : 'Add New Menu Item'}</h2>
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                onClick={() => setModalOpen(false)}
              >
                <X size={16} />
              </button>
            </div>

            <form onSubmit={handleSave}>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.85rem' }}>
                <div className="field">
                  <label htmlFor="prod-name">Item Name</label>
                  <input
                    id="prod-name"
                    className="input"
                    required
                    value={form.name}
                    onChange={(e) => setForm({ ...form, name: e.target.value })}
                  />
                </div>
                <div className="field">
                  <label htmlFor="prod-cat">Category</label>
                  <select
                    id="prod-cat"
                    className="select"
                    required
                    value={form.category_id}
                    onChange={(e) => setForm({ ...form, category_id: Number(e.target.value) })}
                  >
                    {categories.map((cat) => (
                      <option key={cat.id} value={cat.id}>
                        {cat.name}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: '0.85rem' }}>
                <div className="field">
                  <label htmlFor="prod-price">Price (₹)</label>
                  <input
                    id="prod-price"
                    type="number"
                    min="1"
                    step="0.01"
                    className="input"
                    required
                    value={form.price}
                    onChange={(e) => setForm({ ...form, price: e.target.value })}
                  />
                </div>
                <div className="field">
                  <label htmlFor="prod-weight">Weight / Pack</label>
                  <input
                    id="prod-weight"
                    className="input"
                    required
                    value={form.weight}
                    onChange={(e) => setForm({ ...form, weight: e.target.value })}
                    placeholder="250g"
                  />
                </div>
                <div className="field">
                  <label htmlFor="prod-stock">Stock Count</label>
                  <input
                    id="prod-stock"
                    type="number"
                    min="0"
                    className="input"
                    required
                    value={form.stock}
                    onChange={(e) => setForm({ ...form, stock: Number(e.target.value) })}
                  />
                </div>
              </div>

              <div className="field">
                <label htmlFor="prod-desc">Description</label>
                <textarea
                  id="prod-desc"
                  rows={2}
                  className="textarea"
                  required
                  value={form.description}
                  onChange={(e) => setForm({ ...form, description: e.target.value })}
                />
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.85rem' }}>
                <div className="field">
                  <label htmlFor="prod-badge">Badge (Optional)</label>
                  <input
                    id="prod-badge"
                    className="input"
                    value={form.badge}
                    onChange={(e) => setForm({ ...form, badge: e.target.value })}
                    placeholder="Bestseller, Pure Ghee..."
                  />
                </div>
                <div className="field">
                  <label htmlFor="prod-shelf">Shelf Life</label>
                  <input
                    id="prod-shelf"
                    className="input"
                    value={form.shelf_life}
                    onChange={(e) => setForm({ ...form, shelf_life: e.target.value })}
                  />
                </div>
              </div>

              <div className="field">
                <label htmlFor="prod-ingredients">Key Ingredients</label>
                <input
                  id="prod-ingredients"
                  className="input"
                  value={form.ingredients}
                  onChange={(e) => setForm({ ...form, ingredients: e.target.value })}
                />
              </div>

              <div className="field">
                <label htmlFor="prod-img">Image Path / Upload</label>
                <div style={{ display: 'flex', gap: '0.6rem', alignItems: 'center' }}>
                  <input
                    id="prod-img"
                    className="input"
                    value={form.image_url}
                    onChange={(e) => setForm({ ...form, image_url: e.target.value })}
                  />
                  <label className="btn btn-secondary btn-sm" style={{ flexShrink: 0 }}>
                    <Upload size={14} />
                    <span>{uploading ? 'Uploading...' : 'Upload'}</span>
                    <input type="file" accept="image/*" hidden onChange={handleImageUpload} />
                  </label>
                </div>
              </div>

              <div style={{ display: 'flex', gap: '1.5rem', marginBottom: '1.2rem' }}>
                <label style={{ display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
                  <input
                    type="checkbox"
                    checked={form.is_featured}
                    onChange={(e) => setForm({ ...form, is_featured: e.target.checked })}
                  />
                  <span>Show in Home Bestsellers</span>
                </label>
                <label style={{ display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
                  <input
                    type="checkbox"
                    checked={form.is_available}
                    onChange={(e) => setForm({ ...form, is_available: e.target.checked })}
                  />
                  <span>Available on Storefront</span>
                </label>
              </div>

              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.65rem' }}>
                <button
                  type="button"
                  className="btn btn-secondary"
                  onClick={() => setModalOpen(false)}
                >
                  Cancel
                </button>
                <button type="submit" className="btn btn-primary" disabled={saving}>
                  {saving ? 'Saving...' : editing ? 'Save Changes' : 'Create Product'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

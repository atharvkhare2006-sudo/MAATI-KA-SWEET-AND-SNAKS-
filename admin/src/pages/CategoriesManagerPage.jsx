import { useEffect, useState } from 'react';
import { Plus, Trash2 } from 'lucide-react';
import { adminRequest } from '../api/client.js';

export default function CategoriesManagerPage() {
  const [categories, setCategories] = useState([]);
  const [form, setForm] = useState({ name: '', description: '', display_order: 5 });
  const [error, setError] = useState('');
  const [feedback, setFeedback] = useState('');

  async function loadCategories() {
    const res = await adminRequest('/api/categories');
    setCategories(res.categories || []);
  }

  useEffect(() => {
    loadCategories().catch((err) => setError(err.message));
  }, []);

  async function handleCreate(e) {
    e.preventDefault();
    setError('');
    setFeedback('');
    try {
      await adminRequest('/api/categories', { method: 'POST', body: form });
      setForm({ name: '', description: '', display_order: categories.length + 1 });
      setFeedback('Category created.');
      await loadCategories();
    } catch (err) {
      setError(err.message);
    }
  }

  async function handleDelete(cat) {
    if (!window.confirm(`Delete category "${cat.name}"?`)) return;
    setError('');
    try {
      await adminRequest(`/api/categories/${cat.id}`, { method: 'DELETE' });
      setFeedback(`Deleted "${cat.name}".`);
      await loadCategories();
    } catch (err) {
      setError(err.message);
    }
  }

  return (
    <div>
      <div style={{ marginBottom: '1.25rem' }}>
        <h1 style={{ fontSize: '2rem' }}>Categories</h1>
        <p style={{ margin: 0, color: 'var(--ink-secondary)' }}>
          Organize sweets and snacks across customer menu filters.
        </p>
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

      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1.5fr', gap: '1.5rem', alignItems: 'start' }}>
        <form className="panel" onSubmit={handleCreate}>
          <h2 style={{ fontSize: '1.3rem', marginBottom: '1rem' }}>Add Category</h2>
          <div className="field">
            <label htmlFor="cat-name">Category Name</label>
            <input
              id="cat-name"
              className="input"
              required
              value={form.name}
              onChange={(e) => setForm({ ...form, name: e.target.value })}
              placeholder="Diwali Gift Hampers"
            />
          </div>
          <div className="field">
            <label htmlFor="cat-desc">Description</label>
            <textarea
              id="cat-desc"
              rows={2}
              className="textarea"
              value={form.description}
              onChange={(e) => setForm({ ...form, description: e.target.value })}
            />
          </div>
          <div className="field">
            <label htmlFor="cat-order">Display Order</label>
            <input
              id="cat-order"
              type="number"
              className="input"
              value={form.display_order}
              onChange={(e) => setForm({ ...form, display_order: Number(e.target.value) })}
            />
          </div>
          <button type="submit" className="btn btn-primary" style={{ width: '100%' }}>
            <Plus size={16} />
            <span>Create Category</span>
          </button>
        </form>

        <div className="panel data-table-wrap">
          <table className="data-table">
            <thead>
              <tr>
                <th>Name</th>
                <th>Slug</th>
                <th>Items</th>
                <th>Order</th>
                <th>Action</th>
              </tr>
            </thead>
            <tbody>
              {categories.map((cat) => (
                <tr key={cat.id}>
                  <td>
                    <strong>{cat.name}</strong>
                    <div style={{ fontSize: '0.82rem', color: 'var(--ink-secondary)' }}>
                      {cat.description}
                    </div>
                  </td>
                  <td>
                    <code>{cat.slug}</code>
                  </td>
                  <td className="tabular-nums">{cat.product_count}</td>
                  <td className="tabular-nums">{cat.display_order}</td>
                  <td>
                    <button
                      type="button"
                      className="btn btn-danger btn-sm"
                      onClick={() => handleDelete(cat)}
                    >
                      <Trash2 size={14} />
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

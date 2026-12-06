import { useEffect, useRef, useState } from 'react';
import { Bot, Plus, Send, Sparkles, X } from 'lucide-react';
import { apiRequest, resolveImageUrl } from '../api/client.js';
import { useCart } from '../context/CartContext.jsx';

const STARTER_PROMPTS = [
  'Best sweets for gifting under ₹400?',
  'Crunchy snacks for evening tea',
  'Fast-day (Upvas) special items?',
  'Do you offer free delivery & live tracking?',
];

export default function AiConcierge() {
  const { addToCart } = useCart();
  const [open, setOpen] = useState(false);
  const [input, setInput] = useState('');
  const [sending, setSending] = useState(false);
  const [messages, setMessages] = useState([
    {
      id: 'welcome',
      role: 'assistant',
      text: 'Namaste! I am the Maati Ka Mithai AI Assistant. Ask me about gift boxes, pure ghee sweets, Upvas snacks, shelf life, or budget picks.',
      products: [],
      poweredBy: 'maati-ai',
    },
  ]);
  const listRef = useRef(null);

  useEffect(() => {
    if (listRef.current) {
      listRef.current.scrollTop = listRef.current.scrollHeight;
    }
  }, [messages, open]);

  async function sendQuestion(questionText) {
    const trimmed = String(questionText || input).trim();
    if (!trimmed || sending) return;

    const userMsg = { id: `u-${Date.now()}`, role: 'user', text: trimmed };
    setMessages((prev) => [...prev, userMsg]);
    setInput('');
    setSending(true);

    try {
      const res = await apiRequest('/api/ai/chat', {
        method: 'POST',
        body: { message: trimmed },
      });
      setMessages((prev) => [
        ...prev,
        {
          id: `a-${Date.now()}`,
          role: 'assistant',
          text: res.reply,
          products: res.suggestedProducts || [],
          poweredBy: res.poweredBy || 'maati-ai',
        },
      ]);
    } catch (err) {
      setMessages((prev) => [
        ...prev,
        {
          id: `err-${Date.now()}`,
          role: 'assistant',
          text: err.message || 'Unable to reach AI concierge right now. Please try again in a moment.',
          products: [],
          poweredBy: 'fallback',
        },
      ]);
    } finally {
      setSending(false);
    }
  }

  function handleSubmit(e) {
    e.preventDefault();
    sendQuestion(input);
  }

  return (
    <>
      {!open && (
        <button
          type="button"
          className="ai-fab-trigger"
          onClick={() => setOpen(true)}
          aria-label="Open Mithai AI Concierge"
        >
          <Sparkles size={18} />
          <span>Mithai AI</span>
        </button>
      )}

      {open && (
        <section className="ai-drawer-panel" aria-label="Maati Ka AI Concierge">
          <div className="ai-drawer-header">
            <div className="ai-drawer-title">
              <div className="ai-avatar-circle">
                <Bot size={18} />
              </div>
              <div>
                <strong>Maati Ka Mithai AI</strong>
                <span>Kitchen-grounded concierge</span>
              </div>
            </div>
            <button
              type="button"
              className="ai-close-btn"
              onClick={() => setOpen(false)}
              aria-label="Close AI Concierge"
            >
              <X size={18} />
            </button>
          </div>

          <div className="ai-chip-row">
            {STARTER_PROMPTS.map((prompt) => (
              <button
                key={prompt}
                type="button"
                className="ai-starter-chip"
                onClick={() => sendQuestion(prompt)}
                disabled={sending}
              >
                {prompt}
              </button>
            ))}
          </div>

          <div className="ai-messages-list" ref={listRef}>
            {messages.map((msg) => (
              <div key={msg.id} className={`ai-bubble ${msg.role}`}>
                <p>{msg.text}</p>
                {Array.isArray(msg.products) && msg.products.length > 0 && (
                  <div className="ai-product-suggestions">
                    {msg.products.map((prod) => (
                      <div key={prod.id} className="ai-product-mini">
                        <img src={resolveImageUrl(prod.image_url)} alt={prod.name} />
                        <div className="ai-product-mini-info">
                          <strong>{prod.name}</strong>
                          <span>
                            ₹{Number(prod.price).toFixed(0)} · {prod.weight}
                          </span>
                        </div>
                        <button
                          type="button"
                          className="btn btn-primary btn-xs"
                          onClick={() => addToCart(prod, 1, { openDrawer: false })}
                          aria-label={`Add ${prod.name} to bag`}
                        >
                          <Plus size={14} /> Add
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            ))}
            {sending && (
              <div className="ai-bubble assistant">
                <p>Checking fresh kitchen batches...</p>
              </div>
            )}
          </div>

          <form className="ai-input-bar" onSubmit={handleSubmit}>
            <input
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder="Ask about sweets, gifting, spice, or budget..."
              maxLength={400}
              disabled={sending}
            />
            <button type="submit" className="ai-send-btn" disabled={sending || !input.trim()} aria-label="Send">
              <Send size={16} />
            </button>
          </form>
        </section>
      )}
    </>
  );
}

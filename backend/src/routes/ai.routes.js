import { Router } from 'express';
import { GoogleGenAI } from '@google/genai';
import { pool } from '../config/db.js';
import { env } from '../config/env.js';
import { asyncHandler, HttpError } from '../middleware/errorHandler.js';

const router = Router();

function pickCatalogSuggestions(queryText, products) {
  const q = queryText.toLowerCase();
  const scored = products.map((p) => {
    let score = p.is_featured ? 1 : 0;
    const text = `${p.name} ${p.category_name} ${p.description} ${p.ingredients || ''} ${p.badge || ''}`.toLowerCase();

    for (const token of q.split(/\s+/).filter((t) => t.length > 2)) {
      if (text.includes(token)) score += 4;
    }

    if (q.includes('fast') || q.includes('upvas')) {
      if (p.category_slug === 'fasting-specials') score += 6;
    }
    if (q.includes('snack') || q.includes('crunch') || q.includes('namkeen') || q.includes('tea')) {
      if (p.category_slug === 'crunchy-namkeen') score += 6;
    }
    if (q.includes('sweet') || q.includes('mithai') || q.includes('gift') || q.includes('festival') || q.includes('diwali') || q.includes('ganpati')) {
      if (p.category_slug === 'festive-sweets' || p.category_slug === 'ghee-mithai') score += 5;
    }
    if ((q.includes('under 300') || q.includes('budget') || q.includes('cheap')) && Number(p.price) <= 300) {
      score += 5;
    }

    return { product: p, score };
  });

  scored.sort((a, b) => b.score - a.score || Number(a.product.price) - Number(b.product.price));
  return scored.slice(0, 3).map((s) => s.product);
}

router.post(
  '/chat',
  asyncHandler(async (req, res) => {
    if (typeof req.body.message !== 'string') {
      throw new HttpError(400, 'Please enter a message.');
    }
    const message = req.body.message.trim();
    if (!message || message.length > 500) {
      throw new HttpError(400, 'Message must be 1 to 500 characters.');
    }

    const [products] = await pool.query(
      `SELECT p.id, p.name, p.slug, p.price, p.weight, p.image_url, p.badge, p.shelf_life, p.ingredients, p.description, p.is_featured,
              c.name AS category_name, c.slug AS category_slug
       FROM products p
       JOIN categories c ON c.id = p.category_id
       WHERE p.is_available = 1 AND p.stock > 0
       ORDER BY p.is_featured DESC, p.id ASC`
    );

    const suggestedProducts = pickCatalogSuggestions(message, products);

    if (env.geminiApiKey) {
      try {
        const ai = new GoogleGenAI({ apiKey: env.geminiApiKey });
        const catalogSummary = products
          .map(
            (p) =>
              `- ${p.name} (${p.category_name}, ${p.weight}, ₹${Number(p.price).toFixed(0)}, shelf life: ${p.shelf_life || 'fresh'}): ${p.description}`
          )
          .join('\n');

        const response = await ai.models.generateContent({
          model: 'gemini-2.5-flash',
          contents: `Customer question: "${message}"`,
          config: {
            systemInstruction: `You are the Maati Ka Sweets & Snacks AI Concierge. Help customers pick authentic Indian sweets and snacks strictly from our live catalog below. Keep answers warm, concise (2-4 sentences), accurate to prices/weights/shelf-life, and mention free delivery above ₹499.\n\nLIVE CATALOG:\n${catalogSummary}`,
          },
        });

        return res.json({
          reply: response.text || 'Here are my top fresh picks from our Pune kitchen:',
          suggestedProducts,
          poweredBy: 'gemini-2.5-flash',
        });
      } catch (err) {
        console.warn('[AI Fallback]', err.message);
      }
    }

    // Catalog-grounded smart concierge fallback when GEMINI_API_KEY isn't configured yet
    const names = suggestedProducts.map((p) => `${p.name} (${p.weight} · ₹${Number(p.price).toFixed(0)})`).join(', ');
    let reply = `For "${message}", I recommend our freshest kitchen picks: ${names}.`;
    if (message.toLowerCase().includes('shelf') || message.toLowerCase().includes('travel')) {
      reply = `For longer shelf life or travel, try ${names} — packed airtight with zero synthetic preservatives.`;
    } else if (message.toLowerCase().includes('delivery') || message.toLowerCase().includes('track')) {
      reply = `Orders ₹499+ unlock free doorstep delivery, with live kitchen ETA and GPS delivery map tracking once dispatched! You might also like: ${names}.`;
    } else if (message.toLowerCase().includes('fast') || message.toLowerCase().includes('upvas')) {
      reply = `For fasting / Upvas days, our top kitchen-pure pick is ${names}.`;
    }

    return res.json({
      reply,
      suggestedProducts,
      poweredBy: 'maati-ka-catalog-ai',
    });
  })
);

export default router;

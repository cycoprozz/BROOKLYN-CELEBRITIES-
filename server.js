import express from 'express';
import cors from 'cors';
import morgan from 'morgan';
import dotenv from 'dotenv';
import crypto from 'crypto';
import rateLimit from 'express-rate-limit';
import { shopifyAdmin, shopifyStorefront } from './src/shopify.js';
import { hubspotUpsertContactDeal, hubspotHealth } from './src/hubspot.js';

dotenv.config();

const app = express();
app.use(express.json({limit:'2mb'}));
app.use(morgan('tiny'));

// Rate limit
const limiter = rateLimit({ windowMs: 60 * 1000, max: 120 });
app.use(limiter);

// CORS
const allowed = (process.env.ALLOWED_ORIGINS||'').split(',').map(s=>s.trim()).filter(Boolean);
app.use(cors({
  origin: function(origin, cb){
    if(!origin) return cb(null, true);
    if(allowed.length===0 || allowed.includes(origin)) return cb(null, true);
    return cb(new Error('Not allowed by CORS'), false);
  },
  credentials: true
}));

// Landing
app.get('/', (_req, res)=>{
  res.type('html').send(`
    <style>body{font-family:system-ui,Segoe UI,Roboto;margin:40px;line-height:1.6}</style>
    <h1>BSL API Bridge</h1>
    <p>Endpoints</p>
    <ul>
      <li>GET /health</li>
      <li>GET /api/products</li>
      <li>GET /api/collections</li>
      <li>POST /api/create-checkout</li>
      <li>POST /api/customer</li>
      <li>POST /api/draft-order</li>
      <li>GET /webhooks/health</li>
      <li>GET /hubspot/health</li>
    </ul>
  `);
});

// Health endpoints
app.get('/health', (_req, res)=> res.json({ok:true}));
app.get('/webhooks/health', (_req,res)=> res.json({ok:true, webhook:'orders/create'}));
app.get('/hubspot/health', async (_req,res)=>{
  try { const ok = await hubspotHealth(); res.json({ok}); }
  catch(e){ res.status(500).json({ok:false, error:e.message}); }
});

// Storefront queries
app.get('/api/products', async (_req, res)=>{
  try{
    const q = `#graphql { products(first: 12) { edges { node { id title handle featuredImage { url } } } } }`;
    const data = await shopifyStorefront(q);
    res.json(data);
  }catch(e){ res.status(500).json({error: e.message}); }
});

app.get('/api/collections', async (_req, res)=>{
  try{
    const q = `#graphql { collections(first: 12) { edges { node { id title handle image { url } } } } }`;
    const data = await shopifyStorefront(q);
    res.json(data);
  }catch(e){ res.status(500).json({error: e.message}); }
});

// Create checkout (Storefront)
app.post('/api/create-checkout', async (req, res)=>{
  try{
    const { lines = [], email } = req.body;
    const q = `#graphql
      mutation($lines: [CheckoutLineItemInput!]!, $email: String){
        checkoutCreate(input: { lineItems: $lines, email: $email }) {
          checkout { id webUrl }
          userErrors { field message }
        }
      }`;
    const data = await shopifyStorefront(q, { lines, email });
    res.json(data?.checkoutCreate);
  }catch(e){ res.status(500).json({error:e.message}); }
});

// Admin: create customer
app.post('/api/customer', async (req, res)=>{
  try{
    const { email, first_name, last_name, phone } = req.body;
    const resp = await shopifyAdmin('POST', `/customers.json`, {
      customer: { email, first_name, last_name, phone, tags: 'newsletter,site' }
    });
    res.json(resp);
  }catch(e){ res.status(500).json({error:e.message, detail:e.response?.data}); }
});

// Admin: create draft order
app.post('/api/draft-order', async (req, res)=>{
  try{
    const { email, line_items = [], note } = req.body; // [{variant_id, quantity}]
    const body = { draft_order: { email, line_items, note: note || 'BSL draft' } };
    const resp = await shopifyAdmin('POST', `/draft_orders.json`, body);
    res.json(resp);
  }catch(e){ res.status(500).json({error:e.message, detail:e.response?.data}); }
});

// Webhook: Orders create → HubSpot
app.post('/webhooks/orders/create', express.raw({type: 'application/json'}), async (req, res)=>{
  try{
    const hmac = req.get('X-Shopify-Hmac-Sha256');
    const digest = crypto.createHmac('sha256', process.env.SHOPIFY_WEBHOOK_SECRET).update(req.body).digest('base64');
    if (hmac !== digest) return res.status(401).send('invalid signature');

    const payload = JSON.parse(req.body.toString());
    const email = payload.email;
    const total = payload.total_price;
    const orderId = payload.id;
    await hubspotUpsertContactDeal({ email, total, orderId, line_items: payload.line_items });
    res.status(200).send('ok');
  }catch(e){ console.error(e); res.status(500).send('error'); }
});

const port = process.env.PORT || 8080;
app.listen(port, ()=> console.log('API bridge running on :' + port));

# Brooklyn Celebrity API Bridge (v3)

Keep your **Shopify Admin** secrets server-side while your static HTML calls safe endpoints.
- Storefront API → list products + create checkout
- Admin API → create customer + draft order
- Webhooks → orders/create → HubSpot Contact + Deal

## Run locally
```bash
cp .env.sample .env   # fill keys
npm install
node server.js
curl -s http://localhost:8080/health
```

## Env vars
- SHOPIFY_STORE_DOMAIN, SHOPIFY_ADMIN_TOKEN, SHOPIFY_API_VERSION (e.g. 2024-04)
- SHOPIFY_STOREFRONT_TOKEN
- SHOPIFY_WEBHOOK_SECRET
- HUBSPOT_PRIVATE_APP_TOKEN (optional)
- ALLOWED_ORIGINS (comma-separated)
- PORT (default 8080)

## Endpoints
- GET /health
- GET /api/products
- GET /api/collections
- POST /api/create-checkout        { lines:[{variantId, quantity}], email? }
- POST /api/customer               { email, first_name?, last_name?, phone? }
- POST /api/draft-order            { email?, line_items:[{variant_id,quantity}], note? }
- GET /webhooks/health
- GET /hubspot/health
- POST /webhooks/orders/create     (Shopify → this server)

## Deploy
- **Render/Railway/Fly/VPS**: Build `npm install`, Start `npm start`
- **Docker**: `docker build -t bsl-api-bridge . && docker run -p 8080:8080 --env-file .env bsl-api-bridge`

## Front-end snippet
See `public/client-snippets.html` and set `API_BASE` to your deployed URL.

## Security
- Rotate tokens if they were ever shared.
- Keep `.env` out of git (already in `.gitignore`).
- Set strict `ALLOWED_ORIGINS` to your domain(s).

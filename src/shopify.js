import axios from 'axios';

const ADMIN = `https://${process.env.SHOPIFY_STORE_DOMAIN}/admin/api/${process.env.SHOPIFY_API_VERSION}`;
const SF = `https://${process.env.SHOPIFY_STORE_DOMAIN}/api/${process.env.SHOPIFY_API_VERSION}/graphql.json`;

export async function shopifyAdmin(method, path, body){
  const url = ADMIN + path;
  const resp = await axios({
    method, url, data: body,
    headers: { 'X-Shopify-Access-Token': process.env.SHOPIFY_ADMIN_TOKEN, 'Content-Type':'application/json' }
  });
  return resp.data;
}

export async function shopifyStorefront(query, variables={}){
  const resp = await axios({
    method:'POST', url: SF,
    data: { query, variables },
    headers: {
      'X-Shopify-Storefront-Access-Token': process.env.SHOPIFY_STOREFRONT_TOKEN,
      'Content-Type': 'application/json'
    }
  });
  if(resp.data.errors){ throw new Error(JSON.stringify(resp.data.errors)); }
  return resp.data?.data;
}

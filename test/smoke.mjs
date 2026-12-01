import { scrapeShopifyStore } from '../src/engine.mjs';

const res = await scrapeShopifyStore({
  storeUrl: 'https://allbirds.com',
  maxProductsPerStore: 50,
  includeStoreIntelligence: true,
});

console.log('Store Summary:', JSON.stringify(res.summary, null, 2));
console.log('Products extracted:', res.products.length);
if (!res.summary.isShopify) throw new Error('Expected Shopify store detection');
console.log('SMOKE TEST PASSED!');

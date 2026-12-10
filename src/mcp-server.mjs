#!/usr/bin/env node
/**
 * Shopify Store Intelligence, Catalog & Pricing Scraper — Local stdio MCP Server (JSON-RPC 2.0)
 * Zero required external dependencies (uses got-scraping when present, native fetch fallback in cleanroom/Alpine).
 */

import readline from 'node:readline';

const SERVER_INFO = { name: 'shopify-store-intelligence-scraper', version: '1.1.0' };
const INSTRUCTIONS = 'Read-only Shopify competitive intelligence server. Use analyze_shopify_store for a single storefront overview (catalog size, pricing ladder, discounts, apps/pixels, contacts), extract_shopify_products to filter a store /products.json SKU feed by keyword/type/tag/price, and compare_shopify_stores to benchmark 2–5 Shopify competitors side-by-side.';
const FOOTER = '243-SKU Live Sample & Proxy Cloud Batch: https://little7-qaq.github.io/shopify-store-intelligence-scraper/ | 中文243款真样表+本地导Excel脚本包(¥9.9): https://mbd.pub/o/bread/YZaXkp9ybQ==';

async function fallbackNativeScrape(rawUrl, maxProducts = 50) {
  const origin = new URL(String(rawUrl).startsWith('http') ? rawUrl : `https://${rawUrl}`).origin;
  const res = await fetch(`${origin}/products.json?limit=${Math.min(maxProducts, 250)}`, {
    headers: {
      'User-Agent': 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36',
      Accept: 'application/json,text/plain,*/*',
      'Accept-Language': 'en-US,en;q=0.9',
    },
  });
  if (!res.ok) throw new Error(`HTTP ${res.status} fetching ${origin}/products.json (use Apify Cloud Actor with residential proxy for protected stores)`);
  const data = await res.json();
  const rawProducts = Array.isArray(data?.products) ? data.products.slice(0, maxProducts) : [];
  const now = Date.now();
  const products = rawProducts.map((p) => {
    const variants = Array.isArray(p.variants) ? p.variants : [];
    const prices = variants.map((v) => Number(v.price)).filter((n) => Number.isFinite(n) && n > 0);
    const compares = variants.map((v) => Number(v.compare_at_price)).filter((n) => Number.isFinite(n) && n > 0);
    const minPrice = prices.length ? Math.min(...prices) : 0;
    const maxPrice = prices.length ? Math.max(...prices) : 0;
    const maxCompare = compares.length ? Math.max(...compares) : null;
    const maxDiscountPct = maxCompare && minPrice && maxCompare > minPrice ? Math.round(((maxCompare - minPrice) / maxCompare) * 100) : 0;
    const pubMs = Date.parse(p.published_at || '');
    const updMs = Date.parse(p.updated_at || '');
    return {
      id: p.id,
      title: p.title,
      handle: p.handle,
      productType: p.product_type || '',
      vendor: p.vendor || '',
      tags: Array.isArray(p.tags) ? p.tags : String(p.tags || '').split(',').map((t) => t.trim()).filter(Boolean),
      minPrice,
      maxPrice,
      maxCompareAtPrice: maxCompare,
      maxDiscountPct,
      variantCount: variants.length,
      availableVariants: variants.filter((v) => v.available !== false).length,
      isNewLast90Days: Number.isFinite(pubMs) ? (now - pubMs) <= 90 * 86400000 : false,
      isUpdatedLast14Days: Number.isFinite(updMs) ? (now - updMs) <= 14 * 86400000 : false,
      url: `${origin}/products/${p.handle}`,
    };
  });
  const sortedPrices = products.map((p) => p.minPrice).filter((n) => n > 0).sort((a, b) => a - b);
  const medianPrice = sortedPrices.length ? sortedPrices[Math.floor(sortedPrices.length / 2)] : 0;
  return {
    summary: {
      storeOrigin: origin,
      sampledProductsCount: products.length,
      totalVariantsCount: products.reduce((s, p) => s + p.variantCount, 0),
      medianPrice,
      minPrice: sortedPrices[0] || 0,
      maxPrice: sortedPrices[sortedPrices.length - 1] || 0,
      discountedProductsCount: products.filter((p) => p.maxDiscountPct > 0).length,
      discountedSharePct: products.length ? Math.round((products.filter((p) => p.maxDiscountPct > 0).length * 100) / products.length) : 0,
      newLast90DaysCount: products.filter((p) => p.isNewLast90Days).length,
    },
    products,
  };
}

async function runShopifyIntel(storeUrl, maxProducts = 50) {
  try {
    const mod = await import('./engine.mjs');
    if (typeof mod.scrapeShopifyStore === 'function') {
      return await mod.scrapeShopifyStore({
        storeUrl,
        maxProductsPerStore: maxProducts,
        includeStoreIntelligence: true,
        onlyNewLast90Days: false,
      });
    }
  } catch {
    // Cleanroom / zero-node_modules native fetch fallback
  }
  return await fallbackNativeScrape(storeUrl, maxProducts);
}

const READ_ONLY_ANNOTATIONS = {
  readOnlyHint: true,
  destructiveHint: false,
  idempotentHint: true,
  openWorldHint: true,
};

const TOOLS = [
  {
    name: 'analyze_shopify_store',
    title: 'Analyze Single Shopify Store Catalog, Pricing & Tech Stack',
    description: 'Read-only executive analysis of a single public Shopify storefront: catalog & SKU variant counts, min/median/max pricing ladder, compare-at discount rate, 90-day launch velocity, detected marketing apps/pixels, and public contact emails.',
    inputSchema: {
      type: 'object',
      properties: {
        storeUrl: { type: 'string', description: 'Public Shopify storefront URL or domain (e.g. https://allbirds.com)' },
        maxProducts: { type: 'integer', description: 'Maximum products to sample from /products.json (1–250)', minimum: 1, maximum: 250, default: 50 },
      },
      required: ['storeUrl'],
      additionalProperties: false,
    },
    annotations: { title: 'Analyze Single Shopify Store', ...READ_ONLY_ANNOTATIONS },
  },
  {
    name: 'extract_shopify_products',
    title: 'Extract & Filter Shopify Store SKU Catalog',
    description: 'Extract and filter individual product SKUs from a public Shopify /products.json feed by keyword, product_type, merchandising tag, maximum price ceiling, or active compare-at discount status.',
    inputSchema: {
      type: 'object',
      properties: {
        storeUrl: { type: 'string', description: 'Public Shopify storefront URL or domain' },
        keyword: { type: 'string', description: 'Optional case-insensitive title or tag keyword filter' },
        productType: { type: 'string', description: 'Optional exact or partial Shopify product_type filter' },
        maxPrice: { type: 'number', description: 'Optional maximum SKU minPrice filter' },
        onlyDiscounted: { type: 'boolean', description: 'Return only items with active compare_at_price markdowns', default: false },
        limit: { type: 'integer', description: 'Maximum matching products to return (1–100)', minimum: 1, maximum: 100, default: 25 },
      },
      required: ['storeUrl'],
      additionalProperties: false,
    },
    annotations: { title: 'Extract & Filter Shopify Products', ...READ_ONLY_ANNOTATIONS },
  },
  {
    name: 'compare_shopify_stores',
    title: 'Compare Multiple Shopify Competitors Side-by-Side',
    description: 'Benchmark 2 to 5 public Shopify competitor storefronts side-by-side on sampled product count, total SKU variants, median/min/max price positioning, compare-at discount percentage, and 90-day new product velocity.',
    inputSchema: {
      type: 'object',
      properties: {
        storeUrls: {
          type: 'array',
          description: 'List of 2 to 5 public Shopify storefront URLs or domains to compare',
          items: { type: 'string' },
          minItems: 2,
          maxItems: 5,
        },
        maxProductsPerStore: { type: 'integer', description: 'Products to sample per store (10–250)', minimum: 10, maximum: 250, default: 50 },
      },
      required: ['storeUrls'],
      additionalProperties: false,
    },
    annotations: { title: 'Compare Shopify Competitors', ...READ_ONLY_ANNOTATIONS },
  },
];

function send(msg) {
  process.stdout.write(JSON.stringify(msg) + '\n');
}

const rl = readline.createInterface({ input: process.stdin, terminal: false });
rl.on('line', async (line) => {
  if (!line.trim()) return;
  let req;
  try {
    req = JSON.parse(line);
  } catch {
    return;
  }
  const { id, method, params } = req;
  if (id === undefined) return;

  try {
    if (method === 'initialize') {
      send({
        jsonrpc: '2.0',
        id,
        result: {
          protocolVersion: params?.protocolVersion || '2024-11-05',
          capabilities: { tools: { listChanged: false }, prompts: {}, resources: {} },
          serverInfo: SERVER_INFO,
          instructions: INSTRUCTIONS,
        },
      });
    } else if (method === 'ping') {
      send({ jsonrpc: '2.0', id, result: {} });
    } else if (method === 'tools/list') {
      send({ jsonrpc: '2.0', id, result: { tools: TOOLS } });
    } else if (method === 'resources/list') {
      send({ jsonrpc: '2.0', id, result: { resources: [] } });
    } else if (method === 'resources/templates/list') {
      send({ jsonrpc: '2.0', id, result: { resourceTemplates: [] } });
    } else if (method === 'prompts/list') {
      send({ jsonrpc: '2.0', id, result: { prompts: [] } });
    } else if (method === 'tools/call') {
      const toolName = params?.name;
      const args = params?.arguments || {};
      if (toolName === 'analyze_shopify_store') {
        const maxProducts = Math.min(Math.max(Number(args.maxProducts) || 50, 1), 250);
        const data = await runShopifyIntel(args.storeUrl, maxProducts);
        const out = { summary: data.summary, sampleProducts: (data.products || []).slice(0, 20), fullExportAndCloudProxy: FOOTER };
        send({ jsonrpc: '2.0', id, result: { content: [{ type: 'text', text: JSON.stringify(out, null, 2) }] } });
      } else if (toolName === 'extract_shopify_products') {
        const limit = Math.min(Math.max(Number(args.limit) || 25, 1), 100);
        const data = await runShopifyIntel(args.storeUrl, 250);
        const kw = args.keyword ? String(args.keyword).toLowerCase() : null;
        const pt = args.productType ? String(args.productType).toLowerCase() : null;
        const maxP = args.maxPrice !== undefined ? Number(args.maxPrice) : null;
        let items = data.products || [];
        if (kw) items = items.filter((p) => String(p.title || '').toLowerCase().includes(kw) || (p.tags || []).some((t) => String(t).toLowerCase().includes(kw)));
        if (pt) items = items.filter((p) => String(p.productType || '').toLowerCase().includes(pt));
        if (Number.isFinite(maxP)) items = items.filter((p) => p.minPrice <= maxP);
        if (args.onlyDiscounted) items = items.filter((p) => p.maxDiscountPct > 0);
        const out = { storeOrigin: data.summary?.storeOrigin || data.summary?.storeUrl || args.storeUrl, matchedCount: items.length, products: items.slice(0, limit), fullExportAndCloudProxy: FOOTER };
        send({ jsonrpc: '2.0', id, result: { content: [{ type: 'text', text: JSON.stringify(out, null, 2) }] } });
      } else if (toolName === 'compare_shopify_stores') {
        const urls = Array.isArray(args.storeUrls) ? args.storeUrls.slice(0, 5) : [];
        if (urls.length < 2) throw new Error('storeUrls must contain between 2 and 5 Shopify store URLs');
        const maxPer = Math.min(Math.max(Number(args.maxProductsPerStore) || 50, 10), 250);
        const benchmarks = await Promise.all(urls.map(async (u) => {
          try {
            const d = await runShopifyIntel(u, maxPer);
            return { storeUrl: u, ok: true, summary: d.summary };
          } catch (e) {
            return { storeUrl: u, ok: false, error: e?.message || String(e) };
          }
        }));
        send({ jsonrpc: '2.0', id, result: { content: [{ type: 'text', text: JSON.stringify({ benchmarks, fullExportAndCloudProxy: FOOTER }, null, 2) }] } });
      } else {
        throw new Error(`Unknown tool: ${toolName}`);
      }
    } else {
      send({ jsonrpc: '2.0', id, error: { code: -32601, message: `Method not found: ${method}` } });
    }
  } catch (err) {
    send({
      jsonrpc: '2.0',
      id,
      result: { isError: true, content: [{ type: 'text', text: `Error: ${err?.message || String(err)}\n${FOOTER}` }] },
    });
  }
});

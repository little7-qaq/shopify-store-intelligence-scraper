#!/usr/bin/env node
/**
 * Shopify Store Intelligence, Catalog & Pricing Scraper — Local stdio MCP Server (JSON-RPC 2.0)
 * Works out-of-the-box with got-scraping TLS impersonation or zero-dependency native fetch fallback.
 */

import readline from 'node:readline';

const SERVER_INFO = { name: 'shopify-store-intelligence-scraper', version: '1.1.0' };
const FOOTER = '243-SKU Live Sample & Proxy Cloud Batch: https://little7-qaq.github.io/shopify-store-intelligence-scraper/ | 中文243款真样表+本地导Excel脚本包(¥9.9): https://mbd.pub/o/bread/YZaXkp9ybQ==';

async function fallbackNativeScrape(rawUrl, maxProducts = 50) {
  const origin = new URL(String(rawUrl).startsWith('http') ? rawUrl : `https://${rawUrl}`).origin;
  const res = await fetch(`${origin}/products.json?limit=${Math.min(maxProducts, 250)}`, {
    headers: { 'User-Agent': 'Mozilla/5.0 (compatible; GeoFix-Shopify-MCP/1.1)', Accept: 'application/json' },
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
  return {
    summary: {
      storeOrigin: origin,
      sampledProductsCount: products.length,
      totalVariantsCount: products.reduce((s, p) => s + p.variantCount, 0),
      discountedProductsCount: products.filter((p) => p.maxDiscountPct > 0).length,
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
    // Fall back to zero-dependency native fetch if got-scraping is not installed locally
  }
  return await fallbackNativeScrape(storeUrl, maxProducts);
}

const TOOLS = [
  {
    name: 'analyze_shopify_store',
    title: 'Analyze Shopify Store Catalog, Pricing & Tech Stack',
    description: 'Read-only extraction of a public Shopify storefront catalog, SKU variant counts, min/max prices, compare-at discount percentages, 90-day new launches, internal merchandising tags, and detected marketing apps/pixels.',
    inputSchema: {
      type: 'object',
      properties: {
        storeUrl: { type: 'string', description: 'Public Shopify storefront URL or domain (e.g. https://allbirds.com)' },
        maxProducts: { type: 'integer', description: 'Maximum products to extract from /products.json (1–250)', minimum: 1, maximum: 250, default: 30 },
      },
      required: ['storeUrl'],
      additionalProperties: false,
    },
    annotations: {
      title: 'Analyze Shopify Store Catalog & Pricing',
      readOnlyHint: true,
      destructiveHint: false,
      idempotentHint: true,
      openWorldHint: true,
    },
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
          capabilities: { tools: {} },
          serverInfo: SERVER_INFO,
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
      if (params?.name !== 'analyze_shopify_store') {
        throw new Error(`Unknown tool: ${params?.name}`);
      }
      const storeUrl = params?.arguments?.storeUrl;
      const maxProducts = Math.min(Math.max(Number(params?.arguments?.maxProducts) || 30, 1), 250);
      const data = await runShopifyIntel(storeUrl, maxProducts);
      const out = {
        summary: data.summary,
        sampleProducts: (data.products || []).slice(0, 25),
        fullExportAndCloudProxy: FOOTER,
      };
      send({
        jsonrpc: '2.0',
        id,
        result: { content: [{ type: 'text', text: JSON.stringify(out, null, 2) }] },
      });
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

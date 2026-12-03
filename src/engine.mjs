/**
 * Deterministic Shopify Store Intelligence, Catalog, Pricing & Contact Scraper Engine
 * Uses got-scraping (browser TLS impersonation) when installed, with graceful native fetch fallback.
 */

const UA = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36';

let gotScrapingFn = null;
try {
  const mod = await import('got-scraping');
  gotScrapingFn = mod.gotScraping;
} catch {
  gotScrapingFn = null;
}

const APP_SIGNATURES = [
  { name: 'Klaviyo', re: /klaviyo\.com|static\.klaviyo|a\.klaviyo/i },
  { name: 'Meta Pixel', re: /connect\.facebook\.net|fbq\s*\(/i },
  { name: 'TikTok Pixel', re: /analytics\.tiktok\.com|ttq\.load/i },
  { name: 'Google Tag / GA4', re: /googletagmanager\.com|gtag\s*\(/i },
  { name: 'Judge.me Reviews', re: /judge\.me|jdgm-/i },
  { name: 'Loox Reviews', re: /loox\.io/i },
  { name: 'Yotpo', re: /yotpo\.com|staticw2\.yotpo/i },
  { name: 'Okendo Reviews', re: /okendo\.io|oke-reviews/i },
  { name: 'Recharge Subscriptions', re: /rechargepayments\.com|rechargeapps\.com/i },
  { name: 'Gorgias Helpdesk', re: /gorgias\.chat|gorgias\.io/i },
  { name: 'Zendesk', re: /zdassets\.com|zendesk\.com/i },
  { name: 'Omnisend', re: /omnisend\.com|omnisnippet/i },
  { name: 'Privy', re: /widget\.privy\.com/i },
  { name: 'Attentive SMS', re: /attn\.tv|attentivemobile/i },
  { name: 'Postscript SMS', re: /postscript\.io/i },
  { name: 'Hotjar', re: /static\.hotjar\.com/i },
  { name: 'Microsoft Clarity', re: /clarity\.ms\/tag/i },
  { name: 'Shop Pay', re: /shop_pay|shopify-payment-button|shop\.app/i },
  { name: 'Klarna', re: /klarna\.com|klarnacdn/i },
  { name: 'Afterpay', re: /afterpay\.com|static\.afterpay/i },
];

async function httpGet(url, timeoutMs = 12000, proxyConfiguration = null, maxAttempts = 2) {
  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    let proxyUrl;
    if (proxyConfiguration) {
      try {
        proxyUrl = await proxyConfiguration.newUrl(`shopify_${Date.now()}_${attempt}_${Math.floor(Math.random() * 10000)}`);
      } catch {
        proxyUrl = undefined;
      }
    }

    if (gotScrapingFn) {
      try {
        const res = await gotScrapingFn({
          url,
          ...(proxyUrl ? { proxyUrl } : {}),
          timeout: { request: timeoutMs },
          throwHttpErrors: false,
          followRedirect: true,
          headerGeneratorOptions: {
            browsers: [{ name: 'chrome', minVersion: 120 }],
            operatingSystems: ['macos', 'windows'],
          },
        });
        const text = typeof res.body === 'string' ? res.body : String(res.body || '');
        const blocked = res.statusCode === 403 || res.statusCode === 429 || text.trim() === 'local_rate_limited';
        const ok = res.statusCode >= 200 && res.statusCode < 300 && !blocked;
        if (ok || (!blocked && res.statusCode < 500) || attempt === maxAttempts) {
          return { ok, status: res.statusCode, finalUrl: res.url || url, text, usedProxy: Boolean(proxyUrl) };
        }
        continue;
      } catch (err) {
        if (attempt === maxAttempts) {
          return { ok: false, status: 0, finalUrl: url, text: '', error: err?.message || String(err), usedProxy: Boolean(proxyUrl) };
        }
        continue;
      }
    }

    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), timeoutMs);
    try {
      const res = await fetch(url, {
        headers: { 'User-Agent': UA, Accept: 'application/json,text/html;q=0.9,*/*;q=0.8' },
        redirect: 'follow',
        signal: ctrl.signal,
      });
      const text = await res.text();
      const blocked = res.status === 403 || res.status === 429 || text.trim() === 'local_rate_limited';
      const ok = res.ok && !blocked;
      if (ok || (!blocked && res.status < 500) || attempt === maxAttempts) {
        return { ok, status: res.status, finalUrl: res.url || url, text, usedProxy: false };
      }
    } catch (err) {
      if (attempt === maxAttempts) {
        return { ok: false, status: 0, finalUrl: url, text: '', error: err?.message || String(err), usedProxy: false };
      }
    } finally {
      clearTimeout(timer);
    }
  }
  return { ok: false, status: 0, finalUrl: url, text: '' };
}

export function normalizeOrigin(rawUrl) {
  let s = String(rawUrl || '').trim();
  if (!/^https?:\/\//i.test(s)) s = `https://${s}`;
  const u = new URL(s);
  return { origin: u.origin, domain: u.hostname.replace(/^www\./i, '') };
}

function stripHtml(html = '') {
  return String(html)
    .replace(/<script[\s\S]*?<\/script>/gi, ' ')
    .replace(/<style[\s\S]*?<\/style>/gi, ' ')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/\s+/g, ' ')
    .trim();
}

export function extractStoreSignalsFromHtml(html = '') {
  const installedApps = [];
  for (const sig of APP_SIGNATURES) {
    if (sig.re.test(html)) installedApps.push(sig.name);
  }

  const themeMatch = html.match(/Shopify\.theme\s*=\s*\{[^}]*"name"\s*:\s*"([^"]+)"/i);
  const currencyMatch = html.match(/Shopify\.currency\s*=\s*\{[^}]*"active"\s*:\s*"([A-Z]{3})"/i);
  const countryMatch = html.match(/Shopify\.country\s*=\s*"([A-Z]{2})"/i);
  const isShopify = /cdn\.shopify\.com|Shopify\.shop|shopify-section/i.test(html);

  const rawEmails = html.match(/[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/g) || [];
  const emails = [...new Set(rawEmails.map((e) => e.toLowerCase()))]
    .filter((e) => !/\.(png|jpg|jpeg|webp|svg|gif|css|js)$/i.test(e))
    .filter((e) => !/(sentry|example\.com|wixpress|shopify\.com|klaviyo\.com|w3\.org)/i.test(e))
    .slice(0, 8);

  const socialPatterns = {
    instagram: /https?:\/\/(?:www\.)?instagram\.com\/[a-zA-Z0-9._-]+\/?/i,
    tiktok: /https?:\/\/(?:www\.)?tiktok\.com\/@[a-zA-Z0-9._-]+\/?/i,
    facebook: /https?:\/\/(?:www\.)?facebook\.com\/[a-zA-Z0-9._-]+\/?/i,
    youtube: /https?:\/\/(?:www\.)?youtube\.com\/(?:@|channel\/|c\/)[a-zA-Z0-9._-]+\/?/i,
    twitter: /https?:\/\/(?:www\.)?(?:twitter|x)\.com\/[a-zA-Z0-9._-]+\/?/i,
    pinterest: /https?:\/\/(?:www\.)?pinterest\.com\/[a-zA-Z0-9._-]+\/?/i,
  };
  const socialLinks = {};
  for (const [k, re] of Object.entries(socialPatterns)) {
    const m = html.match(re);
    if (m) socialLinks[k] = m[0];
  }

  return {
    isShopify,
    themeName: themeMatch ? themeMatch[1] : null,
    currency: currencyMatch ? currencyMatch[1] : 'USD',
    country: countryMatch ? countryMatch[1] : null,
    installedApps,
    publicEmails: emails,
    socialLinks,
  };
}

export async function scrapeShopifyStore({
  storeUrl,
  maxProductsPerStore = 250,
  includeStoreIntelligence = true,
  onlyNewLast90Days = false,
  proxyConfiguration = null,
}) {
  const { origin, domain } = normalizeOrigin(storeUrl);

  let storeSignals = {
    isShopify: false,
    themeName: null,
    currency: 'USD',
    country: null,
    installedApps: [],
    publicEmails: [],
    socialLinks: {},
  };

  if (includeStoreIntelligence) {
    const home = await httpGet(origin, 15000, proxyConfiguration);
    if (home.ok && home.text) {
      storeSignals = extractStoreSignalsFromHtml(home.text);
    }
  }

  const maxPages = Math.min(Math.ceil(maxProductsPerStore / 250), 10);
  const rawProducts = [];
  for (let page = 1; page <= maxPages; page++) {
    const res = await httpGet(`${origin}/products.json?limit=250&page=${page}`, 15000, proxyConfiguration);
    if (!res.ok) break;
    try {
      const json = JSON.parse(res.text);
      if (!Array.isArray(json.products) || json.products.length === 0) break;
      rawProducts.push(...json.products);
      storeSignals.isShopify = true;
      if (rawProducts.length >= maxProductsPerStore || json.products.length < 250) break;
    } catch {
      break;
    }
  }

  // Fallback: if /products.json was rate-limited, try /collections/all/products.json or /sitemap_products_1.xml -> /products/<handle>.js
  if (rawProducts.length === 0) {
    const colAll = await httpGet(`${origin}/collections/all/products.json?limit=250`, 15000, proxyConfiguration);
    if (colAll.ok) {
      try {
        const json = JSON.parse(colAll.text);
        if (Array.isArray(json.products) && json.products.length > 0) {
          rawProducts.push(...json.products);
          storeSignals.isShopify = true;
        }
      } catch {}
    }
  }

  if (rawProducts.length === 0) {
    const smRes = await httpGet(`${origin}/sitemap_products_1.xml?from=1&to=999999999999999`, 12000, proxyConfiguration, 2);
    const smText = smRes.ok ? smRes.text : (await httpGet(`${origin}/sitemap_products_1.xml`, 12000, proxyConfiguration, 2)).text;
    if (smText) {
      const handles = [...new Set([...smText.matchAll(/\/products\/([a-zA-Z0-9_-]+)</g)].map((m) => m[1]))].slice(0, Math.min(maxProductsPerStore, 20));
      const chunkSize = 5;
      for (let i = 0; i < handles.length; i += chunkSize) {
        const chunk = handles.slice(i, i + chunkSize);
        const results = await Promise.all(
          chunk.map((handle) => httpGet(`${origin}/products/${handle}.json`, 10000, proxyConfiguration, 1))
        );
        for (const pRes of results) {
          if (pRes.ok) {
            try {
              const pj = JSON.parse(pRes.text);
              if (pj?.product) {
                rawProducts.push(pj.product);
                storeSignals.isShopify = true;
              }
            } catch {}
          }
        }
      }
    }
  }

  const limitedProducts = rawProducts.slice(0, maxProductsPerStore);
  let collectionsCount = 0;
  if (includeStoreIntelligence) {
    const colRes = await httpGet(`${origin}/collections.json?limit=250`, 10000, proxyConfiguration);
    if (colRes.ok) {
      try {
        const cj = JSON.parse(colRes.text);
        if (Array.isArray(cj.collections)) collectionsCount = cj.collections.length;
      } catch {}
    }
  }

  const now = Date.now();
  const dayMs = 86400 * 1000;

  const products = limitedProducts.map((p) => {
    const variants = Array.isArray(p.variants) ? p.variants : [];
    const prices = variants.map((v) => Number(v.price)).filter((n) => Number.isFinite(n) && n > 0);
    const compares = variants.map((v) => Number(v.compare_at_price)).filter((n) => Number.isFinite(n) && n > 0);
    const minPrice = prices.length ? Math.min(...prices) : 0;
    const maxPrice = prices.length ? Math.max(...prices) : 0;
    const maxCompareAtPrice = compares.length ? Math.max(...compares) : 0;

    let maxDiscountPct = 0;
    for (const v of variants) {
      const pr = Number(v.price);
      const cp = Number(v.compare_at_price);
      if (cp > pr && pr > 0) {
        const d = Math.round(((cp - pr) / cp) * 100);
        if (d > maxDiscountPct) maxDiscountPct = d;
      }
    }

    const pubDate = p.published_at ? new Date(p.published_at) : (p.created_at ? new Date(p.created_at) : null);
    const updDate = p.updated_at ? new Date(p.updated_at) : null;
    const isNewLast90Days = Boolean(pubDate && now - pubDate.getTime() <= 90 * dayMs);
    const isUpdatedLast14Days = Boolean(updDate && now - updDate.getTime() <= 14 * dayMs);

    return {
      storeDomain: domain,
      productId: String(p.id),
      title: p.title || '',
      handle: p.handle || '',
      productType: p.product_type || '',
      vendor: p.vendor || '',
      tags: Array.isArray(p.tags) ? p.tags : String(p.tags || '').split(',').map((t) => t.trim()).filter(Boolean),
      currency: storeSignals.currency || 'USD',
      minPrice: Number(minPrice.toFixed(2)),
      maxPrice: Number(maxPrice.toFixed(2)),
      maxCompareAtPrice: maxCompareAtPrice ? Number(maxCompareAtPrice.toFixed(2)) : Number(maxPrice.toFixed(2)),
      maxDiscountPct,
      variantCount: variants.length,
      availableVariants: variants.filter((v) => v.available !== false).length,
      isNewLast90Days,
      isUpdatedLast14Days,
      publishedAt: p.published_at || p.created_at || '',
      updatedAt: p.updated_at || '',
      descriptionExcerpt: stripHtml(p.body_html || '').slice(0, 260),
      productUrl: `${origin}/products/${p.handle}`,
      imageUrl: p.images?.[0]?.src || '',
      variants: variants.slice(0, 25).map((v) => ({
        id: String(v.id),
        title: v.title,
        sku: v.sku || '',
        price: Number(v.price || 0),
        compareAtPrice: v.compare_at_price ? Number(v.compare_at_price) : null,
        available: v.available !== false,
      })),
    };
  });

  // Compute pricing & catalog intelligence across full extracted catalog
  const validPrices = products.map((p) => p.minPrice).filter((n) => n > 0).sort((a, b) => a - b);
  const medianPrice = validPrices.length ? validPrices[Math.floor(validPrices.length / 2)] : 0;
  const avgPrice = validPrices.length ? validPrices.reduce((a, b) => a + b, 0) / validPrices.length : 0;
  const discounted = products.filter((p) => p.maxDiscountPct > 0);
  const new90d = products.filter((p) => p.isNewLast90Days);
  const updated14d = products.filter((p) => p.isUpdatedLast14Days);

  const summary = {
    storeDomain: domain,
    storeUrl: origin,
    ...storeSignals,
    collectionsCount,
    extractedProductsCount: products.length,
    totalSkuVariants: products.reduce((s, p) => s + p.variantCount, 0),
    pricingAnalytics: {
      minPrice: validPrices[0] || 0,
      medianPrice: Number(medianPrice.toFixed(2)),
      averagePrice: Number(avgPrice.toFixed(2)),
      maxPrice: validPrices[validPrices.length - 1] || 0,
      discountedProductsCount: discounted.length,
      discountedSharePct: products.length ? Math.round((discounted.length / products.length) * 100) : 0,
      averageDiscountPct: discounted.length
        ? Math.round(discounted.reduce((s, p) => s + p.maxDiscountPct, 0) / discounted.length)
        : 0,
      priceBands: {
        under30: validPrices.filter((p) => p < 30).length,
        between30And80: validPrices.filter((p) => p >= 30 && p < 80).length,
        between80And200: validPrices.filter((p) => p >= 80 && p < 200).length,
        over200: validPrices.filter((p) => p >= 200).length,
      },
    },
    velocitySignals: {
      newLaunchesLast90Days: new90d.length,
      updatedLast14Days: updated14d.length,
    },
    generatedAt: new Date().toISOString(),
  };

  const outputProducts = onlyNewLast90Days ? new90d : products;
  return { summary, products: outputProducts };
}

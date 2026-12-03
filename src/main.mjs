import { Actor, log } from 'apify';
import { scrapeShopifyStore } from './engine.mjs';

await Actor.init();

try {
  const input = (await Actor.getInput()) || {};
  const storeUrls =
    Array.isArray(input.storeUrls) && input.storeUrls.length > 0
      ? input.storeUrls
      : ['https://allbirds.com'];
  const maxProductsPerStore = Math.min(Math.max(Number(input.maxProductsPerStore) || 250, 1), 2500);
  const includeStoreIntelligence = input.includeStoreIntelligence !== false;
  const onlyNewLast90Days = Boolean(input.onlyNewLast90Days);

  let proxyConfiguration = null;
  try {
    const proxyInput = input.proxyConfiguration ?? { useApifyProxy: true };
    if (proxyInput && (proxyInput.useApifyProxy || (Array.isArray(proxyInput.proxyUrls) && proxyInput.proxyUrls.length > 0))) {
      proxyConfiguration = await Actor.createProxyConfiguration(proxyInput);
      log.info('Apify Proxy configuration initialized for Shopify requests.');
    }
  } catch (err) {
    log.warning(`Proxy initialization skipped (${err?.message || err}); falling back to direct requests.`);
  }

  const intelligenceList = [];
  let totalProducts = 0;

  for (const storeUrl of storeUrls) {
    log.info(`Analyzing Shopify store: ${storeUrl} (maxProducts=${maxProductsPerStore})...`);
    try {
      const { summary, products } = await scrapeShopifyStore({
        storeUrl,
        maxProductsPerStore,
        includeStoreIntelligence,
        onlyNewLast90Days,
        proxyConfiguration,
      });

      if (products.length > 0) {
        try {
          await Actor.pushData(products, 'product-extracted');
        } catch {
          await Actor.pushData(products);
        }
        totalProducts += products.length;
      }

      if (includeStoreIntelligence) {
        intelligenceList.push(summary);
      }

      log.info(
        `Finished ${summary.storeDomain}: ${products.length} products, ${summary.totalSkuVariants} SKUs, ${summary.installedApps.length} detected apps, ${summary.publicEmails.length} public emails.`
      );
    } catch (err) {
      log.warning(`Failed store ${storeUrl}: ${err?.message || err}`);
    }
  }

  if (includeStoreIntelligence) {
    await Actor.setValue('STORE_INTELLIGENCE', {
      totalStoresAnalyzed: intelligenceList.length,
      totalProductsExtracted: totalProducts,
      stores: intelligenceList,
    });
  }

  log.info(`Run complete! Total stores: ${intelligenceList.length}, Total products pushed: ${totalProducts}.`);
} catch (err) {
  log.error(`Actor failed: ${err?.message || err}`);
  throw err;
} finally {
  await Actor.exit();
}

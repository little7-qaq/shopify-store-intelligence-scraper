# Shopify Store Intelligence, Catalog, Pricing & Contact Scraper (MCP)

[![Glama MCP](https://glama.ai/mcp/servers/little7-qaq/shopify-store-intelligence-scraper/badges/score.svg)](https://glama.ai/mcp/servers/little7-qaq/shopify-store-intelligence-scraper)
[![Live Showcase](https://img.shields.io/badge/Live_Samples-GitHub_Pages-10b981)](https://little7-qaq.github.io/shopify-store-intelligence-scraper/)

> **Live Sample Tables & Showcase**: [243-SKU North America DTC Sample](https://little7-qaq.github.io/shopify-store-intelligence-scraper/samples/dtc-243-sku-preview.html) · [UK Pet DTC 239-Product / 1,118-SKU Benchmark](https://little7-qaq.github.io/shopify-store-intelligence-scraper/samples/uk-pet-dtc-cocopup-239-sku-teardown.html) · **Glama MCP Listing**: https://glama.ai/mcp/servers/little7-qaq/shopify-store-intelligence-scraper · **中文 243款样表+导出脚本包 (¥9.9)**: https://mbd.pub/o/bread/YZaXkp9ybQ==

Extract **complete Shopify product catalogs, SKU variants, compare-at discount percentages, 90-day new launches, installed marketing apps/pixels, Shopify theme metadata, and public contact emails & social profiles** in one ultra-fast run.

Built with **browser TLS impersonation (`got-scraping`)** to bypass standard HTTP `local_rate_limited` errors—ideal for **E-Commerce Competitive Intelligence, Product Research, B2B Lead Enrichment, n8n/Make Workflows, and AI Agents via Apify MCP**.

---

## What You Get Per Store

1. **Full Product & SKU Dataset (`productsDataset`)**:
   - Product ID, Title, Handle, Product Type, Vendor, Tags, Currency
   - `minPrice`, `maxPrice`, `maxCompareAtPrice`, computed `maxDiscountPct`
   - `variantCount`, `availableVariants`, plus detailed `variants[]` array (SKU, option title, price, stock)
   - **Velocity Signals**: `publishedAt`, `updatedAt`, `isNewLast90Days`, `isUpdatedLast14Days`
2. **Executive Store Intelligence (`STORE_INTELLIGENCE` in Key-Value Store)**:
   - Detected Shopify theme name, active currency, country hint, collections count
   - **Pricing Strategy Breakdown**: Min / Median / Average / Max price, % of catalog discounted, average discount %, and 4 price-band buckets (`<$30`, `$30–$80`, `$80–$200`, `$200+`)
   - **Installed Marketing & Tech Stack** (20+ signatures: Klaviyo, Meta Pixel, TikTok Pixel, GA4, Judge.me, Loox, Yotpo, Okendo, Recharge, Gorgias, Omnisend, Shop Pay, Klarna, Afterpay, etc.)
   - **Public Contacts & Social Profiles**: Public store emails (`support@`, `info@`, `hello@`) and official Instagram, TikTok, Facebook, YouTube, X, Pinterest URLs

---

## Example Input

```json
{
  "storeUrls": [
    "https://allbirds.com",
    "https://gymshark.com"
  ],
  "maxProductsPerStore": 250,
  "includeStoreIntelligence": true,
  "onlyNewLast90Days": false
}
```


## Local `stdio` MCP Server (Claude Desktop / Cursor / Smithery / Glama)

```json
{
  "mcpServers": {
    "shopify-store-intelligence": {
      "command": "node",
      "args": ["/path/to/shopify-store-intelligence-scraper/src/mcp-server.mjs"]
    }
  }
}
```

### Inspect on Glama

Explore our server listing on **[Glama (`glama.ai/mcp/servers/little7-qaq/shopify-store-intelligence-scraper`)](https://glama.ai/mcp/servers/little7-qaq/shopify-store-intelligence-scraper)** before installing to:
- Browse the server's exposed MCP tools (`inspect_shopify_store`) and check its quality & security score.
- Test the server online in your browser using **[MCP Inspector](https://glama.ai/mcp/inspector)**.

---

## More Tools by GeoFix Labs (Apify Store & MCP)

- **Apple App Store Reviews & Pain-Point Analyzer (MCP)**: https://apify.com/geofix-labs/app-store-reviews-pain-analyzer
- **Shopify Store Intelligence, Catalog & Pricing Scraper (MCP)**: https://apify.com/geofix-labs/shopify-store-intelligence-scraper
- **E-Commerce GEO (/llms.txt, Schema) & EU EAA Auto-Fix (MCP)**: https://apify.com/geofix-labs/ecommerce-geo-eaa-autofix-mcp
- **Claude Code & WorkBuddy 2026 中文实战避坑指南 (CLAUDE.md / MCP / Skill 开源模板)**: https://little7-qaq.github.io/claude-code-workbuddy-2026-guide/ ([GitHub](https://github.com/little7-qaq/claude-code-workbuddy-2026-guide))

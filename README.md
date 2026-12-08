# Shopify Store Intelligence, Catalog, Pricing & Contact Scraper (MCP)

> **Live 243-SKU Sample Table & Showcase**: https://little7-qaq.github.io/shopify-store-intelligence-scraper/ · **Run Free on Apify Store / MCP**: https://apify.com/geofix-labs/shopify-store-intelligence-scraper · **中文 243款样表+导出脚本包 (¥9.9)**: https://mbd.pub/o/bread/YZaXkp9ybQ==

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

---

## More Tools by GeoFix Labs (Apify Store & MCP)

- **Apple App Store Reviews & Pain-Point Analyzer (MCP)**: https://apify.com/geofix-labs/app-store-reviews-pain-analyzer
- **Shopify Store Intelligence, Catalog & Pricing Scraper (MCP)**: https://apify.com/geofix-labs/shopify-store-intelligence-scraper
- **E-Commerce GEO (/llms.txt, Schema) & EU EAA Auto-Fix (MCP)**: https://apify.com/geofix-labs/ecommerce-geo-eaa-autofix-mcp
- **Claude Code & WorkBuddy 2026 中文实战避坑指南 (CLAUDE.md / MCP / Skill 开源模板)**: https://little7-qaq.github.io/claude-code-workbuddy-2026-guide/ ([GitHub](https://github.com/little7-qaq/claude-code-workbuddy-2026-guide))

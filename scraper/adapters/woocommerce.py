import html
from typing import Optional
from urllib.parse import urlencode
import httpx
from .base import ScrapedProduct, SupermarketAdapter


class WooCommerceStoreAdapter(SupermarketAdapter):
    """Adaptador para tiendas con WooCommerce Store API pública (ej. Quesur)."""

    def __init__(self, slug: str, name: str, base_url: str):
        self.slug = slug
        self.name = name
        self.base_url = base_url.rstrip("/")

    def build_search_url(self, query: str, limit: int = 20) -> str:
        endpoint = f"{self.base_url}/wp-json/wc/store/v1/products"
        params = {
            "search": query.strip(),
            "per_page": min(max(1, limit), 100),
        }
        return f"{endpoint}?{urlencode(params)}"

    async def search(self, query: str, limit: int = 20) -> list[ScrapedProduct]:
        headers = {
            "User-Agent": (
                "Mozilla/5.0 (Windows NT 10.0; Win64; x64) "
                "AppleWebKit/537.36 (KHTML, like Gecko) Chrome/128.0.0.0 Safari/537.36"
            ),
            "Accept": "application/json",
        }

        async with httpx.AsyncClient(timeout=20.0, follow_redirects=True) as client:
            resp = await client.get(self.build_search_url(query, limit), headers=headers)
            resp.raise_for_status()
            data = resp.json()

        if not isinstance(data, list):
            return []

        results: list[ScrapedProduct] = []
        for item in data:
            parsed = self._parse_item(item)
            if parsed:
                results.append(parsed)
                if len(results) >= limit:
                    break
        return results

    def _parse_item(self, item: dict) -> Optional[ScrapedProduct]:
        title = html.unescape(item.get("name") or "").strip()
        if not title:
            return None

        prices = item.get("prices") or {}
        minor = int(prices.get("currency_minor_unit") or 0)
        price = self._parse_amount(prices.get("price"), minor)
        if not price or price <= 0:
            return None

        regular_price = self._parse_amount(prices.get("regular_price"), minor)
        list_price = regular_price if regular_price and regular_price > price else None

        categories = item.get("categories") or []
        category = html.unescape(categories[0].get("name") or "").strip() if categories else "General"
        images = item.get("images") or []
        image_url = images[0].get("src", "") if images else ""
        sku = str(item.get("sku") or "").strip()
        ean = sku if sku.isdigit() and len(sku) >= 8 else None

        return ScrapedProduct(
            external_id=str(item.get("id") or title),
            title=title,
            price=price,
            list_price=list_price,
            url=item.get("permalink") or self.base_url,
            ean=ean,
            category=category or "General",
            in_stock=bool(item.get("is_in_stock", True)),
            image_url=image_url,
        )

    @staticmethod
    def _parse_amount(raw: object, minor_unit: int) -> Optional[float]:
        if raw is None or raw == "":
            return None
        try:
            value = int(raw)
        except (TypeError, ValueError):
            return None
        return value / (10 ** minor_unit) if minor_unit > 0 else float(value)

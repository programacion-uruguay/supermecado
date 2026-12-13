import asyncio
import sqlite3
import tempfile
import unittest
from pathlib import Path
from unittest.mock import patch
from urllib.parse import parse_qs, urlsplit

from scraper.adapters.base import ScrapedProduct, SupermarketAdapter
from scraper.db import get_connection, init_db, list_scrape_issues
from scraper.registry import get_adapters
import scraper.run as scraper_run


class EmptyAdapter(SupermarketAdapter):
    slug = "empty_store"
    name = "Empty Store"
    base_url = "https://example.com"

    def __init__(self, fails: bool = False):
        self.fails = fails

    def build_search_url(self, query: str, limit: int = 20) -> str:
        return f"{self.base_url}/search?q={query.replace(' ', '+')}"

    async def search(self, query: str, limit: int = 20) -> list[ScrapedProduct]:
        if self.fails:
            raise RuntimeError("sitio no disponible")
        return []


class ScrapeDiagnosticsTests(unittest.TestCase):
    def test_adapter_search_urls_include_encoded_query_and_limit(self):
        adapters = get_adapters()

        playwright_url = adapters["tata"].build_search_url("yerba canarias", limit=3)
        self.assertIn("yerba%20canarias", playwright_url)

        vtex_url = adapters["el_dorado"].build_search_url("yerba canarias", limit=3)
        self.assertIn("/search/yerba%20canarias?_from=0&_to=2", vtex_url)

        woocommerce_url = adapters["quesur"].build_search_url("queso colonia", limit=3)
        self.assertEqual(
            parse_qs(urlsplit(woocommerce_url).query),
            {"search": ["queso colonia"], "per_page": ["3"]},
        )

    def test_failed_and_empty_searches_keep_urls_for_correction(self):
        with tempfile.TemporaryDirectory() as temp_dir:
            db_path = Path(temp_dir) / "scraper.db"
            init_db(db_path)

            def use_test_db():
                return get_connection(db_path)

            empty_adapter = EmptyAdapter()
            failed_adapter = EmptyAdapter(fails=True)
            failed_adapter.slug = "failed_store"
            failed_adapter.name = "Failed Store"

            with (
                patch.object(scraper_run, "init_db", side_effect=lambda: init_db(db_path)),
                patch.object(scraper_run, "get_connection", side_effect=use_test_db),
                patch.object(scraper_run, "get_adapters", return_value={empty_adapter.slug: empty_adapter}),
                patch("scraper.export_static.export_catalog", return_value=0),
            ):
                empty_result = asyncio.run(
                    scraper_run.scrape_once(["sin coincidencias"], supermarkets=[empty_adapter.slug])
                )

            with (
                patch.object(scraper_run, "init_db", side_effect=lambda: init_db(db_path)),
                patch.object(scraper_run, "get_connection", side_effect=use_test_db),
                patch.object(scraper_run, "get_adapters", return_value={failed_adapter.slug: failed_adapter}),
                patch("scraper.export_static.export_catalog", return_value=0),
            ):
                failed_result = asyncio.run(
                    scraper_run.scrape_once(["yerba"], supermarkets=[failed_adapter.slug])
                )

            conn = get_connection(db_path)
            try:
                issues = list_scrape_issues(conn)
                by_status = {issue["status"]: issue for issue in issues}
                self.assertEqual(empty_result["items_downloaded"], 0)
                self.assertEqual(failed_result["items_downloaded"], 0)
                self.assertEqual(
                    by_status["no_results"]["search_url"],
                    "https://example.com/search?q=sin+coincidencias",
                )
                self.assertEqual(
                    by_status["error"]["search_url"],
                    "https://example.com/search?q=yerba",
                )
                self.assertEqual(by_status["error"]["error_message"], "sitio no disponible")
            finally:
                conn.close()

    def test_init_db_migrates_existing_checkpoints_with_search_url(self):
        with tempfile.TemporaryDirectory() as temp_dir:
            db_path = Path(temp_dir) / "legacy.db"
            conn = sqlite3.connect(db_path)
            try:
                conn.execute(
                    """
                    CREATE TABLE scrape_checkpoints (
                        session_id INTEGER NOT NULL,
                        supermarket_slug TEXT NOT NULL,
                        query TEXT NOT NULL,
                        status TEXT NOT NULL,
                        items_found INTEGER NOT NULL DEFAULT 0,
                        error_message TEXT DEFAULT '',
                        completed_at TEXT NOT NULL,
                        PRIMARY KEY (session_id, supermarket_slug, query)
                    )
                    """
                )
                conn.commit()
            finally:
                conn.close()

            init_db(db_path)
            conn = get_connection(db_path)
            try:
                columns = {
                    row["name"]
                    for row in conn.execute("PRAGMA table_info(scrape_checkpoints)")
                }
                self.assertIn("search_url", columns)
            finally:
                conn.close()


if __name__ == "__main__":
    unittest.main()

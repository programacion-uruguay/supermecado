import asyncio
import json
import tempfile
import unittest
from pathlib import Path

from scraper.adapters.base import ScrapedProduct
from scraper.run_catalog_test import (
    collect_test_catalog,
    collect_test_catalog_by_supermarket,
)


class FakeAdapter:
    name = "Disco"
    base_url = "https://example.com"

    def __init__(self):
        self.limits = []
        self.queries = []

    def build_search_url(self, query, limit):
        return f"https://example.com/search?q={query}&limit={limit}"

    async def search(self, query, limit):
        self.limits.append(limit)
        self.queries.append(query)
        if query == "error":
            raise RuntimeError("sitio no disponible")
        return [
            ScrapedProduct(
                external_id=str(index),
                title=f"Pistacho {index}",
                price=100 + index,
                url=f"https://example.com/product/{index}",
            )
            for index in range(4)
        ]


class CatalogTestRunnerTests(unittest.TestCase):
    def test_collects_up_to_the_cap_and_records_failures_without_production_db(self):
        with tempfile.TemporaryDirectory() as temp_dir:
            output_path = Path(temp_dir) / "test-results.json"
            adapter = FakeAdapter()
            delays = []

            async def fake_sleep(seconds):
                delays.append(seconds)

            payload = asyncio.run(
                collect_test_catalog(
                    ["pistachos", "error", "pistachos"],
                    max_per_search=2,
                    delay_seconds=1.5,
                    output_path=output_path,
                    adapters={"disco": adapter},
                    sleep=fake_sleep,
                )
            )

            saved = json.loads(output_path.read_text(encoding="utf-8"))
            self.assertEqual(adapter.limits, [2, 2])
            self.assertEqual([result["query"] for result in payload["results"]], ["pistachos", "error"])
            self.assertEqual(payload["results"][0]["items_found"], 2)
            self.assertEqual(payload["results"][1]["status"], "error")
            self.assertEqual(payload["results"][1]["error"], "sitio no disponible")
            self.assertEqual(len(delays), 1)
            self.assertEqual(delays[0], 1.5)
            self.assertEqual(saved["max_per_search"], 2)

    def test_rejects_unbounded_or_excessive_runs(self):
        with self.assertRaises(ValueError):
            asyncio.run(
                collect_test_catalog(["pistachos"], max_per_search=51, adapters={})
            )
        with self.assertRaises(ValueError):
            asyncio.run(
                collect_test_catalog(
                    ["pistachos", "yerba", "leche", "arroz", "aceite", "fideos"],
                    adapters={},
                )
            )
        with self.assertRaises(ValueError):
            asyncio.run(
                collect_test_catalog(["pistachos"], delay_seconds=0, adapters={})
            )
        with self.assertRaises(ValueError):
            asyncio.run(
                collect_test_catalog(
                    ["pistachos"], delay_seconds=float("nan"), adapters={}
                )
            )

    def test_runs_only_terms_assigned_to_each_store_and_reports_progress(self):
        with tempfile.TemporaryDirectory() as temp_dir:
            disco = FakeAdapter()
            devoto = FakeAdapter()
            devoto.name = "Devoto"
            progress = []

            payload = asyncio.run(
                collect_test_catalog_by_supermarket(
                    {"disco": ["pistachos", "mayonesa"], "devoto": []},
                    output_path=Path(temp_dir) / "per-store.json",
                    adapters={"disco": disco, "devoto": devoto},
                    sleep=lambda _seconds: asyncio.sleep(0),
                    on_progress=lambda completed, total, result: progress.append(
                        (completed, total, result["query"])
                    ),
                )
            )

        self.assertEqual(disco.queries, ["pistachos", "mayonesa"])
        self.assertEqual(devoto.queries, [])
        self.assertEqual(
            payload["queries_by_supermarket"],
            {"disco": ["pistachos", "mayonesa"]},
        )
        self.assertEqual(progress, [(1, 2, "pistachos"), (2, 2, "mayonesa")])

    def test_rejects_excessive_per_store_and_total_searches(self):
        adapter = FakeAdapter()
        with self.assertRaises(ValueError):
            asyncio.run(
                collect_test_catalog_by_supermarket(
                    {"disco": [f"term-{index}" for index in range(21)]},
                    adapters={"disco": adapter},
                )
            )

        adapters = {f"store-{index}": FakeAdapter() for index in range(5)}
        with self.assertRaises(ValueError):
            asyncio.run(
                collect_test_catalog_by_supermarket(
                    {slug: [f"term-{index}" for index in range(17)] for slug in adapters},
                    adapters=adapters,
                )
            )

    def test_rejects_unknown_stores_in_search_plan(self):
        with self.assertRaises(ValueError):
            asyncio.run(
                collect_test_catalog_by_supermarket(
                    {"missing": ["pistachos"]},
                    adapters={"disco": FakeAdapter()},
                )
            )


if __name__ == "__main__":
    unittest.main()

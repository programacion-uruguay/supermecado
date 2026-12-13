import tempfile
import unittest
from pathlib import Path

from scraper.test_query_config import (
    MAX_QUERIES_PER_STORE,
    load_query_config,
    normalize_query_config,
    save_query_config,
)


class TestQueryConfigTests(unittest.TestCase):
    def test_saves_and_loads_terms_per_store_without_losing_store_order(self):
        with tempfile.TemporaryDirectory() as temp_dir:
            path = Path(temp_dir) / "queries.json"
            save_query_config(
                {"disco": ["pistachos", "mayonesa"], "tata": ["arroz"]},
                path,
                ["disco", "tata", "devoto"],
            )

            loaded = load_query_config(path, ["disco", "tata", "devoto"])

        self.assertEqual(list(loaded), ["disco", "tata", "devoto"])
        self.assertEqual(loaded["disco"], ["pistachos", "mayonesa"])
        self.assertEqual(loaded["tata"], ["arroz"])
        self.assertEqual(loaded["devoto"], [])

    def test_deduplicates_trimmed_terms_and_rejects_unknown_stores(self):
        normalized = normalize_query_config(
            {"disco": [" pistachos ", "pistachos"]},
            ["disco", "tata"],
        )
        self.assertEqual(normalized["disco"], ["pistachos"])

        with self.assertRaises(ValueError):
            normalize_query_config({"not-a-store": ["pistachos"]}, ["disco"])

    def test_rejects_invalid_json_shape_and_too_many_terms(self):
        with self.assertRaises(ValueError):
            normalize_query_config({"disco": "pistachos"}, ["disco"])
        with self.assertRaises(ValueError):
            normalize_query_config(
                {"disco": [f"term-{index}" for index in range(MAX_QUERIES_PER_STORE + 1)]},
                ["disco"],
            )

    def test_reports_malformed_configuration_file(self):
        with tempfile.TemporaryDirectory() as temp_dir:
            path = Path(temp_dir) / "queries.json"
            path.write_text("{", encoding="utf-8")
            with self.assertRaises(ValueError):
                load_query_config(path, ["disco"])


if __name__ == "__main__":
    unittest.main()

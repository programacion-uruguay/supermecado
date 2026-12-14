import json
import tempfile
import unittest
from pathlib import Path
from unittest.mock import patch

import scraper.export_static as export_static
from scraper.db import (
    expand_category_aliases,
    get_connection,
    init_db,
    normalize_category,
    upsert_offer,
)


class CategoryNormalizationTests(unittest.TestCase):
    def test_normalize_category_merges_cafe_and_te(self):
        for raw in ("Café", "Cafe", "Té", "Te", "Café y Té"):
            self.assertEqual(normalize_category(raw), "Café y Té")
        self.assertEqual(normalize_category("Aceites"), "Aceites")

    def test_expand_category_aliases_returns_all_variants(self):
        self.assertEqual(
            expand_category_aliases("Café y Té"),
            ["Cafe", "Café", "Café y Té", "Te", "Té"],
        )

    def test_upsert_and_export_unifies_cafe_and_te(self):
        with tempfile.TemporaryDirectory() as temp_dir:
            root = Path(temp_dir)
            db_path = root / "prices.db"
            output_path = root / "catalog.json"
            init_db(db_path)

            conn = get_connection(db_path)
            try:
                upsert_offer(
                    conn,
                    "tata",
                    "cafe-1",
                    "Cafe Aguila 250Gr",
                    210.0,
                    "https://tata.example/cafe",
                    brand="Aguila",
                    category="Café",
                )
                upsert_offer(
                    conn,
                    "disco",
                    "te-1",
                    "Te Hornimans 25 Sobres",
                    135.0,
                    "https://disco.example/te",
                    brand="Hornimans",
                    category="Té",
                )
                conn.commit()
            finally:
                conn.close()

            with (
                patch.object(export_static, "init_db", side_effect=lambda: init_db(db_path)),
                patch.object(
                    export_static,
                    "get_connection",
                    side_effect=lambda: get_connection(db_path),
                ),
            ):
                exported = export_static.export_catalog(output_path)

            payload = json.loads(output_path.read_text(encoding="utf-8"))
            self.assertEqual(exported, 2)
            self.assertEqual(payload["categories"], ["Café y Té"])
            self.assertEqual(
                [p["category"] for p in payload["products"]],
                ["Café y Té", "Café y Té"],
            )


if __name__ == "__main__":
    unittest.main()

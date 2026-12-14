import json
import tempfile
import unittest
from pathlib import Path
from unittest.mock import patch

import scraper.export_static as export_static
from scraper.db import (
    expand_category_aliases,
    get_connection,
    infer_sub_category,
    init_db,
    normalize_category,
    upsert_offer,
)


CATALOG_PATH = Path(__file__).resolve().parent.parent / "web" / "public" / "data" / "catalog.json"


class CategoryNormalizationTests(unittest.TestCase):
    def test_infer_sub_category_reclassifies_generic_infusions(self):
        self.assertEqual(infer_sub_category("Yerba BALDO 1 kg", "Almacén"), "Yerba")
        self.assertEqual(infer_sub_category("Café BRACAFÉ 170 g", "Desayuno y Dulces"), "Café")
        self.assertEqual(infer_sub_category("Te LIPTON Yellow Label 20 sobres", "Desayuno y Dulces"), "Té")
        self.assertEqual(
            infer_sub_category("Detergente cristalino NEVEX té verde y pera 750 ml", "Almacén"),
            "Almacén",
        )
        self.assertEqual(normalize_category("Almacén", "Yerba BALDO 1 kg"), "Café, Té y Yerba")

    def test_normalize_category_merges_cafe_te_y_yerba(self):
        for raw in ("Café", "Cafe", "Té", "Te", "Café y Té", "Yerba", "Café, Té y Yerba"):
            self.assertEqual(normalize_category(raw), "Café, Té y Yerba")

    def test_normalize_category_maps_consolidated_supermarket_aisles(self):
        expected = {
            "Aceites": "Aceites, Condimentos y Aderezos",
            "Vinagres": "Aceites, Condimentos y Aderezos",
            "Sal": "Aceites, Condimentos y Aderezos",
            "Lácteos y Huevos": "Lácteos, Mantecas y Huevos",
            "Lacteos": "Lácteos, Mantecas y Huevos",
            "Crema de leche": "Lácteos, Mantecas y Huevos",
            "Quesos y Muzzarellas": "Quesos",
            "Untables": "Quesos",
            "Blandos y Semiblandos": "Quesos",
            "Panadería": "Panadería y Rotisería",
            "Factura Seca": "Panadería y Rotisería",
            "Facturas secas": "Panadería y Rotisería",
            "Bebidas": "Bebidas sin Alcohol",
            "Gaseosas y Refrescos": "Bebidas sin Alcohol",
            "Cervezas": "Bebidas con Alcohol",
            "Whisky y Licores": "Bebidas con Alcohol",
            "Juguetes De Playa": "Juguetería",
            "Varios Jugueteria": "Juguetería",
            "Otros": "Almacén",
            "General": "Almacén",
        }
        for raw, canonical in expected.items():
            self.assertEqual(normalize_category(raw), canonical)

    def test_catalog_categories_consolidate_to_27_aisles(self):
        payload = json.loads(CATALOG_PATH.read_text(encoding="utf-8"))
        normalized = {
            normalize_category(category)
            for category in payload.get("categories", [])
            if normalize_category(category)
        }
        self.assertEqual(len(normalized), 27)
        self.assertIn("Café, Té y Yerba", normalized)
        self.assertIn("Quesos", normalized)
        self.assertIn("Juguetería", normalized)

    def test_expand_category_aliases_returns_all_variants(self):
        self.assertEqual(
            expand_category_aliases("Café, Té y Yerba"),
            ["Cafe", "Café", "Café y Té", "Café, Té y Yerba", "Te", "Té", "Yerba"],
        )

    def test_upsert_and_export_unifies_cafe_te_y_yerba(self):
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
                upsert_offer(
                    conn,
                    "devoto",
                    "yerba-1",
                    "Yerba Canarias 1Kg",
                    245.0,
                    "https://devoto.example/yerba",
                    brand="Canarias",
                    category="Yerba",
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
            self.assertEqual(exported, 3)
            self.assertEqual(payload["categories"], ["Café, Té y Yerba"])
            self.assertEqual(
                [p["category"] for p in payload["products"]],
                ["Café, Té y Yerba", "Café, Té y Yerba", "Café, Té y Yerba"],
            )


if __name__ == "__main__":
    unittest.main()

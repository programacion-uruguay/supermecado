import json
import tempfile
import unittest
from pathlib import Path
from unittest.mock import patch

import scraper.export_static as export_static
from scraper.db import (
    create_scrape_session,
    finish_scrape_session,
    get_connection,
    init_db,
    record_checkpoint,
    upsert_offer,
)


class StaticCatalogFeatureTests(unittest.TestCase):
    def test_export_contains_offer_history_and_scraper_health(self):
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
                    "milk-1",
                    "Leche Entera Conaprole 1 L",
                    52.0,
                    "https://tata.example/leche",
                    brand="Conaprole",
                    category="Lácteos",
                )
                upsert_offer(
                    conn,
                    "tata",
                    "milk-1",
                    "Leche Entera Conaprole 1 L",
                    48.0,
                    "https://tata.example/leche",
                    brand="Conaprole",
                    category="Lácteos",
                )
                for price in range(49, 64):
                    upsert_offer(
                        conn,
                        "tata",
                        "milk-1",
                        "Leche Entera Conaprole 1 L",
                        float(price),
                        "https://tata.example/leche",
                        brand="Conaprole",
                        category="Lácteos",
                    )
                session_id = create_scrape_session(conn, ["tata"], ["leche"])
                record_checkpoint(
                    conn,
                    session_id,
                    "tata",
                    "leche",
                    "error",
                    0,
                    "Error de conexión",
                    "https://www.tata.com.uy/s/?q=leche",
                )
                finish_scrape_session(conn, session_id, "completed")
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
            self.assertEqual(exported, 1)
            offer = payload["products"][0]["offers"][0]
            history = [point["price"] for point in offer["price_history"]]
            self.assertEqual(len(history), export_static.PRICE_HISTORY_LIMIT)
            self.assertEqual(history[0], 52.0)
            self.assertEqual(history[-1], 63.0)

            tata_health = next(
                store
                for store in payload["scraper_health"]["supermarkets"]
                if store["slug"] == "tata"
            )
            self.assertEqual(tata_health["last_result"], "error")
            self.assertEqual(tata_health["last_error"], "Error de conexión")
            self.assertEqual(
                tata_health["last_search_url"],
                "https://www.tata.com.uy/s/?q=leche",
            )
            self.assertEqual(payload["scraper_health"]["latest_session"]["error_count"], 1)


if __name__ == "__main__":
    unittest.main()

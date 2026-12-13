import unittest

from scraper.db import infer_brand_and_size


class InferBrandAndSizeTests(unittest.TestCase):
    def test_extracts_brand_from_product_like_explicit_brand(self):
        brand, size = infer_brand_and_size(
            "ACEITE DE ORUJO DE OLIVA DANTE BOT 900 ML",
            "Aceite De Orujo De Oliva Dante Bot",
        )

        self.assertEqual(brand, "Dante")
        self.assertEqual(size, "900 ML")

    def test_finds_known_brand_in_title_when_explicit_value_is_product_text(self):
        brand, _ = infer_brand_and_size(
            "ACEITE DE ORUJO DE OLIVA EMIGRANTE BOT 1 L",
            "Aceite De Orujo De Oliva Emigrante Bot",
        )

        self.assertEqual(brand, "Emigrante")

    def test_extracts_brand_from_oil_product_name(self):
        brand, _ = infer_brand_and_size(
            "ACEITE DE ORUJO DE OLIVA BASSO MEZCLA 1 L",
            "Aceite De Orujo De Oliva Basso Mezcla",
        )

        self.assertEqual(brand, "Basso")

    def test_preserves_valid_explicit_brand(self):
        brand, _ = infer_brand_and_size(
            "ACEITE DE OLIVA VIRGEN EXTRA 1 L",
            "Marca Local",
        )

        self.assertEqual(brand, "Marca Local")


if __name__ == "__main__":
    unittest.main()

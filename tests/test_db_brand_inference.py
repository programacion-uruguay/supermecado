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

    def test_extracts_primocao_from_dog_food_description(self):
        brand, _ = infer_brand_and_size(
            "ALIMENTO PARA PERRO PRIMOCAO PREMIUM RAZA PEQUEÑA 1K POLLO",
            "Alimento Para Perro Primocao Premium Raza Pequeña",
        )

        self.assertEqual(brand, "Primocao")

    def test_extracts_primogato_from_cat_food_description(self):
        brand, _ = infer_brand_and_size(
            "ALIMENTO PRIMOGATO PREMIUM CASTRADOS 1K",
            "Alimento Primogato Premium Castrados",
        )

        self.assertEqual(brand, "Primogato")

    def test_does_not_expose_unrecognized_product_description_as_brand(self):
        brand, _ = infer_brand_and_size(
            "ATUN DESMENUZADO NATURAL 170G",
            "Atun Desmen Natural",
        )

        self.assertEqual(brand, "")

    def test_prefers_primary_brand_over_product_line(self):
        brand, _ = infer_brand_and_size(
            "DETERGENTE LAVAVAJILLA NEVEX HURRA CREMOSO 500 ML",
            "Detergente Lavavajilla Nevex Hurra Cremoso",
        )

        self.assertEqual(brand, "Nevex")

    def test_does_not_match_brand_names_inside_other_words(self):
        brand, _ = infer_brand_and_size(
            "ATUN CALVO AL NATURAL CALVO LATA 170 G",
            "Atun Calvo Al Natural Calvo Lata",
        )

        self.assertEqual(brand, "Calvo")

    def test_normalizes_scraped_brand_alias(self):
        brand, _ = infer_brand_and_size(
            "JAMON COCIDO OTTONELO 200 G",
            "Jamón Cocido Ottonelo",
        )

        self.assertEqual(brand, "Ottonello")

    def test_preserves_valid_explicit_brand(self):
        brand, _ = infer_brand_and_size(
            "ACEITE DE OLIVA VIRGEN EXTRA 1 L",
            "Marca Local",
        )

        self.assertEqual(brand, "Marca Local")


if __name__ == "__main__":
    unittest.main()

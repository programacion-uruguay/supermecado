import argparse
import asyncio
import logging
import threading
from typing import Callable, Optional
from .db import (
    create_scrape_session,
    finish_scrape_session,
    get_completed_checkpoints,
    get_connection,
    get_latest_resumable_session,
    init_db,
    record_checkpoint,
    upsert_offer,
    utc_now_iso,
)
from .registry import get_adapters

logging.basicConfig(level=logging.INFO, format="%(asctime)s [%(levelname)s] %(message)s")
logger = logging.getLogger("precios-scraper")

RUBROS: dict[str, list[str]] = {
    "Almacén": [
        "yerba",
        "aceite",
        "arroz",
        "fideos",
        "azucar",
        "harina",
        "sal",
        "polenta",
        "lentejas",
        "porotos",
        "pulpa de tomate",
        "atun",
        "mayonesa",
        "vinagre",
        "caldo",
        "salsa de soja",
        "ketchup",
        "salsa bechamel",
        "pasas de uva",
        "pistachos",
        "pinones",
    ],
    "Desayuno y Dulces": [
        "cafe",
        "cafe soluble",
        "te",
        "galletas",
        "mermelada",
        "dulce de leche",
        "cacao",
        "nutella",
        "crema de avellanas",
        "vainillas",
        "gelatina",
        "esencia de vainilla",
        "crema pastelera",
        "pandoro",
    ],
    "Lácteos y Huevos": [
        "leche",
        "manteca",
        "yogur",
        "queso",
        "huevos",
        "ricota",
        "mozzarella",
        "queso rallado",
        "queso crema",
        "crema de leche",
    ],
    "Recetas, Pastas y Carnes": [
        "aceite de oliva",
        "avena",
        "maicena",
        "pan rallado",
        "tapas de empanadas",
        "masa de hojaldre",
        "lasana",
        "garbanzos",
        "arvejas",
        "choclo",
        "pechuga de pollo",
        "carne picada",
        "jamon cocido",
        "panceta",
        "chorizo",
        "merluza",
        "salmon",
        "almejas",
        "langostinos",
        "calamares",
        "pulpo",
    ],
    "Sin TACC y Dietas Especiales": [
        "premezcla sin gluten",
        "fideos sin gluten",
        "pan sin gluten",
        "galletas sin gluten",
        "leche deslactosada",
        "crema deslactosada",
        "bebida vegetal",
        "edulcorante stevia",
        "tofu",
        "soja texturizada",
        "fideos integrales",
        "arroz integral",
    ],
    "Bebidas": [
        "agua",
        "agua mineral",
        "refresco",
        "jugo",
        "cerveza",
        "ron",
        "marsala",
    ],
    "Limpieza": [
        "detergente",
        "jabon en polvo",
        "hipoclorito",
        "suavizante",
        "papel higienico",
        "rollo de cocina",
    ],
    "Perfumería": [
        "shampoo",
        "desodorante",
        "pasta dental",
        "jabon de tocador",
    ],
    "Congelados": [
        "hamburguesa",
        "papas fritas",
        "nuggets",
        "pizza congelada",
        "empanadas",
        "helado",
        "verduras congeladas",
        "milanesa",
    ],
    "Carnicería y Pollería": [
        "carne picada",
        "asado",
        "pollo",
        "chorizo",
        "pulpa",
    ],
    "Fiambrería y Embutidos": [
        "jamon",
        "paleta",
        "salame",
        "mortadela",
        "frankfurters",
        "salchichas",
        "speck",
        "muzzarella",
    ],
    "Frutas y Verduras": [
        "papa",
        "cebolla",
        "tomate",
        "zanahoria",
        "manzana",
        "banana",
        "chalota",
        "hinojo",
        "chauchas",
        "alcauciles",
        "arandanos",
        "higos",
        "cerezas",
        "setas",
    ],
    "Panadería": [
        "pan lactal",
        "pan flauta",
        "pan rallado",
        "bizcochos",
        "masa madre",
    ],
}

QUERY_TO_RUBRO: dict[str, str] = {
    q: rubro for rubro, q_list in RUBROS.items() for q in q_list
}

DEFAULT_QUERIES = [q for q_list in RUBROS.values() for q in q_list]

_FROZEN_EXTRA_QUERIES = {
    "tapas de empanadas",
    "masa de hojaldre",
    "lasana",
    "pechuga de pollo",
    "carne picada",
    "panceta",
    "chorizo",
    "merluza",
    "salmon",
    "almejas",
    "langostinos",
    "calamares",
    "pulpo",
    "arandanos",
    "chauchas",
    "espinaca",
    "papa",
    "mozzarella",
    "queso",
    "manteca",
    "bizcochos",
}

_SEAFOOD_EXTRA_QUERIES = {
    "merluza",
    "salmon",
    "atun",
    "almejas",
    "langostinos",
    "calamares",
    "pulpo",
    "pechuga de pollo",
    "carne picada",
    "tapas de empanadas",
    "masa de hojaldre",
    "arandanos",
    "chauchas",
    "papa",
}

SPECIALIZED_STORE_RULES: dict[str, dict[str, set[str]]] = {
    "congelados_uy": {
        "allowed_rubros": {"Congelados", "Carnicería y Pollería"},
        "allowed_queries": _FROZEN_EXTRA_QUERIES,
    },
    "marmatu": {
        "allowed_rubros": {"Congelados", "Carnicería y Pollería"},
        "allowed_queries": _FROZEN_EXTRA_QUERIES,
    },
    "portisur": {
        "allowed_rubros": {"Congelados", "Carnicería y Pollería"},
        "allowed_queries": _FROZEN_EXTRA_QUERIES,
    },
    "glacial": {
        "allowed_rubros": {"Congelados", "Carnicería y Pollería"},
        "allowed_queries": _FROZEN_EXTRA_QUERIES,
    },
    "artico": {
        "allowed_rubros": {"Congelados", "Carnicería y Pollería"},
        "allowed_queries": _FROZEN_EXTRA_QUERIES,
    },
    "5oceanos": {
        "allowed_rubros": {"Congelados", "Carnicería y Pollería"},
        "allowed_queries": _SEAFOOD_EXTRA_QUERIES,
    },
    "quesur": {
        "excluded_rubros": {"Limpieza", "Perfumería"},
        "excluded_queries": {
            "ron",
            "marsala",
            "cerveza",
            "almejas",
            "langostinos",
            "calamares",
            "pulpo",
            "merluza",
            "salmon",
            "carne picada",
            "asado",
            "pollo",
        },
    },
}


def get_queries_for_supermarket(slug: str, queries: list[str]) -> list[str]:
    """Filtra búsquedas irrelevantes para tiendas especializadas (ej. congelados, quesería)."""
    rules = SPECIALIZED_STORE_RULES.get(slug)
    if not rules:
        return list(queries)

    allowed_rubros = rules.get("allowed_rubros")
    allowed_queries = rules.get("allowed_queries", set())
    excluded_rubros = rules.get("excluded_rubros", set())
    excluded_queries = rules.get("excluded_queries", set())

    filtered: list[str] = []
    for q in queries:
        rubro = QUERY_TO_RUBRO.get(q, "")
        if allowed_rubros is not None:
            if rubro in allowed_rubros or q in allowed_queries:
                filtered.append(q)
        else:
            if rubro not in excluded_rubros and q not in excluded_queries:
                filtered.append(q)
    return filtered


RECIPE_PRIORITY_QUERIES: set[str] = {
    "sal", "aceite", "azucar", "aceite de oliva", "harina", "leche", "huevos",
    "manteca", "cebolla", "queso", "agua", "tomate", "papa", "crema de leche",
    "jugo", "jamon", "pan rallado", "zanahoria", "pollo", "caldo", "arroz",
    "cacao", "vinagre", "jamon cocido", "choclo", "yogur", "mozzarella",
    "manzana", "atun", "panceta", "galletas", "queso rallado",
    "esencia de vainilla", "mayonesa", "mermelada", "queso crema", "cafe",
    "te", "nutella", "arvejas", "pechuga de pollo", "masa de hojaldre",
    "gelatina", "salmon", "cerveza", "carne picada", "pistachos", "speck",
    "pulpa", "garbanzos", "ron", "pan lactal", "salsa de soja", "pinones",
    "avena", "langostinos", "setas", "chorizo", "chauchas", "chalota",
    "hinojo", "alcauciles", "banana", "salchichas", "arandanos", "fideos",
    "pulpa de tomate", "mortadela", "asado", "merluza", "ricota",
    "masa madre", "bizcochos", "lasana", "cerezas", "lentejas", "calamares",
    "porotos", "almejas", "crema pastelera", "higos", "ketchup",
    "crema de avellanas", "cafe soluble", "polenta", "salsa bechamel",
    "pulpo", "marsala", "empanadas", "pandoro", "muzzarella", "tofu",
    "helado", "arroz integral", "hamburguesa", "dulce de leche",
    "tapas de empanadas", "bebida vegetal", "pasas de uva", "salame",
    "verduras congeladas", "maicena", "pan sin gluten", "agua mineral",
    "refresco", "papas fritas", "paleta", "vainillas", "galletas sin gluten",
    "soja texturizada", "milanesa", "pan flauta",
}


def _strip_accents(text: str) -> str:
    import unicodedata

    normalized = unicodedata.normalize("NFD", text.lower())
    return "".join(ch for ch in normalized if unicodedata.category(ch) != "Mn")


def fetch_recipe_matched_queries(queries: list[str]) -> set[str]:
    """Consulta quecocinohoy.uy para saber qué búsquedas aparecen en recetas y merecen más de 15 productos."""
    if len(queries) <= 5:
        return {q for q in queries if q in RECIPE_PRIORITY_QUERIES}

    import json
    import re
    import urllib.request

    ing_texts: list[str] = []
    for idx in range(4):
        url = f"https://quecocinohoy.uy/data/index/{idx:02d}.json"
        try:
            req = urllib.request.Request(url, headers={"User-Agent": "Mozilla/5.0"})
            with urllib.request.urlopen(req, timeout=5) as resp:
                data = json.loads(resp.read().decode("utf-8"))
                if isinstance(data, list):
                    for recipe in data:
                        for ing in recipe.get("ingredients", []):
                            raw = ing.get("item", "") if isinstance(ing, dict) else str(ing)
                            if raw:
                                ing_texts.append(_strip_accents(raw))
        except Exception:
            continue

    if not ing_texts:
        return {q for q in queries if q in RECIPE_PRIORITY_QUERIES}

    matched: set[str] = set()
    for q in queries:
        qn = _strip_accents(q.strip())
        if not qn:
            continue
        pat = re.compile(r"\b" + re.escape(qn) + r"s?\b")
        if any(pat.search(t) for t in ing_texts):
            matched.add(q)
    return matched

DEMO_DATA = [
    # (supermarket_slug, external_id, ean, title, brand, category, price, list_price, url)
    ("tienda_inglesa", "ti-101", "7730900100011", "Yerba Mate Canarias 1 kg", "Canarias", "Almacén", 259.0, 279.0, "https://www.tiendainglesa.com.uy"),
    ("disco", "di-101", "7730900100011", "Yerba Mate Canarias 1 kg", "Canarias", "Almacén", 249.0, None, "https://www.disco.com.uy"),
    ("devoto", "de-101", "7730900100011", "Yerba Mate Canarias 1 kg", "Canarias", "Almacén", 252.0, None, "https://www.devoto.com.uy"),
    ("geant", "ge-101", "7730900100011", "Yerba Mate Canarias 1 kg", "Canarias", "Almacén", 245.0, 265.0, "https://www.geant.com.uy"),
    ("tata", "ta-101", "7730900100011", "Yerba Mate Canarias 1 kg", "Canarias", "Almacén", 239.0, None, "https://www.tata.com.uy"),
    ("frog", "fr-101", "7730900100011", "Yerba Mate Canarias 1 kg", "Canarias", "Almacén", 255.0, None, "https://www.frog.com.uy"),
    ("el_dorado", "ed-101", "7730900100011", "Yerba Mate Canarias 1 kg", "Canarias", "Almacén", 244.0, None, "https://www.eldorado.com.uy"),

    ("tienda_inglesa", "ti-102", "7730123000012", "Leche Entera Conaprole 1 L", "Conaprole", "Lácteos", 49.0, None, "https://www.tiendainglesa.com.uy"),
    ("disco", "di-102", "7730123000012", "Leche Entera Conaprole 1 L", "Conaprole", "Lácteos", 48.0, None, "https://www.disco.com.uy"),
    ("devoto", "de-102", "7730123000012", "Leche Entera Conaprole 1 L", "Conaprole", "Lácteos", 48.0, None, "https://www.devoto.com.uy"),
    ("tata", "ta-102", "7730123000012", "Leche Entera Conaprole 1 L", "Conaprole", "Lácteos", 46.5, None, "https://www.tata.com.uy"),
    ("frog", "fr-102", "7730123000012", "Leche Entera Conaprole 1 L", "Conaprole", "Lácteos", 50.0, None, "https://www.frog.com.uy"),

    ("tienda_inglesa", "ti-103", "7730456000013", "Arroz Blanco Saman 1 kg", "Saman", "Almacén", 74.0, None, "https://www.tiendainglesa.com.uy"),
    ("disco", "di-103", "7730456000013", "Arroz Blanco Saman 1 kg", "Saman", "Almacén", 69.0, 76.0, "https://www.disco.com.uy"),
    ("geant", "ge-103", "7730456000013", "Arroz Blanco Saman 1 kg", "Saman", "Almacén", 68.0, None, "https://www.geant.com.uy"),
    ("tata", "ta-103", "7730456000013", "Arroz Blanco Saman 1 kg", "Saman", "Almacén", 71.0, None, "https://www.tata.com.uy"),
    ("el_dorado", "ed-103", "7730456000013", "Arroz Blanco Saman 1 kg", "Saman", "Almacén", 67.0, None, "https://www.eldorado.com.uy"),

    ("tienda_inglesa", "ti-104", "7730789000014", "Aceite de Girasol Óptimo 900 ml", "Óptimo", "Almacén", 118.0, None, "https://www.tiendainglesa.com.uy"),
    ("disco", "di-104", "7730789000014", "Aceite de Girasol Óptimo 900 ml", "Óptimo", "Almacén", 112.0, 125.0, "https://www.disco.com.uy"),
    ("devoto", "de-104", "7730789000014", "Aceite de Girasol Óptimo 900 ml", "Óptimo", "Almacén", 114.0, None, "https://www.devoto.com.uy"),
    ("tata", "ta-104", "7730789000014", "Aceite de Girasol Óptimo 900 ml", "Óptimo", "Almacén", 109.0, None, "https://www.tata.com.uy"),
    ("frog", "fr-104", "7730789000014", "Aceite de Girasol Óptimo 900 ml", "Óptimo", "Almacén", 119.0, None, "https://www.frog.com.uy"),

    ("disco", "di-105", "7730321000015", "Fideos Tallarines Adria 500 g", "Adria", "Pastas", 59.0, None, "https://www.disco.com.uy"),
    ("geant", "ge-105", "7730321000015", "Fideos Tallarines Adria 500 g", "Adria", "Pastas", 56.0, None, "https://www.geant.com.uy"),
    ("tata", "ta-105", "7730321000015", "Fideos Tallarines Adria 500 g", "Adria", "Pastas", 54.0, 62.0, "https://www.tata.com.uy"),
    ("el_dorado", "ed-105", "7730321000015", "Fideos Tallarines Adria 500 g", "Adria", "Pastas", 57.0, None, "https://www.eldorado.com.uy"),
]


def seed_demo_data() -> int:
    init_db()
    conn = get_connection()
    try:
        for item in DEMO_DATA:
            slug, ext_id, ean, title, brand, category, price, list_price, url = item
            upsert_offer(
                conn,
                slug,
                ext_id,
                title,
                price,
                url,
                ean=ean,
                brand=brand,
                category=category,
                list_price=list_price,
            )
        conn.commit()
        logger.info("Cargados %d precios de ejemplo en la base de datos.", len(DEMO_DATA))
        return len(DEMO_DATA)
    finally:
        conn.close()

    try:
        from .export_static import export_catalog

        exported = export_catalog()
        logger.info("Catálogo estático actualizado (%d productos).", exported)
    except Exception as exc:
        logger.warning("No se pudo exportar catalog.json: %s", exc)


async def scrape_once(
    queries: list[str],
    supermarkets: list[str] | None = None,
    limit: int = 15,
    recipe_limit: int = 45,
    session_id: Optional[int] = None,
    resume_latest: bool = False,
    stop_event: Optional[threading.Event] = None,
    on_progress: Optional[Callable[[dict], None]] = None,
) -> dict:
    init_db()
    adapters = get_adapters()
    selected = (
        {k: v for k, v in adapters.items() if k in supermarkets}
        if supermarkets
        else adapters
    )
    selected_slugs = list(selected.keys())

    conn = get_connection()
    completed_set: set[tuple[str, str]] = set()
    resumed_items = 0
    try:
        if session_id is None and resume_latest:
            pending = get_latest_resumable_session(conn)
            if pending:
                session_id = pending["id"]
                if pending.get("supermarkets"):
                    selected_slugs = [s for s in pending["supermarkets"] if s in adapters]
                    selected = {s: adapters[s] for s in selected_slugs}
                if pending.get("queries"):
                    queries = pending["queries"]

        if session_id is None:
            session_id = create_scrape_session(conn, selected_slugs, queries)
        else:
            completed_set = get_completed_checkpoints(conn, session_id)
            row = conn.execute(
                "SELECT items_downloaded FROM scrape_sessions WHERE id = ?",
                (session_id,),
            ).fetchone()
            resumed_items = int(row["items_downloaded"]) if row else 0
            conn.execute(
                "UPDATE scrape_sessions SET status = 'running' WHERE id = ?",
                (session_id,),
            )
            conn.commit()

        recipe_matched = fetch_recipe_matched_queries(queries)
        queries_by_slug = {
            slug: get_queries_for_supermarket(slug, queries)
            for slug in selected_slugs
        }
        total_tasks = sum(len(qs) for qs in queries_by_slug.values())
        completed_tasks = len(completed_set)
        session_items = resumed_items
        interrupted = False

        for slug, adapter in selected.items():
            if stop_event and stop_event.is_set():
                interrupted = True
                break

            started_at = utc_now_iso()
            total_items = 0
            error_msg = ""
            status = "ok"

            for q in queries_by_slug.get(slug, queries):
                if stop_event and stop_event.is_set():
                    interrupted = True
                    break

                if (slug, q) in completed_set:
                    continue

                q_limit = max(limit, recipe_limit) if q in recipe_matched else limit
                q_status = "ok"
                q_items = 0
                q_err = ""
                search_url = adapter.base_url
                try:
                    search_url = adapter.build_search_url(q, q_limit)
                    logger.info("[%s] Buscando '%s' (hasta %d)...", slug, q, q_limit)
                    items = await adapter.search(q, limit=q_limit)
                    for p in items:
                        category = p.category
                        if not category or category == "General":
                            category = QUERY_TO_RUBRO.get(q, "General")
                        upsert_offer(
                            conn,
                            slug,
                            p.external_id,
                            p.title,
                            p.price,
                            p.url,
                            ean=p.ean,
                            brand=p.brand,
                            category=category,
                            list_price=p.list_price,
                            in_stock=p.in_stock,
                            image_url=p.image_url,
                        )
                    q_items = len(items)
                    total_items += q_items
                    if q_items == 0:
                        q_status = "no_results"
                        q_err = "La búsqueda no devolvió productos."
                        logger.info("[%s] Sin resultados para '%s': %s", slug, q, search_url)
                except Exception as exc:
                    status = "partial_error"
                    q_status = "error"
                    q_err = str(exc)
                    error_msg += f"{q}: {exc}; "
                    logger.warning("[%s] Error buscando '%s': %s (%s)", slug, q, exc, search_url)

                record_checkpoint(
                    conn,
                    session_id,
                    slug,
                    q,
                    q_status,
                    q_items,
                    q_err,
                    search_url,
                )
                completed_tasks += 1
                session_items += q_items
                if on_progress:
                    on_progress(
                        {
                            "session_id": session_id,
                            "slug": slug,
                            "query": q,
                            "items_found": q_items,
                            "status": q_status,
                            "error": q_err,
                            "search_url": search_url,
                            "completed_tasks": completed_tasks,
                            "total_tasks": total_tasks,
                            "items_downloaded": session_items,
                        }
                    )

            if not interrupted and total_items > 0:
                conn.execute(
                    """
                    INSERT INTO scrape_runs (supermarket_slug, status, items_found, error_message, started_at, finished_at)
                    VALUES (?, ?, ?, ?, ?, ?)
                    """,
                    (slug, status, total_items, error_msg[:500], started_at, utc_now_iso()),
                )
                conn.commit()
                logger.info("[%s] Finalizado (%s): %d productos guardados.", slug, status, total_items)

            if interrupted:
                break

        final_status = "paused" if interrupted else "completed"
        finish_scrape_session(conn, session_id, final_status)
    except Exception:
        if session_id is not None:
            finish_scrape_session(conn, session_id, "interrupted")
        raise
    finally:
        conn.close()

    exported = 0
    try:
        from .export_static import export_catalog

        exported = export_catalog()
        logger.info("Catálogo estático actualizado (%d productos).", exported)
    except Exception as exc:
        logger.warning("No se pudo exportar catalog.json: %s", exc)

    return {
        "session_id": session_id,
        "status": final_status,
        "completed_tasks": completed_tasks,
        "total_tasks": total_tasks,
        "items_downloaded": session_items,
        "exported_count": exported,
    }


def run_scheduler(queries: list[str], supermarkets: list[str] | None, interval_hours: int) -> None:
    from apscheduler.schedulers.blocking import BlockingScheduler

    scheduler = BlockingScheduler()

    def job():
        asyncio.run(scrape_once(queries, supermarkets))

    logger.info("Iniciando autoalimentación cada %d horas...", interval_hours)
    job()  # Primera ejecución inmediata
    scheduler.add_job(job, "interval", hours=interval_hours)
    scheduler.start()


def main() -> None:
    parser = argparse.ArgumentParser(description="Scraper de precios de supermercados de Montevideo")
    parser.add_argument("--demo", action="store_true", help="Carga datos de ejemplo para probar la web")
    parser.add_argument("--queries", nargs="+", default=None, help="Términos de búsqueda")
    parser.add_argument("--rubro", default=None, help="Rubro específico (ej. Limpieza, Bebidas)")
    parser.add_argument("--supermarkets", nargs="+", default=None, help="Slugs de supermercados a consultar")
    parser.add_argument("--schedule", type=int, default=0, help="Ejecutar automáticamente cada N horas")
    args = parser.parse_args()

    if args.demo:
        seed_demo_data()
        return

    if args.queries:
        queries = args.queries
    elif args.rubro:
        matched = [v for k, v in RUBROS.items() if k.lower() == args.rubro.strip().lower()]
        if not matched:
            raise SystemExit(f"Rubro desconocido '{args.rubro}'. Opciones: {', '.join(RUBROS.keys())}")
        queries = matched[0]
    else:
        queries = DEFAULT_QUERIES

    if args.schedule > 0:
        run_scheduler(queries, args.supermarkets, args.schedule)
    else:
        asyncio.run(scrape_once(queries, args.supermarkets))


if __name__ == "__main__":
    main()

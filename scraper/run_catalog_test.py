import argparse
import asyncio
import json
import math
from dataclasses import asdict
from datetime import datetime, timezone
from pathlib import Path
from typing import Awaitable, Callable, Optional

from .registry import get_adapters
from .test_query_config import (
    MAX_QUERIES_PER_STORE,
    MAX_SEARCHES_PER_RUN,
    TEST_QUERY_CONFIG_PATH,
    load_query_config,
)

MAX_PRODUCTS_PER_SEARCH = 50
MAX_QUERIES_PER_RUN = 5
MIN_DELAY_SECONDS = 1.0
DEFAULT_DELAY_SECONDS = 2.0
TEST_OUTPUT_DIR = Path(__file__).resolve().parent.parent / "data" / "test_runs"


def _bounded_limit(value: str) -> int:
    limit = int(value)
    if not 1 <= limit <= MAX_PRODUCTS_PER_SEARCH:
        raise argparse.ArgumentTypeError(
            f"El máximo por búsqueda debe estar entre 1 y {MAX_PRODUCTS_PER_SEARCH}."
        )
    return limit


def _minimum_delay(value: str) -> float:
    delay = float(value)
    if not math.isfinite(delay) or delay < MIN_DELAY_SECONDS:
        raise argparse.ArgumentTypeError(
            f"La pausa entre búsquedas debe ser de al menos {MIN_DELAY_SECONDS:g} segundo."
        )
    return delay


def _default_output_path() -> Path:
    timestamp = datetime.now(timezone.utc).strftime("%Y%m%dT%H%M%SZ")
    return TEST_OUTPUT_DIR / f"catalog_test_{timestamp}.json"


async def collect_test_catalog(
    queries: list[str],
    *,
    max_per_search: int = MAX_PRODUCTS_PER_SEARCH,
    delay_seconds: float = DEFAULT_DELAY_SECONDS,
    output_path: Optional[Path] = None,
    adapters: Optional[dict] = None,
    sleep: Callable[[float], Awaitable[None]] = asyncio.sleep,
    on_progress: Optional[Callable[[int, int, dict], None]] = None,
) -> dict:
    if any(not isinstance(query, str) for query in queries):
        raise ValueError("Los términos de búsqueda deben ser texto.")
    normalized_queries = list(
        dict.fromkeys(query.strip() for query in queries if query.strip())
    )
    if not normalized_queries:
        raise ValueError("Indicá al menos un término de búsqueda.")
    if len(normalized_queries) > MAX_QUERIES_PER_RUN:
        raise ValueError(f"Se permiten hasta {MAX_QUERIES_PER_RUN} términos por ejecución.")

    selected_adapters = adapters if adapters is not None else get_adapters()
    query_plan = {slug: normalized_queries for slug in selected_adapters}
    return await collect_test_catalog_by_supermarket(
        query_plan,
        max_per_search=max_per_search,
        delay_seconds=delay_seconds,
        output_path=output_path,
        adapters=selected_adapters,
        sleep=sleep,
        on_progress=on_progress,
    )


async def collect_test_catalog_by_supermarket(
    queries_by_supermarket: dict[str, list[str]],
    *,
    max_per_search: int = MAX_PRODUCTS_PER_SEARCH,
    delay_seconds: float = DEFAULT_DELAY_SECONDS,
    output_path: Optional[Path] = None,
    adapters: Optional[dict] = None,
    sleep: Callable[[float], Awaitable[None]] = asyncio.sleep,
    on_progress: Optional[Callable[[int, int, dict], None]] = None,
) -> dict:
    if not 1 <= max_per_search <= MAX_PRODUCTS_PER_SEARCH:
        raise ValueError(
            f"max_per_search debe estar entre 1 y {MAX_PRODUCTS_PER_SEARCH}."
        )
    if not math.isfinite(delay_seconds) or delay_seconds < MIN_DELAY_SECONDS:
        raise ValueError(f"delay_seconds debe ser al menos {MIN_DELAY_SECONDS:g}.")
    if not isinstance(queries_by_supermarket, dict):
        raise ValueError("La configuración de búsquedas debe ser un mapa por supermercado.")
    if any(not isinstance(slug, str) for slug in queries_by_supermarket):
        raise ValueError("Los identificadores de supermercado deben ser texto.")

    selected_adapters = adapters if adapters is not None else get_adapters()
    unknown_slugs = set(queries_by_supermarket) - set(selected_adapters)
    if unknown_slugs:
        raise ValueError(
            "La ejecución contiene supermercados desconocidos: "
            + ", ".join(sorted(unknown_slugs))
        )

    query_plan = {}
    for slug, queries in queries_by_supermarket.items():
        if not isinstance(queries, list):
            raise ValueError(f"Las búsquedas de {slug} deben ser una lista.")
        if any(not isinstance(query, str) for query in queries):
            raise ValueError(f"Hay un término inválido para {slug}.")
        normalized = list(dict.fromkeys(query.strip() for query in queries if query.strip()))
        if len(normalized) > MAX_QUERIES_PER_STORE:
            raise ValueError(
                f"Se permiten hasta {MAX_QUERIES_PER_STORE} términos por supermercado."
            )
        if normalized:
            query_plan[slug] = normalized

    total_searches = sum(len(queries) for queries in query_plan.values())
    if total_searches == 0:
        raise ValueError("Agregá al menos un término a un supermercado.")
    if total_searches > MAX_SEARCHES_PER_RUN:
        raise ValueError(
            f"Se permiten hasta {MAX_SEARCHES_PER_RUN} búsquedas por ejecución."
        )

    completed_searches = 0
    results = []

    for slug, queries in query_plan.items():
        adapter = selected_adapters[slug]
        for query in queries:
            search_url = adapter.base_url
            try:
                search_url = adapter.build_search_url(query, max_per_search)
                products = await adapter.search(query, limit=max_per_search)
                products = products[:max_per_search]
                status = "ok" if products else "no_results"
                error = ""
            except Exception as exc:
                products = []
                status = "error"
                error = str(exc)

            results.append(
                {
                    "supermarket_slug": slug,
                    "supermarket_name": adapter.name,
                    "query": query,
                    "search_url": search_url,
                    "status": status,
                    "items_found": len(products),
                    "error": error,
                    "products": [asdict(product) for product in products],
                }
            )
            completed_searches += 1
            print(
                f"[{slug}] {query}: {status}, {len(products)} productos "
                f"({completed_searches}/{total_searches})"
            )
            if on_progress:
                on_progress(completed_searches, total_searches, results[-1])
            if completed_searches < total_searches:
                await sleep(delay_seconds)

    payload = {
        "generated_at": datetime.now(timezone.utc).isoformat(timespec="seconds"),
        "max_per_search": max_per_search,
        "delay_seconds": delay_seconds,
        "queries_by_supermarket": query_plan,
        "pagination": "Solo resultados cargados por cada adaptador; no avanza a páginas siguientes.",
        "results": results,
    }
    destination = output_path or _default_output_path()
    destination.parent.mkdir(parents=True, exist_ok=True)
    destination.write_text(json.dumps(payload, ensure_ascii=False, indent=2), encoding="utf-8")
    print(f"Resultados de prueba guardados en: {destination}")
    return payload


def main() -> None:
    parser = argparse.ArgumentParser(
        description=(
            "Prueba aislada y secuencial para los supermercados configurados. "
            "No modifica la base ni el catálogo de producción."
        )
    )
    query_group = parser.add_mutually_exclusive_group()
    query_group.add_argument(
        "--queries",
        nargs="+",
        help=f"Hasta {MAX_QUERIES_PER_RUN} términos para consultar en todos los supermercados.",
    )
    query_group.add_argument(
        "--config",
        nargs="?",
        const=TEST_QUERY_CONFIG_PATH,
        type=Path,
        help=(
            "Usar búsquedas asignadas por supermercado en JSON "
            f"(por defecto: {TEST_QUERY_CONFIG_PATH})."
        ),
    )
    parser.add_argument(
        "--max-per-search",
        type=_bounded_limit,
        default=MAX_PRODUCTS_PER_SEARCH,
        help=f"Máximo por supermercado y término (hasta {MAX_PRODUCTS_PER_SEARCH}).",
    )
    parser.add_argument(
        "--delay-seconds",
        type=_minimum_delay,
        default=DEFAULT_DELAY_SECONDS,
        help=f"Pausa entre búsquedas, mínimo {MIN_DELAY_SECONDS:g} segundo.",
    )
    parser.add_argument(
        "--output",
        type=Path,
        default=None,
        help="Archivo JSON de salida (por defecto data/test_runs con fecha y hora).",
    )
    args = parser.parse_args()

    if args.queries:
        coroutine = collect_test_catalog(
            args.queries,
            max_per_search=args.max_per_search,
            delay_seconds=args.delay_seconds,
            output_path=args.output,
        )
    elif args.config:
        adapters = get_adapters()
        queries_by_supermarket = load_query_config(
            args.config,
            adapters.keys(),
        )
        coroutine = collect_test_catalog_by_supermarket(
            queries_by_supermarket,
            max_per_search=args.max_per_search,
            delay_seconds=args.delay_seconds,
            output_path=args.output,
            adapters=adapters,
        )
    else:
        parser.error("Indicá --queries o --config.")
    asyncio.run(coroutine)


if __name__ == "__main__":
    main()

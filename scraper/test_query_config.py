import json
from pathlib import Path
from typing import Iterable, Mapping

MAX_QUERIES_PER_STORE = 20
MAX_SEARCHES_PER_RUN = 80
TEST_QUERY_CONFIG_PATH = (
    Path(__file__).resolve().parent.parent
    / "data"
    / "test_queries_by_supermarket.json"
)


def empty_query_config(supermarket_slugs: Iterable[str]) -> dict[str, list[str]]:
    return {slug: [] for slug in supermarket_slugs}


def normalize_query_config(
    config: Mapping[str, object], supermarket_slugs: Iterable[str]
) -> dict[str, list[str]]:
    if not isinstance(config, Mapping):
        raise ValueError("La configuración debe ser un objeto JSON.")

    if any(not isinstance(slug, str) for slug in config):
        raise ValueError("Los identificadores de supermercado deben ser texto.")

    ordered_slugs = list(supermarket_slugs)
    known_slugs = set(ordered_slugs)
    unknown_slugs = set(config) - known_slugs
    if unknown_slugs:
        raise ValueError(
            "La configuración contiene supermercados desconocidos: "
            + ", ".join(sorted(unknown_slugs))
        )

    normalized = empty_query_config(ordered_slugs)
    for slug, queries in config.items():
        if not isinstance(queries, list):
            raise ValueError(f"Las búsquedas de {slug} deben ser una lista.")

        terms = []
        seen = set()
        for query in queries:
            if not isinstance(query, str) or not query.strip():
                raise ValueError(f"Hay un término vacío o inválido para {slug}.")
            term = query.strip()
            if term not in seen:
                terms.append(term)
                seen.add(term)

        if len(terms) > MAX_QUERIES_PER_STORE:
            raise ValueError(
                f"{slug} permite hasta {MAX_QUERIES_PER_STORE} términos guardados."
            )
        normalized[slug] = terms

    return normalized


def load_query_config(
    path: Path = TEST_QUERY_CONFIG_PATH,
    supermarket_slugs: Iterable[str] = (),
) -> dict[str, list[str]]:
    if not path.exists():
        return empty_query_config(supermarket_slugs)

    try:
        config = json.loads(path.read_text(encoding="utf-8"))
    except json.JSONDecodeError as exc:
        raise ValueError(f"No se pudo leer la configuración JSON: {exc}") from exc

    return normalize_query_config(config, supermarket_slugs)


def save_query_config(
    config: Mapping[str, object],
    path: Path = TEST_QUERY_CONFIG_PATH,
    supermarket_slugs: Iterable[str] = (),
) -> None:
    normalized = normalize_query_config(config, supermarket_slugs)
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(
        json.dumps(normalized, ensure_ascii=False, indent=2) + "\n",
        encoding="utf-8",
    )

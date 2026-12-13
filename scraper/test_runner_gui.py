import asyncio
import math
import queue
import threading
import tkinter as tk
from datetime import datetime
from pathlib import Path
from tkinter import messagebox, ttk
from typing import Optional

from .registry import get_adapters
from .run_catalog_test import (
    DEFAULT_DELAY_SECONDS,
    MAX_PRODUCTS_PER_SEARCH,
    MIN_DELAY_SECONDS,
    collect_test_catalog_by_supermarket,
)
from .test_query_config import (
    MAX_QUERIES_PER_STORE,
    MAX_SEARCHES_PER_RUN,
    TEST_QUERY_CONFIG_PATH,
    load_query_config,
    save_query_config,
)

TEST_OUTPUT_DIR = Path(__file__).resolve().parent.parent / "data" / "test_runs"


class TestRunnerApp:
    def __init__(self, root: tk.Tk) -> None:
        self.root = root
        self.adapters = get_adapters()
        self.supermarket_slugs = list(self.adapters)
        self.queries = load_query_config(
            TEST_QUERY_CONFIG_PATH,
            self.supermarket_slugs,
        )
        self.events: queue.Queue = queue.Queue()
        self.running = False
        self.current_output_path: Path | None = None

        self.root.title("Control de pruebas por supermercado")
        self.root.geometry("850x680")
        self.root.minsize(720, 560)
        self.root.protocol("WM_DELETE_WINDOW", self._on_close)
        self._build()
        self._refresh_stores(self.supermarket_slugs[0] if self.supermarket_slugs else None)
        self.root.after(100, self._poll_events)

    def _build(self) -> None:
        container = ttk.Frame(self.root, padding=14)
        container.pack(fill=tk.BOTH, expand=True)
        container.columnconfigure(0, weight=1)
        container.rowconfigure(2, weight=1)
        container.rowconfigure(5, weight=1)

        ttk.Label(
            container,
            text="Búsquedas de prueba por supermercado",
            font=("Segoe UI", 16, "bold"),
        ).grid(row=0, column=0, sticky="w")
        ttk.Label(
            container,
            text=(
                "Configuración separada del scraper habitual. Hasta 20 términos por tienda, "
                "80 búsquedas por ejecución y 50 productos por término."
            ),
            wraplength=800,
        ).grid(row=1, column=0, sticky="w", pady=(4, 12))

        editor = ttk.Frame(container)
        editor.grid(row=2, column=0, sticky="nsew")
        editor.columnconfigure(0, weight=1)
        editor.columnconfigure(1, weight=2)
        editor.rowconfigure(0, weight=1)

        stores_frame = ttk.LabelFrame(editor, text="Supermercados", padding=8)
        stores_frame.grid(row=0, column=0, sticky="nsew", padx=(0, 8))
        stores_frame.rowconfigure(0, weight=1)
        stores_frame.columnconfigure(0, weight=1)
        self.store_list = tk.Listbox(
            stores_frame,
            height=12,
            exportselection=False,
            activestyle="dotbox",
        )
        self.store_list.grid(row=0, column=0, sticky="nsew")
        store_scroll = ttk.Scrollbar(
            stores_frame,
            orient=tk.VERTICAL,
            command=self.store_list.yview,
        )
        store_scroll.grid(row=0, column=1, sticky="ns")
        self.store_list.configure(yscrollcommand=store_scroll.set)
        self.store_list.bind("<<ListboxSelect>>", self._on_store_selected)

        terms_frame = ttk.LabelFrame(editor, text="Términos asignados", padding=8)
        terms_frame.grid(row=0, column=1, sticky="nsew")
        terms_frame.rowconfigure(0, weight=1)
        terms_frame.columnconfigure(0, weight=1)
        self.term_list = tk.Listbox(
            terms_frame,
            height=12,
            selectmode=tk.EXTENDED,
            exportselection=False,
            activestyle="dotbox",
        )
        self.term_list.grid(row=0, column=0, sticky="nsew")
        term_scroll = ttk.Scrollbar(
            terms_frame,
            orient=tk.VERTICAL,
            command=self.term_list.yview,
        )
        term_scroll.grid(row=0, column=1, sticky="ns")
        self.term_list.configure(yscrollcommand=term_scroll.set)

        add_row = ttk.Frame(terms_frame)
        add_row.grid(row=1, column=0, columnspan=2, sticky="ew", pady=(8, 0))
        add_row.columnconfigure(0, weight=1)
        self.term_entry = ttk.Entry(add_row)
        self.term_entry.grid(row=0, column=0, sticky="ew", padx=(0, 6))
        self.term_entry.bind("<Return>", lambda _event: self._add_term())
        self.add_button = ttk.Button(add_row, text="Agregar", command=self._add_term)
        self.add_button.grid(row=0, column=1, padx=(0, 6))
        self.remove_button = ttk.Button(
            add_row,
            text="Quitar seleccionado",
            command=self._remove_terms,
        )
        self.remove_button.grid(row=0, column=2)

        execution = ttk.LabelFrame(container, text="Ejecución de prueba", padding=8)
        execution.grid(row=3, column=0, sticky="ew", pady=(12, 0))
        execution.columnconfigure(5, weight=1)
        ttk.Label(execution, text="Máximo por búsqueda:").grid(row=0, column=0, sticky="w")
        self.limit_var = tk.StringVar(value=str(MAX_PRODUCTS_PER_SEARCH))
        self.limit_input = ttk.Spinbox(
            execution,
            from_=1,
            to=MAX_PRODUCTS_PER_SEARCH,
            textvariable=self.limit_var,
            width=6,
        )
        self.limit_input.grid(row=0, column=1, padx=(6, 14), sticky="w")
        ttk.Label(execution, text="Pausa entre búsquedas (segundos):").grid(
            row=0, column=2, sticky="w"
        )
        self.delay_var = tk.StringVar(value=str(DEFAULT_DELAY_SECONDS))
        self.delay_input = ttk.Entry(execution, textvariable=self.delay_var, width=7)
        self.delay_input.grid(row=0, column=3, padx=(6, 14), sticky="w")
        self.run_selected_button = ttk.Button(
            execution,
            text="Probar supermercado seleccionado",
            command=self._run_selected,
        )
        self.run_selected_button.grid(row=1, column=0, columnspan=3, sticky="ew", pady=(10, 0))
        self.run_all_button = ttk.Button(
            execution,
            text="Probar todos los configurados",
            command=self._run_all,
        )
        self.run_all_button.grid(row=1, column=3, columnspan=3, sticky="ew", pady=(10, 0))

        status_frame = ttk.Frame(container)
        status_frame.grid(row=4, column=0, sticky="ew", pady=(10, 4))
        status_frame.columnconfigure(0, weight=1)
        self.status_var = tk.StringVar(value=f"Configuración: {TEST_QUERY_CONFIG_PATH}")
        ttk.Label(
            status_frame,
            textvariable=self.status_var,
            wraplength=800,
        ).grid(row=0, column=0, sticky="w")
        self.progress = ttk.Progressbar(status_frame, mode="determinate")
        self.progress.grid(row=1, column=0, sticky="ew", pady=(5, 0))

        results_frame = ttk.LabelFrame(container, text="Resultados y enlaces", padding=8)
        results_frame.grid(row=5, column=0, sticky="nsew", pady=(6, 0))
        results_frame.rowconfigure(0, weight=1)
        results_frame.columnconfigure(0, weight=1)
        self.results = tk.Text(results_frame, height=9, wrap=tk.WORD, state=tk.DISABLED)
        self.results.grid(row=0, column=0, sticky="nsew")
        results_scroll = ttk.Scrollbar(
            results_frame,
            orient=tk.VERTICAL,
            command=self.results.yview,
        )
        results_scroll.grid(row=0, column=1, sticky="ns")
        self.results.configure(yscrollcommand=results_scroll.set)

    def _selected_slug(self) -> Optional[str]:
        selected = self.store_list.curselection()
        if not selected:
            return None
        return self.supermarket_slugs[selected[0]]

    def _refresh_stores(self, selected_slug: Optional[str] = None) -> None:
        self.store_list.delete(0, tk.END)
        selected_index = 0
        for index, slug in enumerate(self.supermarket_slugs):
            adapter = self.adapters[slug]
            self.store_list.insert(
                tk.END,
                f"{adapter.name} ({len(self.queries[slug])})",
            )
            if slug == selected_slug:
                selected_index = index

        if self.supermarket_slugs:
            self.store_list.selection_set(selected_index)
            self.store_list.activate(selected_index)
            self._refresh_terms()

    def _refresh_terms(self) -> None:
        slug = self._selected_slug()
        self.term_list.delete(0, tk.END)
        if slug:
            for term in self.queries[slug]:
                self.term_list.insert(tk.END, term)

    def _on_store_selected(self, _event: tk.Event) -> None:
        self._refresh_terms()

    def _persist(self) -> bool:
        try:
            save_query_config(
                self.queries,
                TEST_QUERY_CONFIG_PATH,
                self.supermarket_slugs,
            )
        except (OSError, ValueError) as exc:
            messagebox.showerror("No se pudo guardar", str(exc), parent=self.root)
            return False
        self.status_var.set(f"Configuración guardada: {TEST_QUERY_CONFIG_PATH}")
        return True

    def _add_term(self) -> None:
        slug = self._selected_slug()
        term = self.term_entry.get().strip()
        if not slug:
            messagebox.showinfo("Elegí un supermercado", "Seleccioná una tienda primero.")
            return
        if not term:
            return
        terms = self.queries[slug]
        if any(existing.casefold() == term.casefold() for existing in terms):
            messagebox.showinfo("Término existente", "Ese término ya está en la lista.")
            return
        if len(terms) >= MAX_QUERIES_PER_STORE:
            messagebox.showerror(
                "Límite alcanzado",
                f"Cada supermercado admite hasta {MAX_QUERIES_PER_STORE} términos.",
                parent=self.root,
            )
            return

        terms.append(term)
        if self._persist():
            self.term_entry.delete(0, tk.END)
            self._refresh_stores(slug)
        else:
            terms.pop()

    def _remove_terms(self) -> None:
        slug = self._selected_slug()
        selected_indices = list(self.term_list.curselection())
        if not slug or not selected_indices:
            return

        previous_terms = list(self.queries[slug])
        selected_set = set(selected_indices)
        self.queries[slug] = [
            term
            for index, term in enumerate(self.queries[slug])
            if index not in selected_set
        ]
        if self._persist():
            self._refresh_stores(slug)
        else:
            self.queries[slug] = previous_terms
            self._refresh_terms()

    def _run_selected(self) -> None:
        slug = self._selected_slug()
        if not slug:
            messagebox.showinfo("Elegí un supermercado", "Seleccioná una tienda primero.")
            return
        self._start_run({slug: self.queries[slug]})

    def _run_all(self) -> None:
        self._start_run(
            {
                slug: terms
                for slug, terms in self.queries.items()
                if terms
            }
        )

    def _start_run(self, query_plan: dict[str, list[str]]) -> None:
        total_searches = sum(len(terms) for terms in query_plan.values())
        if total_searches == 0:
            messagebox.showerror(
                "Sin búsquedas",
                "Agregá al menos un término al supermercado que quieras probar.",
                parent=self.root,
            )
            return
        if total_searches > MAX_SEARCHES_PER_RUN:
            messagebox.showerror(
                "Demasiadas búsquedas",
                f"El máximo es {MAX_SEARCHES_PER_RUN} por ejecución. "
                "Probá un supermercado por vez o quitá términos.",
                parent=self.root,
            )
            return

        try:
            max_per_search = int(self.limit_var.get())
            delay_seconds = float(self.delay_var.get())
        except ValueError:
            messagebox.showerror(
                "Valores inválidos",
                "El máximo por búsqueda debe ser entero y la pausa debe ser numérica.",
                parent=self.root,
            )
            return
        if not 1 <= max_per_search <= MAX_PRODUCTS_PER_SEARCH:
            messagebox.showerror(
                "Máximo inválido",
                f"Usá un valor entre 1 y {MAX_PRODUCTS_PER_SEARCH}.",
                parent=self.root,
            )
            return
        if not math.isfinite(delay_seconds) or delay_seconds < MIN_DELAY_SECONDS:
            messagebox.showerror(
                "Pausa inválida",
                f"La pausa debe ser de al menos {MIN_DELAY_SECONDS:g} segundo.",
                parent=self.root,
            )
            return

        timestamp = datetime.now().strftime("%Y%m%dT%H%M%S%f")
        output_path = TEST_OUTPUT_DIR / f"catalog_test_gui_{timestamp}.json"
        self.current_output_path = output_path
        self.running = True
        self.progress.configure(maximum=total_searches, value=0)
        self.status_var.set(f"Ejecutando {total_searches} búsquedas...")
        self._set_running_state()

        def report_progress(completed: int, total: int, result: dict) -> None:
            self.events.put(("progress", completed, total, result))

        def worker() -> None:
            try:
                payload = asyncio.run(
                    collect_test_catalog_by_supermarket(
                        query_plan,
                        max_per_search=max_per_search,
                        delay_seconds=delay_seconds,
                        output_path=output_path,
                        adapters=self.adapters,
                        on_progress=report_progress,
                    )
                )
            except Exception as exc:
                self.events.put(("error", str(exc)))
            else:
                self.events.put(("done", payload))

        threading.Thread(target=worker, daemon=True).start()

    def _set_running_state(self) -> None:
        state = tk.DISABLED if self.running else tk.NORMAL
        self.run_selected_button.configure(state=state)
        self.run_all_button.configure(state=state)
        self.add_button.configure(state=state)
        self.remove_button.configure(state=state)

    def _append_result(self, result: dict) -> None:
        self.results.configure(state=tk.NORMAL)
        self.results.insert(
            tk.END,
            (
                f"{result['supermarket_name']} | {result['query']} | "
                f"{result['status']} | {result['items_found']} productos\n"
                f"{result['search_url']}\n"
            ),
        )
        if result["error"]:
            self.results.insert(tk.END, f"Error: {result['error']}\n")
        self.results.insert(tk.END, "\n")
        self.results.see(tk.END)
        self.results.configure(state=tk.DISABLED)

    def _poll_events(self) -> None:
        try:
            while True:
                event = self.events.get_nowait()
                if event[0] == "progress":
                    _, completed, total, result = event
                    self.progress.configure(maximum=total, value=completed)
                    self.status_var.set(f"Ejecutando {completed}/{total} búsquedas...")
                    self._append_result(result)
                elif event[0] == "done":
                    payload = event[1]
                    self.running = False
                    self._set_running_state()
                    counts = {}
                    for result in payload["results"]:
                        counts[result["status"]] = counts.get(result["status"], 0) + 1
                    summary = ", ".join(
                        f"{count} {status}" for status, count in sorted(counts.items())
                    )
                    self.status_var.set(
                        f"Prueba finalizada: {summary}. Archivo: {self.current_output_path}"
                    )
                    messagebox.showinfo(
                        "Prueba finalizada",
                        f"Resultados: {summary}\nGuardados en:\n{self.current_output_path}",
                        parent=self.root,
                    )
                elif event[0] == "error":
                    self.running = False
                    self._set_running_state()
                    self.status_var.set("La ejecución no pudo completarse.")
                    messagebox.showerror("Error en la prueba", event[1], parent=self.root)
        except queue.Empty:
            pass
        self.root.after(100, self._poll_events)

    def _on_close(self) -> None:
        if self.running:
            messagebox.showinfo(
                "Ejecución en curso",
                "Esperá a que termine la prueba antes de cerrar esta ventana.",
                parent=self.root,
            )
            return
        self.root.destroy()


def main() -> None:
    root = tk.Tk()
    try:
        TestRunnerApp(root)
    except (OSError, ValueError) as exc:
        messagebox.showerror("No se pudo abrir el control", str(exc), parent=root)
        root.destroy()
        return
    root.mainloop()


if __name__ == "__main__":
    main()

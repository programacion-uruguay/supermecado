import asyncio
import queue
import subprocess
import threading
import webbrowser
import tkinter as tk
from datetime import datetime
from pathlib import Path
from tkinter import messagebox, scrolledtext, ttk

from .db import (
    get_connection,
    get_latest_resumable_session,
    init_db,
    list_scrape_issues,
    list_scrape_sessions,
    mark_session_uploaded,
)
from .export_static import export_catalog
from .registry import get_adapters
from .run import DEFAULT_QUERIES, scrape_once

ROOT_DIR = Path(__file__).resolve().parent.parent
WEB_DIR = ROOT_DIR / "web"

STATUS_LABELS = {
    "running": "En curso",
    "paused": "Pausada (reanudable)",
    "interrupted": "Cortada (reanudable)",
    "completed": "Completa",
    "error": "Error",
}

UPLOAD_LABELS = {
    0: "No",
    1: "Sí (subido)",
    2: "Sin cambios",
}


def _fmt_dt(iso_str: str | None) -> str:
    if not iso_str:
        return "-"
    try:
        dt = datetime.fromisoformat(iso_str.replace("Z", "+00:00"))
        return dt.astimezone().strftime("%d/%m/%Y %H:%M")
    except Exception:
        return iso_str[:16]


class ScraperApp:
    def __init__(self, root: tk.Tk) -> None:
        self.root = root
        self.root.title("Precios Montevideo — Scraper y Publicación")
        self.root.geometry("980x700")
        self.root.minsize(860, 620)

        try:
            ttk.Style().theme_use("vista")
        except Exception:
            pass

        init_db()
        self.adapters = get_adapters()
        self.msg_queue: queue.Queue[tuple[str, object]] = queue.Queue()
        self.stop_event: threading.Event | None = None
        self.worker_thread: threading.Thread | None = None
        self.is_busy = False
        self.pending_session: dict | None = None
        self.current_session_id: int | None = None
        self.issue_rows: dict[str, dict] = {}
        self.selected_issue: dict | None = None

        self.auto_upload_var = tk.BooleanVar(value=True)
        self.store_vars: dict[str, tk.BooleanVar] = {
            slug: tk.BooleanVar(value=True) for slug in self.adapters
        }

        self._build_ui()
        self._refresh_state()
        self.root.protocol("WM_DELETE_WINDOW", self._on_close)
        self.root.after(150, self._poll_queue)

    def _build_ui(self) -> None:
        main = ttk.Frame(self.root, padding=12)
        main.pack(fill=tk.BOTH, expand=True)

        # Header
        header = ttk.Frame(main)
        header.pack(fill=tk.X, pady=(0, 8))
        ttk.Label(
            header,
            text="Precios Montevideo — Gestor de Scraping",
            font=("Segoe UI", 14, "bold"),
        ).pack(side=tk.LEFT)
        self.db_stats_var = tk.StringVar(value="")
        ttk.Label(header, textvariable=self.db_stats_var, foreground="#475569").pack(
            side=tk.RIGHT
        )

        # Resume banner
        self.resume_frame = ttk.LabelFrame(main, text="Sesión pendiente detectada", padding=8)
        self.resume_var = tk.StringVar(value="")
        ttk.Label(
            self.resume_frame,
            textvariable=self.resume_var,
            foreground="#b45309",
            font=("Segoe UI", 9, "bold"),
        ).pack(side=tk.LEFT, fill=tk.X, expand=True)
        self.btn_resume = ttk.Button(
            self.resume_frame,
            text="▶ Continuar donde se cortó",
            command=self._start_resume,
        )
        self.btn_resume.pack(side=tk.RIGHT, padx=(8, 0))

        # Action bar
        controls = ttk.LabelFrame(main, text="Acciones", padding=10)
        controls.pack(fill=tk.X, pady=(0, 8))

        btn_row = ttk.Frame(controls)
        btn_row.pack(fill=tk.X)

        self.btn_start = ttk.Button(
            btn_row,
            text="▶ Iniciar nuevo scraping",
            command=self._start_new,
        )
        self.btn_start.pack(side=tk.LEFT, padx=(0, 6))

        self.btn_pause = ttk.Button(
            btn_row,
            text="⏸ Pausar y guardar avance",
            command=self._pause_scraping,
            state=tk.DISABLED,
        )
        self.btn_pause.pack(side=tk.LEFT, padx=(0, 6))

        self.btn_upload = ttk.Button(
            btn_row,
            text="☁ Subir a la página web",
            command=self._upload_only,
        )
        self.btn_upload.pack(side=tk.LEFT, padx=(0, 12))

        ttk.Checkbutton(
            btn_row,
            text="Subir automáticamente a la página al finalizar",
            variable=self.auto_upload_var,
        ).pack(side=tk.LEFT)

        # Store filter collapsible/compact
        stores_frame = ttk.LabelFrame(main, text="Supermercados incluidos", padding=8)
        stores_frame.pack(fill=tk.X, pady=(0, 8))

        toggle_row = ttk.Frame(stores_frame)
        toggle_row.pack(fill=tk.X, pady=(0, 4))
        ttk.Button(
            toggle_row, text="Seleccionar todos", command=lambda: self._set_all_stores(True)
        ).pack(side=tk.LEFT, padx=(0, 6))
        ttk.Button(
            toggle_row, text="Ninguno", command=lambda: self._set_all_stores(False)
        ).pack(side=tk.LEFT)

        grid = ttk.Frame(stores_frame)
        grid.pack(fill=tk.X)
        for idx, (slug, adapter) in enumerate(self.adapters.items()):
            r, c = divmod(idx, 6)
            ttk.Checkbutton(
                grid,
                text=adapter.name,
                variable=self.store_vars[slug],
            ).grid(row=r, column=c, sticky=tk.W, padx=6, pady=2)

        # Progress
        prog_frame = ttk.LabelFrame(main, text="Progreso actual", padding=10)
        prog_frame.pack(fill=tk.X, pady=(0, 8))

        self.progress_var = tk.DoubleVar(value=0.0)
        self.progress_bar = ttk.Progressbar(
            prog_frame, variable=self.progress_var, maximum=100.0
        )
        self.progress_bar.pack(fill=tk.X, pady=(0, 6))

        info_row = ttk.Frame(prog_frame)
        info_row.pack(fill=tk.X)
        self.status_var = tk.StringVar(value="Listo para ejecutar.")
        ttk.Label(info_row, textvariable=self.status_var).pack(side=tk.LEFT)

        self.counter_var = tk.StringVar(value="Bajados: 0 productos | Tareas: 0/0")
        ttk.Label(
            info_row,
            textvariable=self.counter_var,
            font=("Segoe UI", 9, "bold"),
        ).pack(side=tk.RIGHT)

        # Notebook: History + Log
        notebook = ttk.Notebook(main)
        notebook.pack(fill=tk.BOTH, expand=True)

        # Tab 1: History
        hist_tab = ttk.Frame(notebook, padding=6)
        notebook.add(hist_tab, text="Historial de descargas")

        cols = ("id", "inicio", "estado", "avance", "bajados", "errores", "subido")
        self.tree = ttk.Treeview(hist_tab, columns=cols, show="headings", height=9)
        self.tree.heading("id", text="#")
        self.tree.heading("inicio", text="Fecha / Hora")
        self.tree.heading("estado", text="Estado")
        self.tree.heading("avance", text="Tareas")
        self.tree.heading("bajados", text="Productos bajados")
        self.tree.heading("errores", text="Errores")
        self.tree.heading("subido", text="Subido a web")

        self.tree.column("id", width=45, anchor=tk.CENTER)
        self.tree.column("inicio", width=135, anchor=tk.CENTER)
        self.tree.column("estado", width=150, anchor=tk.CENTER)
        self.tree.column("avance", width=95, anchor=tk.CENTER)
        self.tree.column("bajados", width=130, anchor=tk.E)
        self.tree.column("errores", width=70, anchor=tk.CENTER)
        self.tree.column("subido", width=220, anchor=tk.W)

        tree_scroll = ttk.Scrollbar(hist_tab, orient=tk.VERTICAL, command=self.tree.yview)
        self.tree.configure(yscrollcommand=tree_scroll.set)
        self.tree.pack(side=tk.LEFT, fill=tk.BOTH, expand=True)
        tree_scroll.pack(side=tk.RIGHT, fill=tk.Y)

        # Tab 2: Live Log
        log_tab = ttk.Frame(notebook, padding=6)
        notebook.add(log_tab, text="Registro en vivo")

        self.log_text = scrolledtext.ScrolledText(
            log_tab, height=10, state=tk.DISABLED, font=("Consolas", 9)
        )
        self.log_text.pack(fill=tk.BOTH, expand=True)

        issues_tab = ttk.Frame(notebook, padding=6)
        notebook.add(issues_tab, text="Fallos / sin resultados")
        ttk.Label(
            issues_tab,
            text="Seleccioná una búsqueda para ver el enlace, corregir el término y reintentar.",
        ).pack(anchor=tk.W, pady=(0, 6))

        issue_cols = ("fecha", "supermercado", "estado", "busqueda", "productos")
        self.issue_tree = ttk.Treeview(
            issues_tab, columns=issue_cols, show="headings", height=7
        )
        self.issue_tree.heading("fecha", text="Fecha / Hora")
        self.issue_tree.heading("supermercado", text="Supermercado")
        self.issue_tree.heading("estado", text="Resultado")
        self.issue_tree.heading("busqueda", text="Búsqueda")
        self.issue_tree.heading("productos", text="Productos")
        self.issue_tree.column("fecha", width=135, anchor=tk.CENTER)
        self.issue_tree.column("supermercado", width=120)
        self.issue_tree.column("estado", width=125)
        self.issue_tree.column("busqueda", width=300)
        self.issue_tree.column("productos", width=75, anchor=tk.CENTER)
        issue_scroll = ttk.Scrollbar(
            issues_tab, orient=tk.VERTICAL, command=self.issue_tree.yview
        )
        self.issue_tree.configure(yscrollcommand=issue_scroll.set)
        self.issue_tree.bind("<<TreeviewSelect>>", self._on_issue_selected)

        issue_details = ttk.Frame(issues_tab)
        ttk.Label(issue_details, text="Enlace de búsqueda:").grid(
            row=0, column=0, sticky=tk.W, pady=3
        )
        self.issue_url_var = tk.StringVar(value="")
        ttk.Entry(
            issue_details,
            textvariable=self.issue_url_var,
            state="readonly",
        ).grid(row=0, column=1, sticky=tk.EW, padx=6, pady=3)
        self.btn_open_issue_url = ttk.Button(
            issue_details,
            text="Abrir enlace",
            command=self._open_issue_url,
            state=tk.DISABLED,
        )
        self.btn_open_issue_url.grid(row=0, column=2, pady=3)

        ttk.Label(issue_details, text="Corregir término:").grid(
            row=1, column=0, sticky=tk.W, pady=3
        )
        self.issue_query_var = tk.StringVar(value="")
        ttk.Entry(issue_details, textvariable=self.issue_query_var).grid(
            row=1, column=1, sticky=tk.EW, padx=6, pady=3
        )
        self.issue_query_var.trace_add("write", self._update_issue_url)
        self.btn_retry_issue = ttk.Button(
            issue_details,
            text="Reintentar búsqueda",
            command=self._retry_issue,
            state=tk.DISABLED,
        )
        self.btn_retry_issue.grid(row=1, column=2, pady=3)
        self.issue_error_var = tk.StringVar(value="")
        ttk.Label(
            issue_details,
            textvariable=self.issue_error_var,
            wraplength=900,
            foreground="#9a3412",
        ).grid(row=2, column=0, columnspan=3, sticky=tk.W, pady=(3, 0))
        issue_details.columnconfigure(1, weight=1)
        issue_details.pack(fill=tk.X, side=tk.BOTTOM, pady=(8, 0))
        self.issue_tree.pack(side=tk.LEFT, fill=tk.BOTH, expand=True)
        issue_scroll.pack(side=tk.RIGHT, fill=tk.Y)

    def _set_all_stores(self, val: bool) -> None:
        for var in self.store_vars.values():
            var.set(val)

    def _append_log(self, text: str) -> None:
        stamp = datetime.now().strftime("%H:%M:%S")
        self.log_text.configure(state=tk.NORMAL)
        self.log_text.insert(tk.END, f"[{stamp}] {text}\n")
        self.log_text.see(tk.END)
        self.log_text.configure(state=tk.DISABLED)

    def _issue_key(self, issue: dict) -> tuple[int, str, str]:
        return (
            int(issue["session_id"]),
            issue["supermarket_slug"],
            issue["query"],
        )

    def _refresh_issues(self, conn) -> None:
        selected_key = self._issue_key(self.selected_issue) if self.selected_issue else None
        self.issue_rows.clear()
        for item in self.issue_tree.get_children():
            self.issue_tree.delete(item)

        selected_iid = None
        for issue in list_scrape_issues(conn):
            adapter = self.adapters.get(issue["supermarket_slug"])
            if not issue["search_url"] and adapter:
                issue["search_url"] = adapter.build_search_url(issue["query"], limit=15)
            status = "Sin resultados" if issue["status"] == "no_results" else "Error"
            iid = self.issue_tree.insert(
                "",
                tk.END,
                values=(
                    _fmt_dt(issue["completed_at"]),
                    adapter.name if adapter else issue["supermarket_slug"],
                    status,
                    issue["query"],
                    issue["items_found"],
                ),
            )
            self.issue_rows[iid] = issue
            if selected_key == self._issue_key(issue):
                selected_iid = iid

        if selected_iid is None and self.issue_rows:
            selected_iid = next(iter(self.issue_rows))
        if selected_iid is not None:
            self.issue_tree.selection_set(selected_iid)
            self._show_issue(self.issue_rows[selected_iid])
        else:
            self.selected_issue = None
            self.issue_query_var.set("")
            self.issue_url_var.set("")
            self.issue_error_var.set("")
            self._set_issue_controls()

    def _on_issue_selected(self, _event=None) -> None:
        selection = self.issue_tree.selection()
        if selection:
            issue = self.issue_rows.get(selection[0])
            if issue:
                self._show_issue(issue)

    def _show_issue(self, issue: dict) -> None:
        same_issue = (
            self.selected_issue is not None
            and self._issue_key(self.selected_issue) == self._issue_key(issue)
        )
        self.selected_issue = issue
        if not same_issue:
            self.issue_query_var.set(issue["query"])
        self.issue_error_var.set(issue["error_message"] or "")
        self._update_issue_url()
        self._set_issue_controls()

    def _update_issue_url(self, *_args) -> None:
        issue = self.selected_issue
        query = self.issue_query_var.get().strip()
        if not issue or not query:
            self.issue_url_var.set("")
            self._set_issue_controls()
            return

        if query == issue["query"] and issue["search_url"]:
            url = issue["search_url"]
        else:
            adapter = self.adapters.get(issue["supermarket_slug"])
            url = adapter.build_search_url(query, limit=15) if adapter else ""
        self.issue_url_var.set(url)
        self._set_issue_controls()

    def _set_issue_controls(self) -> None:
        has_issue = self.selected_issue is not None
        self.btn_open_issue_url.configure(
            state=tk.NORMAL if has_issue and self.issue_url_var.get() else tk.DISABLED
        )
        self.btn_retry_issue.configure(
            state=tk.NORMAL
            if has_issue and self.issue_query_var.get().strip() and not self.is_busy
            else tk.DISABLED
        )

    def _open_issue_url(self) -> None:
        url = self.issue_url_var.get()
        if url and not webbrowser.open(url):
            messagebox.showerror("No se pudo abrir", f"No se pudo abrir el enlace:\n{url}")

    def _retry_issue(self) -> None:
        if not self.selected_issue:
            return
        query = self.issue_query_var.get().strip()
        if not query:
            messagebox.showwarning("Búsqueda vacía", "Ingresá un término para reintentar.")
            return
        self._launch_scrape(
            session_id=None,
            supermarkets=[self.selected_issue["supermarket_slug"]],
            queries=[query],
        )

    def _refresh_state(self) -> None:
        conn = get_connection()
        try:
            offers_count = conn.execute("SELECT COUNT(*) FROM offers").fetchone()[0]
            products_count = conn.execute("SELECT COUNT(*) FROM products").fetchone()[0]
            self.db_stats_var.set(
                f"Base de datos: {products_count:,} productos · {offers_count:,} ofertas".replace(",", ".")
            )

            self.pending_session = get_latest_resumable_session(conn)
            if self.pending_session and not self.is_busy:
                s = self.pending_session
                self.resume_var.set(
                    f"Sesión #{s['id']} ({_fmt_dt(s['started_at'])}): "
                    f"{s['completed_tasks']}/{s['total_tasks']} tareas · "
                    f"{s['items_downloaded']} productos bajados"
                )
                self.resume_frame.pack(fill=tk.X, pady=(0, 8), before=self.root.nametowidget(self.btn_start.winfo_parent()).master)
            else:
                self.resume_frame.pack_forget()

            for item in self.tree.get_children():
                self.tree.delete(item)
            for row in list_scrape_sessions(conn, limit=50):
                st = STATUS_LABELS.get(row["status"], row["status"])
                avance = f"{row['completed_tasks']}/{row['total_tasks']}"
                up = UPLOAD_LABELS.get(row["uploaded"], str(row["uploaded"]))
                if row.get("upload_message"):
                    up = f"{up} — {row['upload_message']}"
                self.tree.insert(
                    "",
                    tk.END,
                    values=(
                        row["id"],
                        _fmt_dt(row["started_at"]),
                        st,
                        avance,
                        f"{row['items_downloaded']:,}".replace(",", "."),
                        row["error_count"],
                        up,
                    ),
                )
            self._refresh_issues(conn)
        finally:
            conn.close()

    def _set_busy(self, busy: bool) -> None:
        self.is_busy = busy
        state_idle = tk.DISABLED if busy else tk.NORMAL
        state_run = tk.NORMAL if busy else tk.DISABLED
        self.btn_start.configure(state=state_idle)
        self.btn_resume.configure(state=state_idle)
        self.btn_upload.configure(state=state_idle)
        self.btn_pause.configure(state=state_run)
        self._set_issue_controls()

    def _start_new(self) -> None:
        selected = [slug for slug, var in self.store_vars.items() if var.get()]
        if not selected:
            messagebox.showwarning("Sin supermercados", "Seleccioná al menos un supermercado.")
            return
        self._launch_scrape(session_id=None, supermarkets=selected, queries=list(DEFAULT_QUERIES))

    def _start_resume(self) -> None:
        if not self.pending_session:
            return
        s = self.pending_session
        stores = [slug for slug in s.get("supermarkets", []) if slug in self.adapters]
        queries = s.get("queries") or list(DEFAULT_QUERIES)
        self.progress_var.set(
            (s["completed_tasks"] / max(1, s["total_tasks"])) * 100.0
        )
        self.counter_var.set(
            f"Bajados: {s['items_downloaded']} productos | Tareas: {s['completed_tasks']}/{s['total_tasks']}"
        )
        self._launch_scrape(session_id=s["id"], supermarkets=stores, queries=queries)

    def _launch_scrape(
        self, session_id: int | None, supermarkets: list[str], queries: list[str]
    ) -> None:
        self._set_busy(True)
        self.stop_event = threading.Event()
        auto_upload = self.auto_upload_var.get()
        action_txt = f"Reanudando sesión #{session_id}" if session_id else "Iniciando nuevo scraping"
        self.status_var.set(action_txt + "...")
        self._append_log(f"{action_txt} ({len(supermarkets)} supermercados, {len(queries)} búsquedas).")
        self._refresh_state()

        def worker() -> None:
            def on_progress(info: dict) -> None:
                self.current_session_id = info["session_id"]
                self.msg_queue.put(("progress", info))

            try:
                result = asyncio.run(
                    scrape_once(
                        queries=queries,
                        supermarkets=supermarkets,
                        session_id=session_id,
                        stop_event=self.stop_event,
                        on_progress=on_progress,
                    )
                )
                self.msg_queue.put(("scrape_done", (result, auto_upload)))
            except Exception as exc:
                self.msg_queue.put(("error", f"Error en scraping: {exc}"))

        self.worker_thread = threading.Thread(target=worker, daemon=True)
        self.worker_thread.start()

    def _pause_scraping(self) -> None:
        if self.stop_event:
            self.stop_event.set()
            self.status_var.set("Pausando al terminar la búsqueda actual...")
            self._append_log("Pausa solicitada. Guardando avance...")
            self.btn_pause.configure(state=tk.DISABLED)

    def _upload_only(self) -> None:
        self._set_busy(True)
        self.status_var.set("Exportando catálogo y subiendo a la web...")
        self._append_log("Iniciando exportación y subida a GitHub Pages...")

        def worker() -> None:
            ok, msg, code = self._publish_to_web()
            self.msg_queue.put(("upload_done", (None, ok, msg, code)))

        self.worker_thread = threading.Thread(target=worker, daemon=True)
        self.worker_thread.start()

    def _publish_to_web(self) -> tuple[bool, str, int]:
        try:
            self.msg_queue.put(("log", "Exportando web/public/data/catalog.json..."))
            exported = export_catalog()
            self.msg_queue.put(("log", f"Catálogo exportado ({exported} productos)."))

            self.msg_queue.put(("log", "Compilando web (npm run build)..."))
            build = subprocess.run(
                ["npm.cmd", "run", "build"],
                cwd=str(WEB_DIR),
                capture_output=True,
                text=True,
            )
            if build.returncode != 0:
                err = (build.stderr or build.stdout or "Error en npm run build").strip()
                return False, f"Error build web: {err[:200]}", 0

            subprocess.run(
                ["git", "add", "web/public/data/catalog.json"],
                cwd=str(ROOT_DIR),
                check=True,
                capture_output=True,
                text=True,
            )
            diff = subprocess.run(
                ["git", "diff", "--cached", "--quiet"],
                cwd=str(ROOT_DIR),
            )
            if diff.returncode == 0:
                return True, "Sin cambios nuevos para subir", 2

            commit_msg = f"Actualizacion automatica de precios {datetime.now().strftime('%d/%m/%Y %H:%M')}"
            commit = subprocess.run(
                ["git", "commit", "-m", commit_msg],
                cwd=str(ROOT_DIR),
                capture_output=True,
                text=True,
            )
            if commit.returncode != 0:
                err = (commit.stderr or commit.stdout or "Error git commit").strip()
                return False, f"Error git commit: {err[:200]}", 0

            self.msg_queue.put(("log", "Subiendo cambios a GitHub (git push origin main)..."))
            push = subprocess.run(
                ["git", "push", "origin", "main"],
                cwd=str(ROOT_DIR),
                capture_output=True,
                text=True,
            )
            if push.returncode != 0:
                err = (push.stderr or push.stdout or "Error git push").strip()
                return False, f"Error git push: {err[:200]}", 0

            return True, f"Publicado ({datetime.now().strftime('%H:%M')})", 1
        except Exception as exc:
            return False, str(exc)[:200], 0

    def _poll_queue(self) -> None:
        while not self.msg_queue.empty():
            kind, payload = self.msg_queue.get_nowait()
            if kind == "log":
                self._append_log(str(payload))
            elif kind == "progress":
                info = payload  # type: ignore[assignment]
                pct = (info["completed_tasks"] / max(1, info["total_tasks"])) * 100.0
                self.progress_var.set(pct)
                self.status_var.set(f"[{info['slug']}] Buscando '{info['query']}'...")
                self.counter_var.set(
                    f"Bajados: {info['items_downloaded']} productos | "
                    f"Tareas: {info['completed_tasks']}/{info['total_tasks']}"
                )
                if info["status"] == "ok":
                    self._append_log(
                        f"[{info['slug']}] '{info['query']}' -> {info['items_found']} productos"
                    )
                elif info["status"] == "no_results":
                    self._append_log(
                        f"[{info['slug']}] '{info['query']}' -> sin resultados. "
                        f"Enlace: {info['search_url']}"
                    )
                else:
                    self._append_log(
                        f"[{info['slug']}] '{info['query']}' -> ERROR: {info['error']} "
                        f"Enlace: {info['search_url']}"
                    )
                self._refresh_state()
            elif kind == "scrape_done":
                result, auto_upload = payload  # type: ignore[misc]
                sid = result["session_id"]
                if result["status"] == "paused":
                    self.status_var.set(
                        f"Sesión #{sid} pausada. Podés continuarla cuando quieras."
                    )
                    self._append_log(
                        f"Sesión #{sid} pausada en {result['completed_tasks']}/{result['total_tasks']} tareas "
                        f"({result['items_downloaded']} productos bajados)."
                    )
                    self._set_busy(False)
                    self._refresh_state()
                else:
                    self.status_var.set(
                        f"Scraping completo: {result['items_downloaded']} productos bajados."
                    )
                    self._append_log(
                        f"Sesión #{sid} completada ({result['items_downloaded']} productos bajados)."
                    )
                    if auto_upload:
                        self.status_var.set("Scraping completo. Subiendo a la página web...")
                        threading.Thread(
                            target=lambda: self.msg_queue.put(
                                ("upload_done", (sid, *self._publish_to_web()))
                            ),
                            daemon=True,
                        ).start()
                    else:
                        self._set_busy(False)
                        self._refresh_state()
            elif kind == "upload_done":
                sid, ok, msg, code = payload  # type: ignore[misc]
                if sid is not None:
                    conn = get_connection()
                    try:
                        mark_session_uploaded(conn, sid, code if ok else 0, msg)
                    finally:
                        conn.close()
                self._append_log(f"Subida a web: {msg}")
                self.status_var.set(msg if ok else f"Error al subir: {msg}")
                self._set_busy(False)
                self._refresh_state()
            elif kind == "error":
                self._append_log(str(payload))
                self.status_var.set(str(payload))
                self._set_busy(False)
                self._refresh_state()

        self.root.after(150, self._poll_queue)

    def _on_close(self) -> None:
        if self.is_busy and self.stop_event:
            if not messagebox.askyesno(
                "Scraping en curso",
                "Hay una ejecución en curso. ¿Querés pausar, guardar el avance y salir?",
            ):
                return
            self.stop_event.set()
            if self.worker_thread and self.worker_thread.is_alive():
                self.worker_thread.join(timeout=4.0)
        self.root.destroy()


def main() -> None:
    root = tk.Tk()
    ScraperApp(root)
    root.mainloop()


if __name__ == "__main__":
    main()

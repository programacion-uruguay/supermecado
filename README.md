# Precios Montevideo

Software de autoalimentación de precios de supermercados de Montevideo (Python + Playwright/VTEX API + SQLite) y página web comparadora en JavaScript (React + Vite).

## Supermercados incluidos
- **Tienda Inglesa** (adaptador Playwright)
- **Disco / Devoto / Géant / Tata** (adaptador VTEX API)
- **Frog / El Dorado** (adaptador Playwright)

## Estructura del proyecto
- `scraper/`: Motor de recolección de precios, adaptadores por supermercado, normalización por EAN/nombre y base SQLite (`data/precios.db`).
- `api/`: API REST en FastAPI para consultar productos, comparativas y disparar actualizaciones.
- `web/`: Aplicación web en JavaScript (React + Vite) con buscador, filtros, alertas, historial de precios, estado del scraper y comparador de compras.

## Cómo ejecutarlo localmente

### Aplicación de scraping para Windows
Abrí `Abrir_App_Scraping.bat`. En el primer inicio prepara el entorno virtual, instala las dependencias y configura Chromium para Playwright. Los lanzadores `arrancar.bat` y `actualizar_y_subir.bat` hacen la misma preparación automáticamente.

La pestaña **Fallos / sin resultados** muestra el enlace y el término de cada búsqueda que no funcionó o no encontró productos. Desde ahí podés abrir el enlace, corregir el término y reintentar solo ese supermercado.

Para administrar búsquedas de prueba separadas por supermercado, abrí `Abrir_Control_Pruebas.bat`. La lista empieza vacía: agregá o quitá términos para cada tienda, y luego probá solo la seleccionada o todas las que tengan búsquedas guardadas. La configuración queda en `data/test_queries_by_supermarket.json`; esta herramienta no modifica el catálogo ni la configuración del scraper habitual.

### 1. Instalar dependencias de Python
```bash
python -m venv .venv
.venv\Scripts\activate
pip install -r requirements.txt
playwright install chromium
```

### 2. Cargar datos iniciales o ejecutar el scraper
Para probar al instante con datos de ejemplo de Montevideo:
```bash
python -m scraper.run --demo
```

Para extraer precios reales desde las webs:
```bash
python -m scraper.run --queries "yerba canarias" "leche conaprole" "arroz saman"
```

Para probar una búsqueda en todos los supermercados sin tocar la base ni el catálogo habituales:
```bash
python -m scraper.run_catalog_test --queries pistachos
```
Este ejecutor separado consulta en serie, espera 2 segundos entre búsquedas y guarda un JSON en `data/test_runs/`. Acepta hasta 5 términos globales y 50 resultados por supermercado/término; procesa los resultados cargados por cada página, pero no avanza automáticamente por páginas siguientes.

Para ejecutar los términos guardados individualmente para cada supermercado:
```bash
python -m scraper.run_catalog_test --config
```
Se permiten hasta 20 términos por tienda guardados y 80 búsquedas por ejecución, con al menos 1 segundo de pausa entre búsquedas. El control gráfico usa por defecto una pausa de 2 segundos y permite probar una tienda a la vez si la configuración supera el tope de búsquedas total.

Para dejar el software **autoalimentándose cada 6 horas**:
```bash
python -m scraper.run --schedule 6
```

### 3. Levantar la API en Python
```bash
uvicorn api.main:app --reload --port 8000
```

### 4. Levantar la página web en JavaScript
En otra terminal:
```bash
cd web
npm install
npm run dev
```
Abrí `http://localhost:5173` en tu navegador.

La web permite guardar alertas de precio y listas de compras en el navegador. Las notificaciones son opcionales y se revisan mientras la aplicación está abierta. El historial y el estado por supermercado se publican junto al catálogo en cada exportación del scraper. En el ticket, la estrategia de dos supermercados muestra por separado los artículos que no están disponibles en esa pareja.

## Subir a GitHub
```bash
git init
git add .
git commit -m "Inicial: scraper Python + API FastAPI + web comparadora JS"
git branch -M main
git remote add origin https://github.com/TU_USUARIO/precios-montevideo.git
git push -u origin main
```

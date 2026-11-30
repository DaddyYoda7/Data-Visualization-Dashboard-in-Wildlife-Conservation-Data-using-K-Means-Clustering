# BioCluster UI Design System & Tropical Wildlife Palette

**Stitch Project:** `Wildlife Conservation K-Means Dashboard` (`projects/12259143484915186554`)  
**Stitch Design System:** `Tropical Wildlife Rainforest Palette` (`assets/16871236130450961618`)

---

## 1. Tropical Wildlife Color Palette

Derived from tropical rainforest biodiversity photography (poison dart frog, moss-covered bamboo, sunlit canopy, and natural linen):

| Token | Name | Hex | Role in Interface |
|---|---|---|---|
| `--color-jaffa` | **Jaffa** | `#EA8C42` | Primary CTA buttons (`LAUNCH CONSOLE`, `EXPLORE CONSERVATION CLUSTERS`, `Apply k=5`), active sidebar item, critical hotspot accents, focus rings |
| `--color-olivine` | **Olivine** | `#A3BD7A` | Secondary accent, healthy habitat strongholds (`C0`), positive Silhouette/integrity badges, active indicator dots |
| `--color-yellow-metal` | **Yellow Metal** | `#6C6139` | Earthy bark/moss containers, secondary borders, migratory corridor highlights, subtle surface warmth |
| `--color-satin-linen` | **Satin Linen** | `#E9E9D7` | Editorial light showcase band on Landing Page, high-contrast primary typography on dark surfaces |
| `--color-deep-canopy` | **Deep Canopy** | `#181C12` | Primary dark telemetry canvas (`#0D110A` / `#181C12` / `#1E2417` card surfaces) for low-glare analytical work |

### K-Means 5-Cluster Ecological Visualization Palette
- **Cluster 0 (Core Stronghold):** `#A3BD7A` *(Olivine)*
- **Cluster 1 (Migratory Corridor):** `#4EA89B` *(Rainforest Lagoon Teal)*
- **Cluster 2 (Critical Poaching & Fragmentation):** `#EA8C42` / `#E05A47` *(Jaffa / Dart-Frog Coral)*
- **Cluster 3 (Anthropogenic Buffer / Moderate Pressure):** `#C4A45A` *(Warm Yellow Metal)*
- **Cluster 4 (Remote High Alpine / Refuge):** `#8B9E70` *(Lichen Moss)*

---

## 2. Generated Screens, Toolbars & Interactions

1. **Landing Page — Tropical Wildlife Observatory**  
   - Preview: [landing_tropical.png](file:///c:/Users/ASUS/Desktop/Wildlife%20coservation/docs/design/landing_tropical.png) | HTML: [landing_tropical.html](file:///c:/Users/ASUS/Desktop/Wildlife%20coservation/docs/design/landing_tropical.html)
   - **Hero & Navigation Toolbar:** Translucent canopy-glass topbar (`Observatory`, `Ecosystems`, `Clustering Studio`, `Anomaly Map`, `Methodology`, `EN / Global`, Jaffa `LAUNCH CONSOLE` CTA) over macro tropical wildlife photography.
   - **Biome Telemetry Grid (`#E9E9D7` Satin Linen):** Interactive species cluster cards (Poison Dart Frog, Bengal Tiger, Scarlet Macaw, Canopy Sloth & Habitat) with threat progress bars and cluster pills.
   - **Pipeline Strip (`#181C12` Deep Canopy):** 3-stage architecture preview (`Polars + DuckDB` → `Scikit-learn k-Sweep` → `WebGL Deck.gl`) and interactive color token strip.

2. **Overview Dashboard — BioCluster Telemetry Console**  
   - Preview: [dashboard_tropical.png](file:///c:/Users/ASUS/Desktop/Wildlife%20coservation/docs/design/dashboard_tropical.png) | HTML: [dashboard_tropical.html](file:///c:/Users/ASUS/Desktop/Wildlife%20coservation/docs/design/dashboard_tropical.html)
   - **Toolbars:** Persistent left navigation rail, sticky top cross-filter toolbar (Dataset, K-Means `k=5`, Region, Taxon, IUCN Status, Habitat, Epoch, DuckDB latency pill, Safe Coordinate Fuzzing `±0.05°` toggle, Export Report CTA), floating left Map interaction toolbar (Pan, Lasso, Box Select, Zoom, Reset), and top-right WebGL layer switcher (`Scatter`, `Hexbin`, `Migration Arcs`, `PA/KBA Reserves`).
   - **Interactive Visualizations:** WebGL geospatial hotspot map with encounter telemetry tooltip, 2D UMAP Feature Manifold scatter, 5-axis Cluster Morphometry & Risk Radar, virtualized Anomaly Outlier Queue, and Cluster Incident Dossier action panel.

3. **Clustering Studio & Data Pipeline Workbench**  
   - Preview: [clustering_studio_tropical.png](file:///c:/Users/ASUS/Desktop/Wildlife%20coservation/docs/design/clustering_studio_tropical.png) | HTML: [clustering_studio_tropical.html](file:///c:/Users/ASUS/Desktop/Wildlife%20coservation/docs/design/clustering_studio_tropical.html)
   - **Toolbars & Controls:** Top pipeline action bar (Parquet dataset stats, SSE Sweep status, Preset selector, `Save .joblib Model`, `Apply k=5 & Launch Dashboard`), left 320px preprocessing workbench (feature weights/checkboxes, `RobustScaler` / `StandardScaler` / `MinMaxScaler` / `Quantile` segmented switcher, IQR `1.5×` outlier toggle, `k=2..12` sweep slider, `Run Live k-Sweep`).
   - **Diagnostics:** Elbow Method Curve (WCSS/Inertia + KneeLocator marker), Multi-Metric Validation Matrix (Silhouette, Calinski-Harabasz, Davies-Bouldin), and 5 Semantic Partition Profile cards.

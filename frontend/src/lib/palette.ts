/** Tropical Wildlife Rainforest Palette & Cluster Color Tokens */

export const TROPICAL_PALETTE = {
  yellowMetal: "#6C6139",
  satinLinen: "#E9E9D7",
  jaffa: "#EA8C42",
  olivine: "#A3BD7A",
  deepCanopy: "#161513",
  canopyCanvas: "#12110F",
  surfaceCard: "#1C1A18",
  surfaceElevated: "#262421",
  mossBorder: "rgba(233, 233, 215, 0.08)",
  lagoonTeal: "#4EA89B",
  coralAlert: "#E05A47",
} as const;

export const CLUSTER_COLORS: readonly string[] = [
  "#A3BD7A", // Cluster 0: Olivine (Stronghold)
  "#EA8C42", // Cluster 1: Jaffa (Hotspot / High Threat)
  "#4EA89B", // Cluster 2: Rainforest Lagoon (Migratory / Coastal)
  "#C4A45A", // Cluster 3: Warm Yellow Metal (Corridor / Buffer)
  "#E05A47", // Cluster 4: Dart-Frog Coral (Critical / Fragmented)
  "#9BC59D", // Cluster 5
  "#D99B52", // Cluster 6
  "#7DA87B", // Cluster 7
  "#E6B86A", // Cluster 8
  "#68A39A", // Cluster 9
  "#C97C5D", // Cluster 10
  "#B5C98E", // Cluster 11
];

export function getClusterColor(clusterId: number): string {
  return CLUSTER_COLORS[Math.abs(clusterId) % CLUSTER_COLORS.length];
}

export const IUCN_BADGE_STYLE: Record<string, { bg: string; text: string; label: string }> = {
  CR: { bg: "bg-[#E05A47]/15 border-[#E05A47]/35", text: "text-[#F29C8E]", label: "CR · Critically Endangered" },
  EN: { bg: "bg-[#EA8C42]/15 border-[#EA8C42]/35", text: "text-[#F2B380]", label: "EN · Endangered" },
  VU: { bg: "bg-[#C4A45A]/15 border-[#C4A45A]/35", text: "text-[#E6D49F]", label: "VU · Vulnerable" },
  NT: { bg: "bg-[#4EA89B]/15 border-[#4EA89B]/35", text: "text-[#8FD1C7]", label: "NT · Near Threatened" },
  LC: { bg: "bg-[#A3BD7A]/15 border-[#A3BD7A]/35", text: "text-[#C6DBA5]", label: "LC · Least Concern" },
  DD: { bg: "bg-[#6C6139]/20 border-[#6C6139]/40", text: "text-[#E9E9D7]", label: "DD · Data Deficient" },
};

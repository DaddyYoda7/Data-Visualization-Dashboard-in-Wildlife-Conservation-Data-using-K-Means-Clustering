"""Groq LLM ecological intelligence service grounded strictly in DuckDB cluster telemetry."""

from __future__ import annotations

import json
from typing import Any

import httpx


def generate_cluster_brief(
    api_key: str,
    model: str,
    run_summary: dict[str, Any],
    cluster_id: int | None = None,
) -> dict[str, Any]:
    """Generate a concise conservation briefing grounded in real K-Means cluster metrics."""
    if not api_key:
        raise ValueError("GROQ_API_KEY is not configured in .env.local")

    profiles = run_summary.get("profiles", [])
    target_profiles = (
        [p for p in profiles if int(p["cluster_id"]) == cluster_id]
        if cluster_id is not None
        else profiles
    )
    if not target_profiles:
        target_profiles = profiles

    context_payload = {
        "k": run_summary.get("k"),
        "algorithm": run_summary.get("algorithm"),
        "scaler": run_summary.get("scaler"),
        "silhouette": run_summary.get("silhouette"),
        "calinski_harabasz": run_summary.get("calinski_harabasz"),
        "davies_bouldin": run_summary.get("davies_bouldin"),
        "clusters": target_profiles,
    }

    system_prompt = (
        "You are a senior wildlife conservation ecologist analyzing K-Means clusters computed from "
        "real GBIF occurrence records. Use ONLY the exact numbers, habitats, threats, and IUCN codes "
        "in the provided JSON. Do not invent external statistics or species counts. "
        "Return concise, structured Markdown with 3 short sections: "
        "(1) Cluster Ecological Summary, (2) Key Conservation Risks, (3) Recommended Field Actions."
    )

    resp = httpx.post(
        "https://api.groq.com/openai/v1/chat/completions",
        headers={
            "Authorization": f"Bearer {api_key}",
            "Content-Type": "application/json",
        },
        json={
            "model": model,
            "messages": [
                {"role": "system", "content": system_prompt},
                {"role": "user", "content": json.dumps(context_payload)},
            ],
            "temperature": 0.2,
            "max_tokens": 900,
            "reasoning_effort": "low",
        },
        timeout=25.0,
    )
    resp.raise_for_status()
    data = resp.json()
    msg = data["choices"][0]["message"]
    text = (msg.get("content") or msg.get("reasoning") or "").strip()
    return {
        "model": data.get("model", model),
        "cluster_id": cluster_id,
        "brief": text,
    }

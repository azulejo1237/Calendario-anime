import json
import time
from datetime import datetime, timedelta
from pathlib import Path

import requests

API_URL = "https://graphql.anilist.co"
OUTPUT_FILE = Path("data/anime.json")

QUERY = """
query ($from: Int!, $to: Int!) {
  Page(perPage: 100) {
    airingSchedules(
      airingAt_greater: $from
      airingAt_lesser: $to
      sort: [AIRING_AT]
    ) {
      episode
      airingAt
      media {
        id
        title {
          romaji
          english
          native
        }
        coverImage {
          large
        }
        siteUrl
        format
        status
      }
    }
  }
}
"""

DAY_KEYS = ["domingo", "lunes", "martes", "miércoles", "jueves", "viernes", "sábado"]

def get_day_key(dt: datetime) -> str:
    return DAY_KEYS[dt.weekday() + 1 if dt.weekday() < 6 else 0]

def pick_title(title_obj):
    return title_obj.get("romaji") or title_obj.get("english") or title_obj.get("native") or "Sin título"

def fetch_airing_data(days_ahead=7):
    now = int(time.time())
    end = int((datetime.now() + timedelta(days=days_ahead)).timestamp())

    payload = {
        "query": QUERY,
        "variables": {
            "from": now,
            "to": end
        }
    }

    response = requests.post(API_URL, json=payload, timeout=30)
    response.raise_for_status()
    data = response.json()

    if "errors" in data:
        raise RuntimeError(data["errors"])

    return data["data"]["Page"]["airingSchedules"]

def build_json(schedules):
    days = {
        "lunes": [],
        "martes": [],
        "miércoles": [],
        "jueves": [],
        "viernes": [],
        "sábado": [],
        "domingo": []
    }

    for item in schedules:
        media = item["media"]
        airing_at = int(item["airingAt"])
        dt = datetime.fromtimestamp(airing_at)
        day_key = get_day_key(dt)

        days[day_key].append({
            "id": str(media["id"]),
            "title": pick_title(media["title"]),
            "episode": item["episode"],
            "image": media["coverImage"]["large"],
            "popular": False,
            "description": f'{media["format"] or "Anime"} • {media["status"] or "Desconocido"}',
            "airingAt": dt.isoformat(timespec="minutes"),
            "links": [
                {
                    "name": "Sitio oficial",
                    "url": media["siteUrl"]
                }
            ]
        })

    return {
        "updatedAt": datetime.now().isoformat(timespec="seconds"),
        "days": days
    }

def main():
    print("Descargando datos desde AniList...")
    schedules = fetch_airing_data(days_ahead=7)
    output = build_json(schedules)

    OUTPUT_FILE.parent.mkdir(parents=True, exist_ok=True)
    OUTPUT_FILE.write_text(json.dumps(output, ensure_ascii=False, indent=2), encoding="utf-8")
    print(f"Listo. Archivo generado: {OUTPUT_FILE}")

if __name__ == "__main__":
    main()
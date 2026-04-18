from __future__ import annotations

import time
import re
import unicodedata
from datetime import datetime, timezone
from typing import Dict, Any
from urllib.parse import urljoin
from functools import lru_cache

import requests
from bs4 import BeautifulSoup
from flask import Flask, jsonify, render_template

try:
    from zoneinfo import ZoneInfo
    LOCAL_TZ = ZoneInfo("America/Argentina/Buenos_Aires")
except Exception:
    LOCAL_TZ = timezone.utc

KATANIME_URL = "https://katanime.net/emision/"
KATANIME_BASE = "https://katanime.net"

CACHE = {"ts": 0, "data": None}
CACHE_TTL = 300

app = Flask(__name__)


@app.route("/")
def index():
    return render_template("index.html")


@app.route("/api/anime")
def api_anime():
    return jsonify(get_data())


def normalize(text: str) -> str:
    text = unicodedata.normalize("NFKD", text)
    text = "".join(c for c in text if not unicodedata.combining(c))
    return text.lower()


def extract_episode(text: str) -> str:
    match = re.search(r"(episodio|cap[ií]tulo)\s*(\d+)", text, re.I)
    if match:
        return match.group(2)

    match = re.search(r"\b(\d{1,4})\b$", text)
    if match:
        return match.group(1)

    return "?"


def fetch_katanime() -> str:
    headers = {
        "User-Agent": "Mozilla/5.0",
        "Accept-Language": "es-ES,es;q=0.9",
        "Referer": "https://katanime.net/",
    }

    res = requests.get(KATANIME_URL, headers=headers, timeout=30)
    res.raise_for_status()
    return res.text


@lru_cache(maxsize=1024)
def fetch_anime_details(url: str):
    try:
        res = requests.get(url, headers={"User-Agent": "Mozilla/5.0"}, timeout=10)
        res.raise_for_status()

        soup = BeautifulSoup(res.text, "html.parser")

        image = ""
        meta_img = soup.select_one('meta[property="og:image"]')
        if meta_img and meta_img.get("content"):
            image = meta_img["content"].strip()

        episode = "?"
        caps = soup.select_one(".comics-caps")
        if caps:
            match = re.search(r"(\d+)", caps.get_text(" ", strip=True))
            if match:
                episode = match.group(1)

        description = ""
        for selector in [
            '#sinopsis p',
            '#sinopsis',
            '.sinopsis p',
            '.sinopsis',
            '.entry-content p',
            '.post-content p',
            'meta[property="og:description"]',
            'meta[name="description"]',
        ]:
            node = soup.select_one(selector)
            if not node:
                continue

            if node.name == "meta":
                description = node.get("content", "").strip()
            else:
                description = node.get_text(" ", strip=True).strip()

            if description:
                break

        description = re.sub(r"\s+", " ", description).strip()

        return image, episode, description

    except Exception:
        return "", "?", ""


def build_calendar() -> Dict[str, Any]:
    html = fetch_katanime()
    soup = BeautifulSoup(html, "html.parser")

    days = {
        "lunes": [],
        "martes": [],
        "miércoles": [],
        "jueves": [],
        "viernes": [],
        "sábado": [],
        "domingo": [],
    }

    day_map_num = {
        "1": "lunes",
        "2": "martes",
        "3": "miércoles",
        "4": "jueves",
        "5": "viernes",
        "6": "sábado",
        "7": "domingo",
    }

    for block in soup.select("div[data-dia]"):
        dia_num = block.get("data-dia")
        day_key = day_map_num.get(dia_num)
        if not day_key:
            continue

        seen_titles = set()

        for item in block.select("div"):
            a = item.find("a", href=True)
            if not a:
                continue

            href = a.get("href", "").strip()
            if "/anime/" not in href:
                continue

            url = urljoin(KATANIME_BASE, href)

            text = item.get_text(" ", strip=True)
            if not text or len(text) < 3:
                continue

            if text.upper() in {"VER ANIME", "ANIME"}:
                continue

            episode = extract_episode(text)

            title = re.sub(r"(episodio|cap[ií]tulo)\s*\d+", "", text, flags=re.I)
            title = re.sub(r"\b(estreno|popular|finalizado)\b", "", title, flags=re.I)
            title = re.sub(r"\banime\b", "", title, flags=re.I)
            title = re.sub(r"\s+", " ", title).strip()

            if not title:
                continue

            clean_title = normalize(title)
            if clean_title in seen_titles:
                continue
            seen_titles.add(clean_title)

            description = "Sin descripción"

            img = item.find("img")
            image = ""

            if img:
                image = (
                    img.get("data-src")
                    or img.get("data-lazy")
                    or img.get("data-original")
                    or img.get("src")
                    or ""
                )

            if image.startswith("//"):
                image = "https:" + image
            elif image.startswith("/"):
                image = KATANIME_BASE + image

            if not image:
                style = item.get("style", "")
                match = re.search(r'url\((.*?)\)', style)
                if match:
                    image = match.group(1).replace('"', "").replace("'", "")

            extra_image, extra_episode, extra_description = fetch_anime_details(url)

            if (not image) or image.endswith("default.gif"):
                if extra_image:
                    image = extra_image

            if episode == "?" and extra_episode != "?":
                episode = extra_episode

            if extra_description:
                description = extra_description

            if not image or image.endswith("default.gif"):
                image = "https://placehold.co/600x800?text=Anime"

            days[day_key].append({
                "id": clean_title,
                "title": title,
                "episode": episode,
                "image": image,
                "description": description,
                "airingAt": datetime.now(LOCAL_TZ).isoformat(),
                "popular": False,
                "day": day_key,
                "links": [
                    {"name": "Katanime", "url": url}
                ],
            })

    return {
        "updatedAt": datetime.now(LOCAL_TZ).isoformat(timespec="seconds"),
        "days": days,
        "meta": {"source": "Katanime scraping bien hecho"},
    }


def get_data():
    now = time.time()
    if CACHE["data"] and (now - CACHE["ts"]) < CACHE_TTL:
        return CACHE["data"]

    data = build_calendar()
    CACHE["data"] = data
    CACHE["ts"] = now
    return data


if __name__ == "__main__":
    app.run(debug=True)
#!/usr/bin/env python3
"""
Helper Glints: ambil listing dan detail lewat cloudscraper.

Dipanggil dari lib/crawler/glints.ts. Output selalu JSON di stdout.

  python3 glints_fetch.py search <keywords> <location> [opsi]
  echo '["id1","id2"]' | python3 glints_fetch.py detail <min_ms> <max_ms> [opsi]

Opsi: --cache-dir DIR --cache-ttl SECONDS --timeout SECONDS --retries N

Catatan: Glints memasang WAF yang menolak klien non-browser. cloudscraper
dipakai atas keputusan pemilik project. Jeda sopan wajib dijaga.
"""

import argparse
import hashlib
import json
import os
import random
import re
import sys
import time
from urllib.parse import quote_plus

import cloudscraper

BASE = "https://glints.com/id/en"
NEXT_RE = re.compile(r'<script id="__NEXT_DATA__"[^>]*>(.*?)</script>', re.S)


def next_data(html: str) -> dict:
    m = NEXT_RE.search(html)
    if not m:
        raise RuntimeError("__NEXT_DATA__ tidak ada (kemungkinan diblokir)")
    return json.loads(m.group(1))["props"]["pageProps"]


def draft_text(raw) -> str:
    """Ubah JSON Draft.js (descriptionJsonString) jadi teks biasa."""
    if not raw:
        return ""
    try:
        blocks = json.loads(raw).get("blocks", [])
    except (ValueError, AttributeError):
        return str(raw)
    lines = []
    for b in blocks:
        t = (b.get("text") or "").strip()
        if not t:
            continue
        lines.append(f"- {t}" if b.get("type") in ("unordered-list-item", "ordered-list-item") else t)
    return "\n".join(lines)


def cache_path(cache_dir: str, url: str) -> str:
    digest = hashlib.sha1(url.encode()).hexdigest()[:16]
    safe = re.sub(r"[^a-z0-9]+", "_", url, flags=re.I)[:80]
    return os.path.join(cache_dir, f"{safe}_{digest}.cache")


def read_cache(cache_dir: str, url: str, ttl: float):
    file = cache_path(cache_dir, url)
    try:
        if time.time() - os.path.getmtime(file) > ttl:
            return None
        with open(file, "r", encoding="utf-8") as f:
            return f.read()
    except OSError:
        return None


def write_cache(cache_dir: str, url: str, body: str) -> None:
    try:
        os.makedirs(cache_dir, exist_ok=True)
        with open(cache_path(cache_dir, url), "w", encoding="utf-8") as f:
            f.write(body)
    except OSError:
        pass


def fetch(s, url: str, timeout: float, retries: int, cache_dir: str, cache_ttl: float, headers=None):
    if cache_dir:
        hit = read_cache(cache_dir, url, cache_ttl)
        if hit is not None:
            return 200, hit

    last_error = None
    for attempt in range(retries + 1):
        try:
            r = s.get(url, timeout=timeout, headers=headers)
            if r.status_code in (429, 503) and attempt < retries:
                wait = 5 * (attempt + 1) + random.random() * 3
                print(f"HTTP {r.status_code} dari {url} — tunggu {round(wait)}s", file=sys.stderr)
                time.sleep(wait)
                last_error = RuntimeError(f"HTTP {r.status_code}")
                continue
            if r.status_code == 200 and len(r.text) > 100 and cache_dir:
                write_cache(cache_dir, url, r.text)
            return r.status_code, r.text
        except Exception as e:
            last_error = e
            if attempt < retries:
                time.sleep(1.5 * (attempt + 1))
    raise RuntimeError(f"Gagal mengambil {url} setelah {retries + 1} percobaan: {last_error}")


PAGE_QUERY = """
query searchJobsV3($data: JobSearchConditionInput!) {
  searchJobsV3(data: $data) {
    jobsInPage {
      id title status createdAt type workArrangementOption shouldShowSalary
      company { name brandName }
      city { name }
      citySubDivision { name }
      location { formattedName parents { name level } }
      salaries { salaryMode minAmount maxAmount CurrencyCode }
    }
    hasMore
  }
}
"""


def post_page(s, keywords: str, page: int, page_size: int, cookie: str, timeout: float, retries: int, cache_dir: str, cache_ttl: float) -> dict:
    url = "https://glints.com/api/v2/graphql?op=searchJobsV3"
    cache_url = f"{url}&keyword={quote_plus(keywords)}&page={page}&pageSize={page_size}"
    if cache_dir:
        hit = read_cache(cache_dir, cache_url, cache_ttl)
        if hit is not None:
            return json.loads(hit)

    data = {
        "SearchTerm": keywords,
        "CountryCode": "ID",
        "pageSize": page_size,
        "page": page,
        "includeExternalJobs": True,
    }
    headers = {
        "accept-language": "en",
        "X-Glints-Country-Code": "ID",
        "Cookie": cookie,
    }
    last_error = None
    for attempt in range(retries + 1):
        try:
            r = s.post(
                url,
                json={"operationName": "searchJobsV3", "query": PAGE_QUERY, "variables": {"data": data}},
                headers=headers,
                timeout=timeout,
            )
            if r.status_code in (429, 503) and attempt < retries:
                wait = 5 * (attempt + 1) + random.random() * 3
                print(f"HTTP {r.status_code} dari Glints — tunggu {round(wait)}s", file=sys.stderr)
                time.sleep(wait)
                last_error = RuntimeError(f"HTTP {r.status_code}")
                continue
            if r.status_code != 200:
                raise RuntimeError(f"HTTP {r.status_code}: {r.text[:200]}")
            body = r.json()
            if body.get("errors"):
                raise RuntimeError(body["errors"][0].get("message", "GraphQL error"))
            if cache_dir:
                write_cache(cache_dir, cache_url, json.dumps(body))
            return body["data"]["searchJobsV3"]
        except Exception as e:
            last_error = e
            if attempt < retries:
                time.sleep(1.5 * (attempt + 1))
    raise RuntimeError(f"Gagal mengambil halaman {page} setelah {retries + 1} percobaan: {last_error}")


def search(
    keywords: str,
    location: str,
    timeout: float,
    retries: int,
    cache_dir: str,
    cache_ttl: float,
    max_pages: int,
    page_size: int,
) -> list:
    q = f"keyword={quote_plus(keywords)}&country=ID&locationName={quote_plus(location)}"
    url = f"{BASE}/opportunities/jobs/explore?{q}"
    s = cloudscraper.create_scraper()
    status, body = fetch(s, url, timeout, retries, cache_dir, cache_ttl)
    if status != 200:
        raise RuntimeError(f"HTTP {status}")
    pp = next_data(body)
    jobs = list((pp.get("initialJobs") or {}).get("jobsInPage") or [])

    # Halaman 2+ lewat GraphQL; Glints menolak halaman lanjutan tanpa login.
    cookie = os.environ.get("GLINTS_COOKIE", "")
    if max_pages > 1 and not cookie:
        print("Glints halaman 2+ butuh GLINTS_COOKIE; hanya halaman 1 diambil", file=sys.stderr)
    if cookie and max_pages > 1:
        for page in range(2, max_pages + 1):
            try:
                res = post_page(
                    s, keywords, page, page_size, cookie, timeout, retries, cache_dir, cache_ttl
                )
            except Exception as e:
                print(f"Glints halaman {page} dilewati: {e}", file=sys.stderr)
                break
            more = res.get("jobsInPage") or []
            jobs.extend(more)
            if not res.get("hasMore") or not more:
                break

    seen = set()
    out = []
    for j in jobs:
        jid = j.get("id")
        if not jid or jid in seen or j.get("status") != "OPEN":
            continue
        seen.add(jid)
        out.append(j)
    return out


def detail(ids: list, dmin: int, dmax: int, timeout: float, retries: int, cache_dir: str, cache_ttl: float) -> dict:
    s = cloudscraper.create_scraper()
    out = {}
    for i, jid in enumerate(ids):
        if i:
            time.sleep(random.uniform(dmin, dmax) / 1000)
        try:
            status, body = fetch(
                s,
                f"{BASE}/opportunities/jobs/{jid}",
                timeout,
                retries,
                cache_dir,
                cache_ttl,
            )
            if status != 200:
                print(f"detail {jid}: HTTP {status}", file=sys.stderr)
                continue
            data = next_data(body).get("initialData", {}).get("data", {}) or {}
            out[jid] = {
                "description": draft_text(data.get("descriptionJsonString")),
            }
        except Exception as e:  # satu job gagal jangan hentikan batch
            print(f"detail {jid}: {e}", file=sys.stderr)
    return out


def main() -> int:
    parser = argparse.ArgumentParser()
    parser.add_argument("mode", choices=["search", "detail"])
    parser.add_argument("args", nargs="*")
    parser.add_argument("--cache-dir", default="")
    parser.add_argument("--cache-ttl", type=float, default=12 * 3600)
    parser.add_argument("--timeout", type=float, default=20)
    parser.add_argument("--retries", type=int, default=2)
    parser.add_argument("--max-pages", type=int, default=1)
    parser.add_argument("--page-size", type=int, default=30)
    ns = parser.parse_args()

    try:
        if ns.mode == "search":
            result = search(
                ns.args[0],
                ns.args[1],
                ns.timeout,
                ns.retries,
                ns.cache_dir,
                ns.cache_ttl,
                ns.max_pages,
                ns.page_size,
            )
        else:
            ids = json.load(sys.stdin)
            result = detail(
                ids,
                int(ns.args[0]),
                int(ns.args[1]),
                ns.timeout,
                ns.retries,
                ns.cache_dir,
                ns.cache_ttl,
            )
    except Exception as e:
        print(str(e), file=sys.stderr)
        return 1
    print(json.dumps(result, ensure_ascii=False))
    return 0


if __name__ == "__main__":
    sys.exit(main())

"""A small Stack Exchange API client that respects backoff, throttling and the daily quota.

The API returns a `backoff` field (seconds) on expensive calls such as filtered question counts; the next
call to the same method must wait at least that long, or the API answers with a throttle violation and may
block the IP for a while. This client always waits, adds a margin, and stops instead of retrying when it
is told it violated a limit.
"""

from __future__ import annotations

import logging
import os
import time
from collections.abc import Callable
from typing import Any

import requests

log = logging.getLogger(__name__)

BASE = "https://api.stackexchange.com/2.3"
# Created once with /filters/create: total, quota and backoff fields, plus question id, date and tags.
FILTER = "!.vHj6nORwtQUQEH8ufC8"


class QuotaExhausted(RuntimeError):
    """The daily quota is (almost) used up; rerun tomorrow or set STACKEXCHANGE_KEY."""


class RateLimited(RuntimeError):
    """The API reported a throttle violation or blocked this IP; stop and try again later."""


class StackExchangeClient:
    def __init__(
        self,
        key: str | None = None,
        session: requests.Session | None = None,
        min_interval: float = 0.5,
        backoff_margin: float = 2.0,
        reserve: int = 3,
        sleep: Callable[[float], None] = time.sleep,
        clock: Callable[[], float] = time.monotonic,
    ):
        self.key = key if key is not None else os.environ.get("STACKEXCHANGE_KEY") or None
        self.session = session or requests.Session()
        self.session.headers.setdefault("User-Agent", "stackoverflow-trends data pipeline")
        self.min_interval = min_interval
        self.backoff_margin = backoff_margin
        self.reserve = reserve
        self.sleep = sleep
        self.clock = clock
        self.quota_remaining: int | None = None
        self.quota_max: int | None = None
        self.requests_made = 0
        self._next_allowed: dict[str, float] = {}

    def _wait_for(self, path: str) -> None:
        # Backoff is per method; a short global gap keeps us far below the 30 requests/second limit.
        earliest = max(self._next_allowed.get(path, 0.0), self._next_allowed.get("*", 0.0))
        wait = earliest - self.clock()
        if wait > 0:
            self.sleep(wait)

    def get(self, path: str, **params: Any) -> dict[str, Any]:
        if self.quota_remaining is not None and self.quota_remaining <= self.reserve:
            raise QuotaExhausted(f"{self.quota_remaining} of {self.quota_max} requests left today")
        params = {"site": "stackoverflow", "filter": FILTER, **params}
        if self.key:
            params["key"] = self.key
        method = path.split("/")[1] if path.count("/") > 1 else path
        for attempt in range(4):
            self._wait_for(method)
            response = self.session.get(f"{BASE}{path}", params=params, timeout=60)
            self.requests_made += 1
            now = self.clock()
            self._next_allowed["*"] = now + self.min_interval
            try:
                body = response.json()
            except ValueError:
                # An HTML page instead of JSON means the IP has been rate limited at the edge.
                raise RateLimited(
                    f"HTTP {response.status_code} without a JSON body: the IP is probably blocked for a while"
                ) from None
            if "quota_remaining" in body:
                self.quota_remaining = body["quota_remaining"]
                self.quota_max = body.get("quota_max")
            if body.get("backoff"):
                self._next_allowed[method] = now + float(body["backoff"]) + self.backoff_margin
            if response.ok:
                return body
            message = str(body.get("error_message", ""))
            if body.get("error_id") == 502:
                if "quota" in message.lower():
                    raise QuotaExhausted(message)
                raise RateLimited(f"throttle violation: {message}")
            if response.status_code >= 500 or body.get("error_id") in (500, 503):
                self.sleep(min(60.0, 5.0 * 2**attempt))
                continue
            raise RuntimeError(f"Stack Exchange API error {response.status_code}: {message}")
        raise RuntimeError(f"Gave up on {path} after repeated server errors")

    def count(self, month_from: int, month_to: int, tag: str | None = None) -> int:
        params: dict[str, Any] = {"fromdate": month_from, "todate": month_to}
        if tag:
            params["tagged"] = tag
        return int(self.get("/questions", **params)["total"])

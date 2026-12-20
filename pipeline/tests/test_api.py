import pytest

from sotrends.api import QuotaExhausted, RateLimited, StackExchangeClient


class FakeResponse:
    def __init__(self, body=None, status=200, text=None):
        self.body, self.status_code, self.text = body, status, text
        self.ok = status < 400
        self.content = b"x"

    def json(self):
        if self.body is None:
            raise ValueError("not json")
        return self.body


class FakeSession:
    def __init__(self, responses):
        self.responses = list(responses)
        self.headers = {}
        self.params = []

    def get(self, url, params, timeout):
        self.params.append(params)
        return self.responses.pop(0)


class Clock:
    def __init__(self):
        self.now = 100.0
        self.sleeps = []

    def __call__(self):
        return self.now

    def sleep(self, seconds):
        self.sleeps.append(seconds)
        self.now += seconds


def client(responses, key=""):
    clock = Clock()
    c = StackExchangeClient(key=key, session=FakeSession(responses), sleep=clock.sleep, clock=clock)
    return c, clock


def ok(**body):
    return FakeResponse({"quota_remaining": 250, "quota_max": 300, **body})


def test_waits_out_backoff_with_a_margin():
    c, clock = client([ok(total=5, backoff=10), ok(total=6)])
    assert c.count(0, 10, "python") == 5
    assert c.count(0, 10, "python") == 6
    assert clock.sleeps == [pytest.approx(12.0)]
    assert c.session.params[0]["tagged"] == "python" and "key" not in c.session.params[0]


def test_backoff_is_per_method():
    c, clock = client([ok(total=5, backoff=10), ok(items=[])])
    c.count(0, 10)
    c.get("/tags/python/info")
    assert all(s < 1 for s in clock.sleeps)


def test_html_block_page_stops_the_run():
    c, _ = client([FakeResponse(None, status=429, text="<html>Too many requests</html>")])
    with pytest.raises(RateLimited):
        c.count(0, 10)


def test_throttle_violation_stops_instead_of_retrying():
    c, _ = client([FakeResponse({"error_id": 502, "error_message": "Violation of backoff parameter"}, status=400)])
    with pytest.raises(RateLimited):
        c.count(0, 10)
    assert c.requests_made == 1


def test_out_of_quota_error():
    c, _ = client(
        [
            FakeResponse(
                {
                    "error_id": 502,
                    "error_message": "too many requests from this IP, more requests "
                    "available in 3600 seconds (out of quota)",
                },
                status=400,
            )
        ]
    )
    with pytest.raises(QuotaExhausted):
        c.count(0, 10)


def test_stops_before_the_quota_runs_out():
    c, _ = client([FakeResponse({"total": 1, "quota_remaining": 3, "quota_max": 300})])
    c.count(0, 10)
    with pytest.raises(QuotaExhausted):
        c.count(0, 10)


def test_sends_the_key_when_set():
    c, _ = client([ok(total=1)], key="abc")
    c.count(0, 10)
    assert c.session.params[0]["key"] == "abc"

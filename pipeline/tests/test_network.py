import pytest

from sotrends.network import cooccurrence


def test_counts_nodes_edges_and_lift():
    questions = {
        "1": ["python", "pandas"],
        "2": ["python", "pandas", "other"],
        "3": ["python", "numpy"],
        "4": ["other"],
    }
    g = cooccurrence(questions, ["python", "pandas", "numpy"], min_weight=1)
    nodes = {n["id"]: n["count"] for n in g["nodes"]}
    assert nodes == {"numpy": 1, "pandas": 2, "python": 3}
    links = {(link["source"], link["target"]): link for link in g["links"]}
    assert links[("pandas", "python")]["weight"] == 2
    assert links[("pandas", "python")]["lift"] == pytest.approx(2 * 4 / (2 * 3))
    assert g["questions"] == 4


def test_pruning_caps_links_but_keeps_each_nodes_strongest_edges():
    questions = {f"a{i}": ["python", "pandas"] for i in range(50)}
    questions |= {f"b{i}": ["java", "spring-boot"] for i in range(40)}
    questions["c"] = ["rust", "go"]
    g = cooccurrence(questions, ["python", "pandas", "java", "spring-boot", "rust", "go"], min_weight=3, max_links=1)
    pairs = {(link["source"], link["target"]) for link in g["links"]}
    assert ("pandas", "python") in pairs and ("java", "spring-boot") in pairs
    assert ("go", "rust") in pairs  # below min_weight, but it is each node's only edge

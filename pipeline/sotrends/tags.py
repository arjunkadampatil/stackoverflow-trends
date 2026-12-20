"""The tags we track, grouped for the UI. Names are Stack Overflow tag names (not synonyms)."""

CATEGORIES: dict[str, list[str]] = {
    "Languages": [
        "python", "javascript", "java", "c#", "php", "c++", "c", "typescript", "go", "rust",
        "kotlin", "swift", "ruby", "r", "scala", "dart", "objective-c", "perl", "haskell", "lua",
    ],
    "Web & mobile": [
        "html", "css", "reactjs", "angular", "vue.js", "next.js", "node.js", "jquery", "django", "flask",
        "fastapi", "spring-boot", "laravel", "ruby-on-rails", "asp.net-core", "android", "ios", "flutter",
        "react-native",
    ],
    "Databases": ["mysql", "postgresql", "mongodb", "sql-server", "sqlite", "redis", "elasticsearch", "oracle-database"],
    "Cloud & DevOps": ["amazon-web-services", "azure", "google-cloud-platform", "docker", "kubernetes", "terraform", "git", "github-actions"],
    "AI & data": [
        "machine-learning", "deep-learning", "tensorflow", "pytorch", "pandas", "numpy", "scikit-learn",
        "openai-api", "langchain", "large-language-model",
    ],
}

TAGS: list[str] = [t for tags in CATEGORIES.values() for t in tags]
CATEGORY_OF: dict[str, str] = {t: c for c, tags in CATEGORIES.items() for t in tags}

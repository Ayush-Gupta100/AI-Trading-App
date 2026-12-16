import feedparser
import requests
from typing import Optional, List, Dict, Any
from datetime import datetime, timedelta
from app.core.timezone import now_india, to_india
from app.core.logging import backend_logger
from app.core.config import settings


class NewsClient:
    """News client using RSS feeds and optional News API."""

    def __init__(self):
        self.api_key = settings.NEWS_API_KEY
        self.rss_feeds = [
            "https://economictimes.indiatimes.com/markets/stocks/rssfeeds/2146842.cms",
            "https://www.moneycontrol.com/rss/latestnews.xml",
        ]

    def fetch_rss_news(self, query: str = "", limit: int = 20) -> List[Dict[str, Any]]:
        """Fetch news from RSS feeds."""
        articles = []
        for feed_url in self.rss_feeds:
            try:
                feed = feedparser.parse(feed_url)
                for entry in feed.entries[:limit]:
                    pub_date = datetime.now()
                    if hasattr(entry, "published_parsed") and entry.published_parsed:
                        pub_date = datetime(*entry.published_parsed[:6])
                    articles.append({
                        "title": entry.get("title", ""),
                        "source": feed_url,
                        "publication_timestamp": pub_date,
                        "summary": entry.get("summary", ""),
                        "source_url": entry.get("link", ""),
                        "importance_score": 0.5,
                    })
            except Exception as e:
                backend_logger.warning(
                    f"RSS feed error for {feed_url}: {str(e)}",
                    component="news",
                )
        return articles

    def fetch_news_api(self, query: str = "India stock market NSE", limit: int = 20) -> List[Dict[str, Any]]:
        """Fetch news from News API if key is available."""
        if not self.api_key:
            return []
        try:
            url = "https://newsapi.org/v2/everything"
            params = {
                "q": query,
                "language": "en",
                "sortBy": "publishedAt",
                "pageSize": limit,
                "apiKey": self.api_key,
            }
            response = requests.get(url, params=params, timeout=10)
            if response.status_code == 200:
                data = response.json()
                articles = []
                for item in data.get("articles", []):
                    pub_date = datetime.now()
                    if item.get("publishedAt"):
                        pub_date = datetime.fromisoformat(item["publishedAt"].replace("Z", "+00:00"))
                    articles.append({
                        "title": item.get("title", ""),
                        "source": item.get("source", {}).get("name", "NewsAPI"),
                        "publication_timestamp": pub_date,
                        "summary": item.get("description", ""),
                        "source_url": item.get("url", ""),
                        "importance_score": 0.6,
                    })
                return articles
        except Exception as e:
            backend_logger.warning(f"News API error: {str(e)}", component="news")
        return []

    def search_financial_news(self, query: str = "", limit: int = 20) -> List[Dict[str, Any]]:
        """Search for financial news - combines RSS and News API."""
        articles = self.fetch_rss_news(query, limit)
        if self.api_key:
            api_articles = self.fetch_news_api(query, limit)
            articles.extend(api_articles)
        return articles


news_client = NewsClient()
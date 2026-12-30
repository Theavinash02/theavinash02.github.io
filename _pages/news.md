---
layout: page
title: news
permalink: /news/
---

<ul class="home-news">
{% assign all_news = site.news | reverse %}
{% for item in all_news %}
  <li><time datetime="{{ item.date | date: '%Y-%m' }}">{{ item.date | date: '%b %Y' }}</time><div>{{ item.content }}</div></li>
{% endfor %}
</ul>

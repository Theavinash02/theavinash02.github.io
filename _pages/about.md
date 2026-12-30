---
layout: about
title: about
permalink: /
subtitle: Machine learning, LLM agents and causal inference

profile:
  align: right
  image: avinash.jpg
  image_circular: false # crops the image to make it circular
  more_info:

selected_papers: false # set to true once _bibliography/papers.bib has your own papers
social: false # the links at the end of the bio cover this

announcements:
  enabled: false # the news list is part of the page content below
  scrollable: true # adds a vertical scroll bar if there are more than 3 news items
  limit: # leave blank to include all the news in the `_news` folder

latest_posts:
  enabled: false # set to true once there are posts in the `_posts` folder
---

Hi, I'm Avinash! I'm a software analyst in fintech. Outside work I build machine learning and LLM projects in Python and contribute to [pgmpy](https://github.com/pgmpy/pgmpy), an open-source library for causal inference.

At pgmpy I implemented the `SortnRegress` causal discovery algorithm, added pairwise causal discovery on the Tübingen cause-effect pairs, and built the dataset and example model loaders. I'm now working on a time-series `CoreGraph` ([pull request](https://github.com/pgmpy/pgmpy/pull/3667), [proposal](https://github.com/pgmpy/enhancement_proposals/pull/21)). There is a full list on the [open source]({{ '/open-source/' | relative_url }}) page.

In December 2026 I co-led the workshop _Asking "What If?": Hands-on Causal Analysis with pgmpy_ at SciPy India, IIT Madras, with [Ankur Ankan](https://github.com/ankurankan) and Mridul Jain. The [notebooks and slides](https://github.com/ankurankan/scipy_workshop) are public.

I studied Information Technology (B.Tech) at Anna University. I love games, so this page has a little valley of its own. Plant something while you're here, or switch to dark mode to see it at night.

<p class="bio-links">
  <a href="mailto:avinash.pandurangan13@gmail.com">Email</a>
  <a href="{{ '/cv/' | relative_url }}">CV</a>
  <a href="https://github.com/Theavinash02">GitHub</a>
  <a href="https://www.linkedin.com/in/theavinash02/">LinkedIn</a>
  <a href="https://huggingface.co/theavinash02">Hugging Face</a>
</p>

<div class="home">
<h2 id="projects">Projects</h2>
{% assign home_projects = site.projects | sort: "home_order" %}
{% for project in home_projects %}
<div class="quest">
  <a class="quest-thumb" href="{{ project.url | relative_url }}" tabindex="-1" aria-hidden="true"><img src="{{ project.img | relative_url }}" alt="" width="640" height="400" loading="lazy"></a>
  <div>
    <h3><a href="{{ project.url | relative_url }}">{{ project.title }}</a></h3>
    <p>{{ project.description }}</p>
    <div class="quest-links">
      {% if project.demo %}<a href="{{ project.demo }}">Try the demo</a>{% endif %}
      <a href="{{ project.github }}">Code</a>
    </div>
  </div>
</div>
{% endfor %}

<h2 id="news">News</h2>
<div class="news-scroll" role="region" aria-labelledby="news" tabindex="0">
<ul class="home-news">
{% assign home_news = site.news | reverse %}
{% for item in home_news %}
  <li><time datetime="{{ item.date | date: '%Y-%m' }}">{{ item.date | date: '%b %Y' }}</time><div>{{ item.content }}</div></li>
{% endfor %}
</ul>
</div>

<iframe class="visitor-globe" src="{{ '/visitor-globe/' | relative_url }}" title="Globe showing where visitors come from" sandbox="allow-scripts allow-top-navigation-by-user-activation"></iframe>
</div>

<div class="valley">
  <div class="valley-view"><canvas role="img" aria-label="A pixel-art valley: a cottage, a lake and someone fishing from a dock with their cat"></canvas></div>
  <div class="valley-bar"><button class="valley-plant" type="button" hidden>Plant a flower</button></div>
</div>
<script defer src="{{ '/assets/js/valley.js' | relative_url | bust_file_cache }}"></script>

---
layout: page
title: StockSense
permalink: /projects/stocksense/
description: LLM agent that checks a store's stock, forecasts demand, flags items likely to run out and recommends how much to order.
img: assets/img/projects/stocksense.png
home_order: 1
importance: 1
category: ml
github: https://github.com/Theavinash02/Stock-Sense
---

[Code](https://github.com/Theavinash02/Stock-Sense) · LangGraph, Gemini, LightGBM, SQLite, FastAPI, Streamlit

StockSense checks a store's stock, forecasts demand, flags items likely to run out before the next delivery and recommends how much to order, with a short explanation for each item. It runs on Walmart's M5 sales data (store CA_1). M5 only has sales and prices, so stock levels, lead times, costs and supplier policies are simulated.

## How it works

Python does the maths and the LLM does the reading. A LightGBM forecast feeds a reorder-point calculation that marks each item as low, medium or high risk. Only at-risk items reach the agent. It looks up the supplier's rules, calls the order tool with the minimum order quantity and case pack it found, and writes the explanation.

Those two values are checked against the supplier table. If they are wrong, the model gets an error and can retry. If it never gets there, the order is calculated without it and marked as a fallback. Orders can wait for human approval, and a small integer program picks which ones to cut when there is a budget.

## Results

LightGBM had a lower RMSE than a 28-day moving average in all six 14-day test periods, by 5% on average. The agent was tested on 50 made-up scenarios, 35 of them at risk:

| Check                            | Result   |
| -------------------------------- | -------- |
| Scenarios flagged correctly      | 50 of 50 |
| Supplier policy looked up        | 35 of 35 |
| Orders follow MOQ and case pack  | 35 of 35 |
| Order quantity close to expected | 34 of 35 |
| Needed the fallback              | 0 of 35  |

The scenarios have steady demand and clear answers, so they are easier than real data.

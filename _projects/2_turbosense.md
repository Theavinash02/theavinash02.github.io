---
layout: page
title: Turbosense
permalink: /projects/turbosense/
description: Predicts how many flight cycles a jet engine has left before failure, and raises an alarm when it drifts from its own healthy state.
img: assets/img/projects/turbosense.png
home_order: 2
demo: https://huggingface.co/spaces/theavinash02/turbosense
importance: 2
category: ml
github: https://github.com/Theavinash02/Turbosense
---

[Live demo](https://huggingface.co/spaces/theavinash02/turbosense) · [Code](https://github.com/Theavinash02/Turbosense) · PyTorch, LightGBM, FastAPI, Gradio

Turbosense reads a jet engine's sensor history and predicts how many flight cycles it has left. It is trained on NASA's C-MAPSS simulated engines. A 2-layer LSTM reads the last 30 cycles of 14 sensors, with LightGBM on rolling statistics as the baseline.

## Results

Test RMSE in cycles, with remaining life capped at 125. The LSTM column is the mean of 3 seeds ± one standard deviation.

| Subset | Conditions / fault modes | LightGBM | LSTM         |
| ------ | ------------------------ | -------- | ------------ |
| FD001  | 1 / 1                    | 15.88    | 14.40 ± 0.23 |
| FD002  | 6 / 1                    | 15.78    | 14.29 ± 0.26 |
| FD003  | 1 / 2                    | 17.37    | 14.65 ± 0.59 |
| FD004  | 6 / 2                    | 18.01    | 14.52 ± 0.44 |

## What I learned

- **Split by engine, not by row.** On FD001 a random row split reports 9.75 cycles of error for a model that scores 15.83 on unseen engines.
- **Scaling matters most.** With one global scaler instead of one per operating condition, FD004 error rises from 14.52 to 19.28.
- **Broad training data transfers.** The FD004 model scores 14.3 to 16.4 on all four test sets. The FD001 model scores 46.2 on FD004.

A separate health monitor compares each engine with its own first 20 cycles. It caught every held-out engine, a median of 64.5 to 76.5 cycles before failure, and 0% to 10% of engines got an alarm while still healthy.

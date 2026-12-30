---
layout: page
title: Bitcoin ransomware detection
permalink: /projects/bitcoin-ransomware/
description: My final year project scored 98.65% accuracy. Rebuilt with a time-based evaluation, it barely beats chance on future data.
importance: 3
category: ml
github: https://github.com/Theavinash02/bitcoin-ransomware-detection
---

[Live demo](https://huggingface.co/spaces/theavinash02/bitcoin-ransomware-detector) · [Code](https://github.com/Theavinash02/bitcoin-ransomware-detection) · LightGBM, SHAP, Gradio

This started as my final year project at Anna University in 2024: a Random Forest on the BitcoinHeist dataset with 98.65% accuracy. Then I tested it the way it would actually be used, on later years and on ransomware it had never seen.

## What changed

- **Split by time and by address.** I train on data before July 2016 and test on 2017-18. A random split shares about 34,000 test rows with training addresses.
- **Metrics an analyst would use.** Recall at a 0.1% false-positive rate and PR-AUC instead of accuracy.
- **No date features.** `year` and `day` carried 57% of the old model's SHAP importance. I replaced them with features based on how ransom gets paid.

## Results

| Setup                                       | Test PR-AUC | Recall at 0.1% FPR |
| ------------------------------------------- | ----------- | ------------------ |
| Original: random 80/20 split, Random Forest | 0.412       | 0.194              |
| Time split, 6 original features             | 0.007       | 0.001              |
| Time split, final LightGBM, 21 features     | 0.015       | 0.001              |

A random ranker would score 0.0049 PR-AUC on this test set, so every model I tried is only slightly better than chance on future data. On an outside dataset (Ransomwhere), it catches about 45% of the unseen addresses from families it already knows, and none from new ones.

<div class="row justify-content-sm-center">
  <div class="col-sm-9 mt-3 mt-md-0">
    {% include figure.liquid path="assets/img/ransomware_pr_curves.png" alt="Precision-recall curves for the baseline models" class="img-fluid rounded z-depth-1" zoomable=true %}
  </div>
</div>
<div class="caption">Precision-recall curves for the baselines.</div>

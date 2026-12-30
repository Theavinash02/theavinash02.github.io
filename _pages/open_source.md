---
layout: page
title: open source
permalink: /open-source/
description: Contributions to pgmpy, an open-source Python library for causal inference and probabilistic graphical models.
nav: true
nav_order: 1
---

## In progress

- Time-series `CoreGraph` for pgmpy: [pull request #3667](https://github.com/pgmpy/pgmpy/pull/3667), [enhancement proposal #21](https://github.com/pgmpy/enhancement_proposals/pull/21)

## Merged in [pgmpy](https://github.com/pgmpy/pgmpy)

| Date     | Contribution                                                                 | Pull request                                      |
| -------- | ---------------------------------------------------------------------------- | ------------------------------------------------- |
| Sep 2026 | Implemented the `SortnRegress` causal discovery algorithm and varsortability | [#3393](https://github.com/pgmpy/pgmpy/pull/3393) |
| Sep 2026 | Fixed `DiscreteBayesianNetwork.copy`, which dropped variable roles           | [#3410](https://github.com/pgmpy/pgmpy/pull/3410) |
| Mar 2026 | Added pairwise causal discovery on the Tübingen dataset                      | [#2627](https://github.com/pgmpy/pgmpy/pull/2627) |
| Feb 2026 | Built the example model loader                                               | [#2571](https://github.com/pgmpy/pgmpy/pull/2571) |
| Jan 2026 | Updated the Dataset API                                                      | [#2515](https://github.com/pgmpy/pgmpy/pull/2515) |
| Dec 2025 | Built the dataset loader                                                     | [#2347](https://github.com/pgmpy/pgmpy/pull/2347) |

## Merged in [pgmpy/example_datasets](https://github.com/pgmpy/example_datasets)

- Added `dagitty` graph files for all 108 Tübingen pairs ([#11](https://github.com/pgmpy/example_datasets/pull/11))
- Updated the Tübingen datasets ([#6](https://github.com/pgmpy/example_datasets/pull/6))

## Talks

**Asking "What If?": Hands-on Causal Analysis with pgmpy**<br>
Workshop at SciPy India 2026, IIT Madras, 19 December 2026. With Ankur Ankan, Aryaman Bahl and Mridul Jain.<br>
[Notebooks, case studies and slides](https://github.com/ankurankan/scipy_workshop)

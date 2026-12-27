# Recommendation evaluation protocol

This document describes the offline evaluation utilities in
`src/app/data-access/recommendations/evaluation/`. It records what the
current metrics mean and, importantly, what they do not prove.

## Method

The evaluator uses leave-one-out folds over a supplied ratings list. Each
valid rating at or above the dataset's relevance threshold is held out once.
The held-out rating is removed from the preference profile; the remaining
ratings form the training profile. Other training-rated and watched movies are
excluded from the candidate list, while the held-out movie remains eligible.

A fold is marked as a candidate-retrieval failure when the held-out movie is
not present in the supplied candidate catalogue. This is reported separately
from ranking quality: a ranking algorithm cannot recommend an item that was
never retrieved.

Personalized and popularity metrics in the aggregate are calculated over the
same folds where the candidate was retrieved and the training profile meets
the application's minimum reliability threshold. Per-fold popularity metrics
remain available for cold-start folds, but those folds are not mixed into the
head-to-head aggregate.

## Metrics

- **Precision@K:** relevant recommendations in the first K positions divided
  by K. A list shorter than K retains K as the denominator.
- **Recall@K:** relevant items retrieved in the first K positions divided by
  all relevant items in the evaluation fold.
- **NDCG@K:** ranking quality with graded relevance, discounted by position.
- **Candidate retrieval:** whether the held-out item existed in the supplied
  candidate pool. This is reported as counts, not folded into ranking scores.

The current leave-one-out setup has one relevant held-out item per fold.
Therefore recall@K is either 1 or 0, and NDCG@K reflects whether that item is
ranked within the cutoff. These metrics should be interpreted alongside
candidate-retrieval success and the number of evaluated folds.

The shared metric module also contains catalog-coverage and intra-list-diversity
helpers. They require a complete recommendation-list collection and catalog
metadata respectively; they are not currently part of the leave-one-out
aggregate.

## Limitations and interpretation

- The evaluator operates only on the ratings and candidate movies explicitly
  supplied to it. It does not fetch a user's history or TMDB candidates itself.
- Synthetic unit-test fixtures verify calculation and edge-case behavior;
  they are not evidence that MovieMate outperforms a baseline on real users.
- Real-world evaluation requires a consented, representative ratings export,
  a documented candidate snapshot, and enough ratings per fold to form a
  reliable training profile.
- Results depend on the candidate catalogue, relevance threshold, metadata
  completeness, and the user's imported history. They should not be presented
  as universal recommendation accuracy.
- The application currently stores user ratings locally in the browser. No
  central user dataset or cross-device evaluation dataset is collected.

## Reproducing the checks

Run the repository's unit tests and production build:

```bash
npm test
npm run build
```

The leave-one-out evaluator and metric functions are deterministic for a
fixed input dataset.

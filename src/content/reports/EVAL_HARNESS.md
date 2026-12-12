# Eval harness — 15%

## 1. It runs

The final suite ran the combined generalist on GPT-5.6 Luna and GPT-5.6 Terra, using each model for both reviewer and benchmark coder at medium reasoning. Each campaign recorded 125 trials across 25 cases. The suite preflights the pinned manifest, reviewer and coding smoke records, approvals, and frozen benchmark protocol. That protocol binds the inputs, test hashes, images and model configuration. [Suite runner](../evaluation/t13/adapters/run_final_suite.py) · [Run results](../evaluation/t13/FINAL_HELDOUT_RESULTS.md)

## 2. Cases and results

The benchmark uses real Python PRs from c-CRAB with released tests for the reference concerns. The separate clean cohort uses ten Python PRs to measure how often the reviewer flags otherwise routine changes. Two human reviewers reviewed each clean-cohort PR in its open-source repository. Each PR merged without requiring changes. The benchmark began with 15 candidates. Taipy was excluded before model execution after a sealed Docker preflight identified a test infrastructure error. SkyPilot replaced Taipy in a separately frozen five-trial extension per model.

| Held-out metric | Luna | Terra |
|---|---:|---:|
| Benchmark pass@1 | 25.3% | 22.7% |
| Benchmark pass@3 | 32.7% | 30.0% |
| Benchmark pass@5 | 33.3% | 33.3% |
| Benchmark scored trials | 67/75 | 67/75 |
| Clean threshold passes | 32/50 | 35/50 |

Benchmark success requires passing every pinned hidden test after repair. Pass@k estimates the probability of at least one success in k trials from the five recorded attempts per case, then averages across all 15 cases. Incomplete trials contribute no successes. Both models had five incomplete Authentik reviews. A clean trial passes when all reported raw confidences are at most 0.25, including an empty review. Estimating false positives would require checking whether each finding SAAVI raised was valid.

Development cases drove the switch to one combined reviewer, preserved style guidance, and supplied the comparison with a direct-coding baseline. Security development fixtures drove changes to how the reviewer handles conflicting PR claims and formats suggested fixes. The held-out cohort was reserved for the final comparison. [Ablations](../evaluation/t13/ABLATION_RESULTS.md) · [Luna trial metrics](../evaluation/t13/results/final-heldout-luna.json) · [Terra trial metrics](../evaluation/t13/results/final-heldout-terra.json)

## 3. Test and eval set

The [offline regression suite](../tests/) covers trial execution, the test scorer, isolation, guard behavior, and clean threshold scoring. Evaluation uses 15 development benchmark cases, a repository-disjoint held-out benchmark, and separate development and held-out clean inventories. Case inputs are pinned by commits and test hashes. [Benchmark manifest](../evaluation/t12/execution-draft-v6.json) · [Clean development inventory](../evaluation/t13/clean-development-candidates.json) · [Clean held-out inventory](../evaluation/t13/clean-held-out-candidates.json)

## 4. Cheating and accuracy

Agents receive PR context and finalized findings as appropriate. The scorer alone receives reference tests and runs them in fresh network-disabled Docker containers after repair. GitHub writes are disabled for evaluation. The harness checks original-head behavior and rejects scoring-hook edits. A sealed preflight checked whether the local scorer could execute the pinned tests on the original heads, then discarded the outcomes. Infrastructure failures and incomplete trials are recorded explicitly. The suite retains all measured outcomes and attempted trials.

These checks protect the meaning of the repair metric. Released hidden tests cover selected concerns, so a repair pass establishes success against that suite. The clean threshold checks reviewer restraint, using the upstream review and merge history as the basis for the clean labels. Public benchmark provenance leaves prior model exposure unmeasured. The separate security comparison exposes a precision limit of exact repair-text scoring when equivalent code or useful prose fails the matcher. [Compatibility evidence](../evaluation/t12/COMPATIBILITY.md) · [Scorer](../src/reviewer/evaluation/ccrab.py) · [Security report](SECURITY.md)

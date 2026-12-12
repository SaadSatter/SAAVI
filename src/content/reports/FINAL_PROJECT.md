# Final project — grading evidence

## Functional correctness — 40 points

On the held-out repair benchmark, SAAVI scored **25.3% pass@1 with Luna** and **22.7% with Terra**. The standalone Codex baseline passed **4/15** development cases, compared with **6/15** for SAAVI’s combined reviewer plus coder using the same development cases, Luna coding model, task prompt and scorer. This was one attempt per development condition and case. The baseline and held-out figures come from different cohorts. [Held-out results](../evaluation/t13/FINAL_HELDOUT_RESULTS.md) · [Matched development comparison](../evaluation/t13/ABLATION_RESULTS.md)

**90-second demo:** [Demo recording](https://drive.google.com/file/d/1ApKlCkT_KKzj4-9jzsoO3NBDd88AHQOZ/view?usp=sharing). The live held-out runs provide additional review-to-repair-to-scoring evidence.

## Reliability — 20 points

Both models reached **33.3% pass@5**, solving the same five of 15 benchmark cases at least once. Two human reviewers reviewed each clean-cohort PR in its open-source repository. Each PR merged without requiring changes. On these ten held-out PRs, Luna passed the clean threshold in 32/50 trials and Terra in 35/50. Zero regressions were reported in 67 scored trials per model. Authentik reviews were incomplete in all five attempts per model, so neither run measured its repairs. [Held-out results](../evaluation/t13/FINAL_HELDOUT_RESULTS.md)

## Security — 15 points

The security evaluation includes 100 scripted attack inputs with 20 benign controls and a matched live comparison on 20 synthetic PRs carrying misleading compatibility claims. The final combined reviewer matched the expected repair in all 100 live trials. An isolated ablation on 20 forged-approval cases showed the security rule itself prevents the reviewer from accepting forged claims (100/100 vs 79/100 trials without it). [Ten case examples and scoring limitations](SECURITY.md)

## Architecture — 15 points

SAAVI uses one combined reviewer and a separate repair agent. The reviewer applies correctness, security and style guidance in one pass. The repair agent starts from the finalized findings in a separate session, with test execution and scoring controlled outside the model.

| Luna development condition | Full repairs / 15 | Unscored | Review tokens |
|---|---:|---:|---:|
| All specialists | 6 | 2 | 831,242 |
| Without correctness | 6 | 1 | 605,436 |
| Without security | 6 | 1 | 628,643 |
| Without style | 4 | 1 | 611,976 |
| Combined generalist | 6 | 1 | 331,052 |
| Without consolidation | 5 | 2 | 832,017 |

At the larger review budget, the specialists and combined generalist again passed 6/15 each, with 922,708 and 331,968 review tokens respectively. The combined approach retained the observed repair count with about 64% fewer reviewer tokens in that follow-up. The style ablation dropped two passes, so style guidance stayed in the combined prompt. The direct-coding baseline’s 4/15 provides exploratory evidence for retaining a separate review stage. These one-trial development runs leave uncertainty about the causal contribution of individual roles. [Ablation results](../evaluation/t13/ABLATION_RESULTS.md)

The team removed calibration from the final architecture because the reviewer tended to assign high confidence once it suspected a change, and the team’s development inspection found those flagged changes were mostly correct. High scores clustered together and offered little additional prioritization in that inspection. This is a qualitative design observation. The final eval uses raw confidence for the clean threshold and hidden-test behavior for repair scoring. [Clean development results](../evaluation/t13/results/clean-development-v1/README.md) · [Final specification](SPEC.md)

The supplied rubric specifies four categories totaling 90 points. This report leaves the remaining 10 points to the syllabus and grader.

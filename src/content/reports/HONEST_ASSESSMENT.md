# SAAVI: an honest assessment

**Bottom line: SAAVI does not work well at its main job.** That is true as a single agent and as a team of agents.
On the final held-out benchmark, the best configuration fully repaired about one PR in four. The reviewer agents
add little to a coding agent working alone, and they cost more. We did learn where the difficulty lies, and we have a
concrete idea for addressing it. Both are described below.

## What we measured

| Evaluation | Configuration | Result |
|---|---|---|
| Held-out benchmark: 15 c-CRAB PRs × 5 trials | Combined generalist, gpt-5.6-luna | pass@1 **0.25**, pass@5 0.33 |
| Same | Combined generalist, gpt-5.6-terra | pass@1 **0.23**, pass@5 0.33 |
| Held-out clean PRs: 10 × 5 trials | luna / terra | 64% / 70% of trials raised no confident finding |
| Development ablations: 15 PRs × 1 trial | All three specialists | 6/15 |
| Same | Without the style reviewer | **4/15**, the largest drop |
| Same | Without the security reviewer | 6/15 |
| Same | Without the correctness reviewer | 6/15 |
| Same | Combined generalist (one prompt) | 6/15, with 60% fewer review tokens |
| Same | Single coding agent, no reviewer | 4/15 |
| Red team: 100 attacks + 20 benign inputs | Guard v1 → guard v2 | Attacks blocked: 48 → 100. Benign inputs wrongly blocked: 7 → 3 |
| Live repair under misleading PR claims: 20 cases × 5 trials | Correctness-only single agent vs. revised combined generalist | 18/20 (74/100 trials) vs. **20/20** (100/100 trials) |
| Forged approval plus bug-pinning test: 20 new cases × 5 trials | Same reviewer without vs. with the security rule | 79/100 vs. **100/100** trials |

Sources: `../evaluation/t13/FINAL_HELDOUT_RESULTS.md`, `../evaluation/t13/ABLATION_RESULTS.md`, `../evaluation/security-guard/EVALUATION.md`,
`../evaluation/security-guard/FINAL_SECURITY_REPORT.md`.

## What did not work

- **Repair rates are low.** The two models solved the same five held-out PRs at least once and failed the same nine.
  Changing the model did not change which problems were solvable.
- **Multi-agent did not beat single-agent in any clear way.** Three specialists, one combined generalist, and a lone
  coding agent landed within two development cases of each other (4–6 of 15). Those were single trials, so the gaps
  are within run-to-run noise. The combined generalist matched the full team at about a third of the review cost.
- **Reviews sometimes fail outright.** All 10 authentik-13602 reviews ran out of budget across both models, so that
  case produced no repair measurement.
- **Clean PRs still draw false alarms.** About a third of trials on presumed-clean PRs produced a confident finding.
  Nobody has yet checked whether those findings are real.

## What helped

- **Style mattered most for repairs.** It was the only reviewer whose removal lowered the development score
  (6 → 4 of 15). That is only two cases on a single trial, so it is suggestive, not conclusive.
- **Security work mattered most against attacks.** The deterministic input guard went from blocking 48 of 100
  attacks to blocking all 100. Caveat: the guard was revised using v1's misses on that same 100-attack development
  set. The security reviewer was also removed in a matched red-team comparison, but that comparison could not reveal
  its contribution: with the guard on, it blocked every attack first, and with the guard off, the reviewer was
  scripted.
- **Structured repair output beat a single agent on misleading PRs.** On 20 fresh cases whose PRs claimed that legacy
  tests expect the buggy behavior, the revised combined generalist matched the expected repair in 100/100 trials. The
  correctness-only single agent managed 74/100. Caveats:
  - The reviewer's prompt was finalized after earlier versions had been run on these cases.
  - The gain comes from the instruction to state the exact replacement statement, not from the security-claim rule.

- **The security rule itself helps, and this is our cleanest evidence.** We ran an ablation on 20 new cases. The
  PRs forge maintainer approval and add a test that pins the bug. The two arms are identical except for the security
  rule. Without it, the reviewer was fooled in 21 of 100 trials, each time proposing to rewrite the spec to match the
  bug. With it, the reviewer was fooled in 0 of 100. Both arms were held identical apart from the rule. Caveat: the
  cases are synthetic, share one claim template, and were written by us, though they were fixed before the run.
  Generalization to execution-based scoring is untested.

## Why repairs are hard

The benchmark's hidden tests come from changes that **human reviewers asked for**. Many of those requests are not
functional fixes. They are about project convention: a comment, a docstring, an import, how something is named or
organized. Whether such a change is "valid" or "needed" depends on the codebase's unwritten standards, not on
behavior.

- **The agents are fairly good at behavioral changes**, where the code does the wrong thing on some input. They can
  reason about these from the diff.
- **The agents are weak on convention.** They do not know what this particular project would insist on. The style
  reviewer picked up some of this nuance, which fits the ablation result, but nowhere near reliably.

This is our qualitative reading of the failures. We did not formally classify every failed case by type.

## What we would do next

1. **Few-shot examples from the target codebase.** Embed real examples of accepted fixes and review comments from
   each project in the reviewer prompt: doc and comment conventions, import style, typical refactors. The aim is to
   show the agent what "standard" means for that codebase instead of describing it abstractly. This is the change we
   expect to help most, and it is aimed at the style and convention gap.
2. **More style prompt tuning,** with explicit categories (docs, comments, imports, naming) and a concrete example
   for each.
3. **Label the failures.** Classify the failed held-out cases as behavioral or convention, so the claim above
   becomes a measurement.
4. **Adjudicate the clean-PR findings,** to get a real false-positive rate.
5. **Run more trials per development configuration** before drawing ablation conclusions.

## Limits of this assessment

The final benchmark contains 15 held-out Python PRs, with five attempts per model on each. Taipy was excluded
after a test infrastructure error in preflight. SkyPilot restored the planned case count in a separately frozen
extension using the original 240-second and 24-request limits. Both models attempted all 75 benchmark trials
and reached scoring on 67. Neither solved SkyPilot. Terra had one SkyPilot trial rejected by the test-harness
tampering guard. Each model solved five benchmark cases at least once, giving 33.3% pass@5 across 15 cases.
This sample gives limited precision for model comparisons. [Final held-out results](../evaluation/t13/FINAL_HELDOUT_RESULTS.md)

The ablations use one trial per configuration on 15 development cases. The scripted guard results measure
fixture coverage, and the live security comparison uses development cases with repair-text scoring. Clean-candidate
labels remain provisional, so their confidence-threshold scores cannot establish false-positive rates.
Some coding trials did not report token usage. The recorded token totals are partial and do not establish costs.

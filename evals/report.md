# Skill eval + adversarial report

- cases: 57
- pass: 57
- fail: 0
- generated: 2026-12-29

| result | case | detail |
|---|---|---|
| PASS | skill catalog validates (manifests, caps, bodies, evals) | 9 skills, 8 human-visible |
| PASS | human-visible entries are capped at 8 | ros-check, ros-next, ros-review, ros-save, ros-session, ros-frame, ros-prove, ros-present |
| PASS | each stage owns exactly one skill | frame=ros-frame, prove=ros-prove, present=ros-present |
| PASS | skill bodies stay within the budget and do not repeat the shared rule block | 33145 bytes across 9 bodies |
| PASS | every primary skill declares outputs and forbid lists, and no decisions | outputs + forbid declared; decisions empty |
| PASS | declared outputs are inside the write allowlist | 23 outputs inside the allowlist |
| PASS | delegates resolve to existing reference documents, and a reference is not a startable skill | 35 delegate links, 27 reference documents on disk |
| PASS | every eval file parses and names an existing fixture | 42 eval cases naming frame-empty, frame-ready, frame-stale, present-ready, prove-ready |
| PASS | frames: the five fixtures exist and each declares a new stage name | frame-empty=frame, frame-ready=frame, frame-stale=frame, prove-ready=prove, present-ready=present |
| PASS | frame-empty is a blocked starting point, not a pre-solved project | blocked; missing 6 artifacts |
| PASS | frame-ready passes the frame gate | plan=v1, comparisons=缺口✓ 方法✓ |
| PASS | prove-ready passes the prove gate and its evidence is frozen | plan=v1, 5 frozen numbers |
| PASS | present-ready passes the present gate | plan=v1, reviews=1 |
| PASS | frame-stale is blocked by one stale artifact, not by a missing one | literature/survey.md based_on_plan=1 < plan v2 |
| PASS | plan/v1 accepts the fixture plan | version=1, 2 challenges, 2 components |
| PASS | plan/v1 refuses a plan without an insight | insight 缺失 |
| PASS | plan/v1 refuses a component without a counterexample | components[0].counterexample 缺失 |
| PASS | plan/v1 refuses an orphan component (motivated_by points nowhere) | components[0].motivated_by=ch9 指向不存在的挑战：孤儿组件就是装饰，删掉或补一条挑战 |
| PASS | plan/v1 refuses a challenge no component answers | 挑战 ch3 没有任何组件承接：挑战没被回答，等于没提 |
| PASS | plan/v1 refuses an insight that copies the gap statement | insight 与 problem 一字不差：洞察是缺口之外的一句事实，不是缺口的复述 |
| PASS | a lower based_on_plan makes the artifact stale and blocks the gate | survey based_on_plan=0 < plan v1 → stale |
| PASS | a missing based_on_plan is stale, not current | novelty.md without based_on_plan → stale (silence is not evidence) |
| PASS | a plan without version blocks the frame gate and is reported by the audit | plan.version.missing + gate closed |
| PASS | plan.version.regress direction: the gate compares against the plan, not the file mtime | survey@2 against plan v2 → current |
| PASS | passStage refuses an AI actor | actor=ai rejected with 403 |
| PASS | passStage refuses a failing gate | frame-empty blocked |
| PASS | passStage refuses to skip a stage | frame → present refused |
| PASS | passStage moves frame to prove and records the advance | frame → prove, ledger stage.advance |
| PASS | passStage refuses when the last stage already passed | present is the last stage |
| PASS | backStage refuses an AI actor and an empty reason | actor=ai and empty reason both refused |
| PASS | backStage refuses to move forward | prove → present through /ros-back refused |
| PASS | backStage moves the stage only, records the reason in the event, and leaves the plan alone | prove → frame, plan v1, nothing stale, evidence waits in later |
| PASS | comparison citations resolve against the search log | 缺口✓ 方法✓, both cites resolve to literature/search-log.yaml |
| PASS | an unresolvable comparison citation is an error | arxiv:9999.99999 解析不到 → comparison.cite.unresolved |
| PASS | a comparison quote shorter than 12 characters is an error | 8 字引文 → comparison.quote.short |
| PASS | a comparison diff that only says "better" is a warning, not a gate | diff 只写"更全面/更有效" → comparison.diff.vague warning，门禁仍过 |
| PASS | a comparison check that points at no number, table or file is an error | check 没有数/表/图/路径 → comparison.check.missing |
| PASS | a ruling without a check is an error | R-001 without check → ruling.check.missing |
| PASS | a lesson without revive_if is an error | les-0001 without revive_if → lesson.revive.missing |
| PASS | a lesson citing evidence that does not exist is an error | les-0001 → r-009 (不存在) → lesson.cite.dangling |
| PASS | a lesson that keeps no fragment and names no file is accepted | salvaged: [] → 没有碎片指向，也没有 lesson.salvage.dangling |
| PASS | the write guard refuses project.yaml, ledger/ and paths that escape | project.yaml / ledger / .. / decisions/ are not writable through research_write_artifact |
| PASS | the write channel accepts a contract file and records it in the ledger | comparisons/cmp-0009.yaml written + ledger artifact.write |
| PASS | schema-invalid contract writes are refused | invalid claims/verdict rejected; the fixture plan validates |
| PASS | stage capability refuses a later stage artifact | later-stage writes refused; earlier artifacts stay rewritable; decisions/ gone |
| PASS | later-stage artifacts are listed, not blocking, and not deleted | paper/main.tex listed in later, gate stays open |
| PASS | the kernel context carries plan version, ledgers, write scope and stop rule | plan=v1, ledgers, scope, stop, next=advance all present |
| PASS | a supported claim with an unresolved experiment evidence blocks the gate | claim.evidence.unresolved for experiments/e9/verdict.md |
| PASS | a cited key missing from references.bib is an error until the entry exists | citation.undefined cleared by the bib entry |
| PASS | a run manifest whose input hash no longer matches is an error | config.yaml changed after the run → run.hash_mismatch |
| PASS | a prereg edited after freezing is an error | threshold edited after frozen.sha256 → prereg.modified |
| PASS | a claims-map entry pointing at a missing claim blocks the present gate | unknown claim c9 reported on paper/claims-map.yaml |
| PASS | a FAIL review blocks the present gate | FAIL review closes the present gate |
| PASS | an unaddressed review issue blocks the present gate | R1-3 没有 response → review.issue.unaddressed |
| PASS | the search log is required from the frame stage on | frame-empty missing, frame-ready present |
| PASS | every writing card loads and names a path the gate knows | 9 cards, 49 sections |
| PASS | a plan with a section the card does not name is refused by the audit | out-of-card section → doc.section.unknown |

## Not measured by this script

- Agent-level increment of a skill body over a single prompt (needs a live model
  run). No token/time numbers are reported here because none were produced.

## Removed with the decision-card mechanism

The old suite graded `openDecision` / `resolveDecision` / waivers / decision
minimums. That mechanism no longer exists in the product (`decisions/` is gone,
`/ros-approve` is gone, question-option and method-option minimums were card
rules), so those cases were deleted instead of being pointed at a stub. Their
place is taken by the plan-version, pass/back, rulings, lessons and
comparison cases above.

# SavedTube → Levels OpenAI key handoff

This one-time handoff enrolls **only `OPENAI_API_KEY`** as an Actions repository secret in Levels. It does not configure Vercel, change SavedTube’s research credential, or deploy either app. The exporter uses SavedTube’s repository secret (no environment binding), the pinned Levels public key, and no cross-repository token. The importer uses the operator’s existing `gh` authentication. Read access is not proof of permission to write Secrets.

## Operator gates

Merging the implementation, dispatching the export, and applying to Levels are separate approvals. The PR’s fixture job uses generated keys and does not use GitHub Secrets. The exporter is manual-only; merging doesn’t invoke it. This change does not match SavedTube’s migrations workflow path filters or invoke the separate manual Vercel research workflow. Vercel Git deploys are disabled for the PR branch only. Merging may still trigger the normal SavedTube production build from `main`; the PR does not authorize that merge.

Before an approved dispatch, fetch SavedTube `main` and verify the full SHA against the reviewed merged revision. Compare the local workflow, script and dependencies to that revision (including uncommitted changes):

```sh
git fetch origin main
SHA=$(git rev-parse origin/main)
git diff --exit-code "$SHA" -- .github/workflows/transfer-levels-openai.yml \
  scripts/transfer-levels-openai.py scripts/requirements-levels-handoff.txt
python3 -I scripts/transfer-levels-openai.py preflight --source-sha "$SHA"
```

Stop if anything differs. Preflight checks both immutable repository IDs and the same pinned owner, the destination key and key ID, and absence of the target secret. A rotated key needs a reviewed pin update and fresh export. The SavedTube runner cannot read the private Levels repository using its own token. Therefore, the operator must do this live destination check before dispatch; the runner independently verifies the SavedTube event owner, source ID, branch, reviewed SHA and destination confirmation. The importer checks both repository owners again before and after the write.

Find the source name from its immutable ID and inspect recent runs for existing evidence before dispatching. Only with approval, dispatch exactly once and capture the run ID returned by GitHub:

```sh
SOURCE=$(gh api repositories/1039424502 --jq .full_name)
gh run list --repo "$SOURCE" --workflow transfer-levels-openai.yml
# Only after approval and a successful preflight:
gh workflow run transfer-levels-openai.yml --repo "$SOURCE" --ref main \
  -f confirm_destination=1484696942 -f source_sha="$SHA"
```

Check that exact run with `gh run watch RUN_ID --repo "$SOURCE" --exit-status`. Confirm its event, attempt, workflow, full SHA and successful completion with `gh api repositories/1039424502/actions/runs/RUN_ID`. Do not guess the latest run or rerun a run with a prior artifact. The importer requires one artifact on the selected run and verifies the latest attempt, current `main`, ZIP digest, provenance and exact secret allowlist.

Use the captured run ID, attempt and SHA. First run without `--apply`:

```sh
python3 -I scripts/transfer-levels-openai.py import \
  --run-id "$RUN_ID" --attempt "$ATTEMPT" --source-sha "$SHA"
```

Only after a passing dry run and explicit write approval, repeat that exact command with `--apply`. Review the destination using `gh api repositories/1484696942/actions/secrets/OPENAI_API_KEY` (metadata only). An existing entry blocks enrollment. The importer requires HTTP 201 and agreement between direct and full inventory readback. The GitHub endpoint is an upsert, not an atomic create-only API: a concurrent writer can still race the final check. If apply fails, inspect metadata before considering a retry; the write may already have occurred. Metadata does not prove plaintext equality or OpenAI API access.

## Ciphertext handling

SavedTube is public. Assume its one-day artifact can be downloaded by others and never put ciphertext in chat or logs. It contains only a SealedBox ciphertext, the key ID, and bounded run provenance. SealedBox preserves exact UTF-8 bytes but a public-key-only importer cannot validate arbitrary ciphertext; it trusts reviewed code and authenticated GitHub run/artifact provenance. Copies of an artifact can outlive retention. Do not retain or redistribute them.

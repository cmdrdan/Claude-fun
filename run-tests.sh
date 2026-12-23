#!/usr/bin/env bash
# Runs every build's checks and reports each one.
cd "$(dirname "$0")" || exit 1
fail=0
for t in builds/*/test.mjs; do
  [ -e "$t" ] || continue
  if out=$(node "$t" 2>&1); then echo "pass  $t"; else echo "FAIL  $t"; echo "$out" | tail -20; fail=1; fi
done
exit $fail

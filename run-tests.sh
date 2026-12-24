#!/usr/bin/env bash
# Runs every build's checks and reports each one.
cd "$(dirname "$0")" || exit 1
fail=0
for t in builds/*/test.mjs; do
  [ -e "$t" ] || continue
  if out=$(node "$t" 2>&1); then echo "pass  $t"; else echo "FAIL  $t"; echo "$out" | tail -20; fail=1; fi
done
if out=$(node shelf/make.mjs --check 2>&1); then echo "pass  front page"; else echo "FAIL  front page"; echo "$out" | tail -20; fail=1; fi
exit $fail

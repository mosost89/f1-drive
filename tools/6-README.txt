Headless Pro race A/B harness (Chrome over CDP, seeded races).
node run.js SITE_DIR PORT TRACK SEED LAPS -> JSON of AI results. ab.sh ARM DIR PORT TRACK SEED writes /tmp/ab/. sum.js ARM summarises.
strategy-s34j.patch = stReprice fix on top of s34i (A/B neutral, not shipped).
Max 2 parallel runs (2 cores). Jobs only advance while a shell call is active.

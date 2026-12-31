# SPDX-License-Identifier: Apache-2.0
"""Matched-budget local optimization comparison. No external services."""
import json
import statistics
import time
from voce_quantum import solve
from voce_quantum.benchmark import compare

def main():
    rows = []
    for n in (3, 4, 6, 8):
        edges = [(i,i+1,float(1+i%3)) for i in range(n-1)] + [(0,n-1,1.5)]
        for seed in (42, 43, 44):
            for starts in (1, 2):
                t = time.perf_counter()
                result = solve(n,edges,seed=seed,shots=256,maxiter=60,starts=starts,baseline=True)
                elapsed = time.perf_counter()-t
                stats=compare(n,edges,result["counts"])
                rows.append({"n":n,"seed":seed,"starts":starts,"evaluations":result["evaluations"],
                             "optimizer_success":result["optimizer_success"],"expectation":result["expectation"],
                             "best":result["best_score"],"exact":result["exact_optimum"],
                             "optimal_fraction":stats["optimal_fraction"],"elapsed_seconds":elapsed})
    print(json.dumps({"scope":"local CPU, synthetic, same seeds, 60 evaluations maximum, 256 shots simulation",
                      "rows":rows,"summary":{str(s):{"cases":sum(r["starts"]==s for r in rows),
                       "mean_optimal_fraction":statistics.mean(r["optimal_fraction"] for r in rows if r["starts"]==s),
                       "median_seconds":statistics.median(r["elapsed_seconds"] for r in rows if r["starts"]==s),
                       "converged":sum(r["optimizer_success"] for r in rows if r["starts"]==s)}
                       for s in (1,2)}},indent=2))
if __name__ == "__main__":
    main()

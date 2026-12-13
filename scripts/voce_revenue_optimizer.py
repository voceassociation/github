"""Synthetic revenue mission planner; real dispatch requires authorised runtime receipts.
Exact classical baseline vs exact QUBO energy on a bounded binary fixture.
No external messages, customer data or QPU charges."""
import itertools,json,time
from pathlib import Path
ROOT=Path(__file__).resolve().parents[1]
def main():
    network=json.loads((ROOT/"data/voce-global-agent-network.json").read_text())
    cohorts={c["id"] for c in network["cohorts"]}
    profiles=set(network["profileIds"])
    roles=["data-analyst","data-engineer","evidence-collector","language-translator"]
    assert set(roles)<=profiles
    candidates=["china","gcc-mena","north-america","east-asia","europe-balkans","latin-america-caribbean","africa-east-south","southeast-asia-oceania"]
    assert set(candidates)<=cohorts
    # Each synthetic mission has two eligible configurations and a synthetic utility.
    specs=[("CN-registry","china","data-engineer","east-asia","data-analyst",9,6),
      ("GCC-arabic-review","gcc-mena","language-translator","africa-east-south","evidence-collector",8,5),
      ("US-CA-opportunity-review","north-america","data-analyst","europe-balkans","evidence-collector",9,7),
      ("LatAm-market-review","latin-america-caribbean","data-analyst","north-america","data-analyst",8,10),
      ("Oceania-source-review","southeast-asia-oceania","evidence-collector","east-asia","data-analyst",8,7)]
    options=[[(a+"--"+p,s),(b+"--"+q,t)] for _,a,p,b,q,s,t in specs]
    variables=[x for pair in options for x in pair]
    penalty=100
    def feasible(bits):
        return all(sum(bits[2*i:2*i+2])==1 for i in range(len(specs))) and len({variables[i][0] for i,x in enumerate(bits) if x})==sum(bits)
    def utility(bits):return sum(x*variables[i][1] for i,x in enumerate(bits))
    def energy(bits):
        return -utility(bits)+penalty*sum((sum(bits[2*i:2*i+2])-1)**2 for i in range(len(specs)))+penalty*sum(bits[i]*bits[j] for i in range(len(bits)) for j in range(i+1,len(bits)) if variables[i][0]==variables[j][0])
    start=time.perf_counter()
    classical=max((b for b in itertools.product((0,1),repeat=len(variables)) if feasible(b)),key=utility)
    cpu_ms=(time.perf_counter()-start)*1000
    start=time.perf_counter()
    qubo=min(itertools.product((0,1),repeat=len(variables)),key=energy)
    qubo_ms=(time.perf_counter()-start)*1000
    assert feasible(qubo) and utility(qubo)==utility(classical)
    assignments=[{"mission":specs[i//2][0],"slot":variables[i][0],"state":"planned_synthetic_not_dispatched"} for i,b in enumerate(qubo) if b]
    print(json.dumps({"schema":"voce.revenue.optimization.v1","data_class":"synthetic","configured_slots":network["configurationCount"],"planned_missions":assignments,"classical_optimum":utility(classical),"qubo_optimum":utility(qubo),"feasible":True,"variables":len(variables),"classical_ms":cpu_ms,"qubo_cpu_ms":qubo_ms,"qpu_jobs":0,"real_dispatch_receipts":0,"quantum_advantage":"not_tested"},indent=2))
if __name__=="__main__":main()

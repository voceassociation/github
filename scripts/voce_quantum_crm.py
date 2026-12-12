"""Quantum CRM: synthetic portfolio selection, exact CPU baseline and p=1 QAOA statevector.
No private data, hardware submission or commercial action."""
import itertools,cmath,math,json,time
# synthetic opportunity scores, resource units, region; no real leads
ITEMS=[("CN",9,3),("GCC",8,2),("US",7,2),("CA",6,1),("EU",5,2),("LATAM",4,1)]
N=len(ITEMS); CAP=6; K=3; PEN=50
# cardinality K, resource constraint encoded using 3 slack bits
M=N+3; SIZE=1<<M
def bits(i):return [(i>>j)&1 for j in range(M)]
def values(b):
    return sum(b[j]*ITEMS[j][1] for j in range(N)),sum(b[j]*ITEMS[j][2] for j in range(N)),sum(b[:N])
def energy(b):
    s,c,k=values(b); slack=sum(b[N+j]*(1<<j) for j in range(3))
    return -s+PEN*((k-K)**2+(c+slack-CAP)**2)
def valid(b):
    s,c,k=values(b);return c<=CAP and k==K
def run():
    start=time.perf_counter()
    best=max((values(b)[0] for b in itertools.product((0,1),repeat=N) if valid(b)),default=0)
    cpu_ms=(time.perf_counter()-start)*1000
    states=[bits(i) for i in range(SIZE)]; energies=[energy(b) for b in states]
    assert min(energies)==-best
    def evaluate(gamma,beta):
        a=[cmath.exp(-1j*gamma*e)/math.sqrt(SIZE) for e in energies]
        co=math.cos(beta);si=-1j*math.sin(beta)
        for j in range(M):
            step=1<<j
            for i in range(SIZE):
                if not i&step:
                    x,y=a[i],a[i|step];a[i],a[i|step]=co*x+si*y,si*x+co*y
        p=[abs(x)**2 for x in a]
        assert abs(sum(p)-1)<1e-9
        return sum(p[i]*energies[i] for i in range(SIZE)),p
    start=time.perf_counter()
    result=min(((evaluate(g,b)[0],g,b) for g in [j*math.pi/40 for j in range(1,21)] for b in [j*math.pi/20 for j in range(1,11)]),key=lambda x:x[0])
    expectation,p=evaluate(result[1],result[2])
    feasible=sum(p[i] for i,b in enumerate(states) if valid(b))
    optimal=sum(p[i] for i,b in enumerate(states) if valid(b) and values(b)[0]==best)
    print(json.dumps({"schema":"voce.quantum-crm.v1","data_class":"synthetic","opportunities":N,"binary_variables":M,"classical_optimum":best,"qubo_exact_optimum":-min(energies),"cpu_ms":cpu_ms,"qaoa_statevector_cpu_ms":(time.perf_counter()-start)*1000,"qaoa_depth":1,"grid_points":200,"expected_energy":expectation,"feasible_probability":feasible,"optimal_portfolio_probability":optimal,"physical_qpu_jobs":0,"quantum_advantage":"not_demonstrated"},indent=2))
if __name__=="__main__":run()

import os, subprocess, sys
import ray
import agentscope

@ray.remote(num_cpus=1)
def execute(offset):
    agentscope.init()
    env=dict(os.environ, VOCE_OFFSET=str(offset), VOCE_LIMIT=os.getenv("VOCE_LIMIT","10"))
    return subprocess.call([sys.executable,"scripts/voce_agent_execution_pilot.py"],env=env)

if __name__ == "__main__":
    ray.init(num_cpus=1, include_dashboard=False)
    try:
        code=ray.get(execute.remote(int(os.environ["VOCE_OFFSET"])))
    finally:
        ray.shutdown()
    sys.exit(code)

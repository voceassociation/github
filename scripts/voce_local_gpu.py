"""List or start an installed llama.cpp GPU server behind VOCE's local adapter."""
import argparse
import os
from pathlib import Path
import re
import shutil
import subprocess

def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--server", default="llama-server", help="GPU-enabled llama.cpp executable")
    commands = parser.add_subparsers(dest="action", required=True)
    commands.add_parser("list")
    serve = commands.add_parser("serve")
    serve.add_argument("--device", required=True, help="One device ID from list")
    serve.add_argument("--model", type=Path, required=True, help="Local GGUF model")
    serve.add_argument("--alias", required=True, help="Model identifier expected by the local adapter")
    serve.add_argument("--port", type=int, required=True, help="Local adapter port")
    args = parser.parse_args()
    server = shutil.which(args.server)
    if not server:
        parser.exit(2, "GPU-enabled llama-server executable unavailable\n")
    devices = subprocess.run([server, "--list-devices"], stdout=subprocess.PIPE, stderr=subprocess.STDOUT, text=True)
    if devices.returncode:
        parser.exit(1, devices.stdout)
    if args.action == "list":
        print(devices.stdout, end="")
        return
    if not 1 <= args.port <= 65535 or not args.model.is_file() or not args.alias.strip():
        parser.error("Provide an existing model, nonempty alias and valid port")
    if not re.fullmatch(r"[A-Za-z][\w.-]*", args.device) or args.device.lower().startswith("cpu"):
        parser.error("Select one GPU identifier from list")
    if not re.search(r"(?m)^\s*" + re.escape(args.device) + r":\s", devices.stdout):
        parser.error("Requested device was not enumerated by this llama.cpp installation")
    os.execv(server, [server, "--host","127.0.0.1","--port",str(args.port),"-m",str(args.model.resolve()),
                      "--alias",args.alias,"--device",args.device,"--split-mode","none","-ngl","99","--jinja"])

if __name__ == "__main__":
    main()

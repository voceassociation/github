"""Independent runner only. Do not run from a candidate checkout."""
import hashlib, json, os, socket, subprocess, sys
from pathlib import Path
from service import controls, read, require, secure

def promote(root, command, artifact, mode):
    require(mode in ('verify','consume'))
    secure(root)
    c=controls(root)
    release=c['release']
    request={k:release[k] for k in ['pr','headSha','baseSha','target','artifactSha256']}
    request['operation']=mode
    # The independent publisher accepts only the verified bytes on stdin.
    # No candidate shell, command, checkout or dependency installation.
    payload=artifact.read_bytes()
    require(hashlib.sha256(payload).hexdigest()==release['artifactSha256'])
    if mode=='consume':
        require(command.is_file() and not command.is_symlink())
        secure(command)
        require(hashlib.sha256(command.read_bytes()).hexdigest()==c['publisherSha256'])
    with socket.socket(socket.AF_UNIX) as client:
        client.settimeout(10)
        client.connect(str(root/'argos.sock'))
        client.sendall(json.dumps(request).encode()+b'\n')
        reply=json.loads(client.makefile('rb').readline(4097))
    require(reply.get('decision')==('consumed' if mode=='consume' else 'verified'))
    require(controls(root)==c)
    if mode=='consume':
        subprocess.run([str(command),release['target'],release['headSha'],release['artifactSha256']],
                       input=payload,check=True,cwd=root)
    print(json.dumps(reply))

if __name__=='__main__':
    mode,folder=sys.argv[1:]
    root=Path(folder).absolute()
    promote(root,root/'publish',root/'artifact',mode)

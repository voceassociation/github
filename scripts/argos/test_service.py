import base64, concurrent.futures, hashlib, json, os, socket, subprocess, sys, tempfile, time
from pathlib import Path
from datetime import datetime, timezone
from cryptography.hazmat.primitives.asymmetric.ed25519 import Ed25519PrivateKey
from cryptography.hazmat.primitives import serialization

def run():
    with tempfile.TemporaryDirectory() as folder:
        root=Path(folder)
        os.umask(0o077)
        key=Ed25519PrivateKey.generate()
        pub=key.public_key()
        fmt=serialization.PublicFormat.SubjectPublicKeyInfo
        pin=hashlib.sha256(pub.public_bytes(serialization.Encoding.DER,fmt)).hexdigest()
        (root/'public.pem').write_bytes(pub.public_bytes(serialization.Encoding.PEM,fmt))
        service=root/'fixture.py'
        original=Path(__file__).with_name('service.py').read_text()
        service.write_text(original.replace('819deea2db70ddf58efa9e15b07b746299f2b1916c7c906dd4be6583800b783c',pin))
        for module in ('service.py','promote.py'):
            (root/module).write_text(Path(__file__).with_name(module).read_text().replace('819deea2db70ddf58efa9e15b07b746299f2b1916c7c906dd4be6583800b783c',pin))
        publisher=root/'publish'
        publisher.write_text('#!/bin/sh\ncat >> receipts\n')
        publisher.chmod(0o700)
        artifact=root/'artifact'
        artifact.write_bytes(b'fixture')
        now=int(time.time())
        def stamp(t):
            return datetime.fromtimestamp(t,timezone.utc).strftime('%Y-%m-%dT%H:%M:%SZ')
        ci=[dict(runId=i,conclusion='success',artifactSha256=str(i)*64) for i in [1,2]]
        ci[0]['artifactSha256']=hashlib.sha256(artifact.read_bytes()).hexdigest()
        req=dict(pr=152,headSha='a'*40,baseSha='b'*40,target='voce-agent-federation',artifactSha256=ci[0]['artifactSha256'])
        rel=dict(**req,repository='voceassociation/github',scope='durable-rotation-release',ci=ci)
        c=dict(publisherSha256=hashlib.sha256(publisher.read_bytes()).hexdigest(),active=True,epoch=1,fingerprint=pin,checked=now,validUntil=now+240,ledgerCommit='c'*40,
               revokedKeys=[],revokedNonces=[],release=rel)
        verdict={k:v for k,v in rel.items() if k not in ('target','artifactSha256')}
        verdict.update(schema='voce-argos-release-v1',verdict='PASS',anomalies=[],evidence=['https://github.com/voceassociation/github/pull/152'],
                       issuedAt=stamp(now-2),expiresAt=stamp(now+120),nonce='d'*32)
        path=root/'ledger'/c['ledgerCommit']/'verdicts'/'152'/('a'*40+'.json')
        path.parent.mkdir(parents=True)
        def sign(**changes):
            msg=json.dumps({**verdict,**changes})
            sig=base64.urlsafe_b64encode(key.sign(msg.encode())).decode().rstrip('=')
            path.write_text(json.dumps(dict(payload=msg,signature=sig)))
        def trust(**changes):
            (root/'trust.json').write_text(json.dumps({**c,**changes}))
        def call(op='consume',**changes):
            if '--stdio' in sys.argv:
                data=json.dumps({**req,'operation':op,**changes}).encode()+b'\n'
                return json.loads(subprocess.check_output([sys.executable,str(service),'stdio',folder],input=data))['decision']
            with socket.socket(socket.AF_UNIX) as client:
                client.settimeout(10)
                client.connect(str(root/'argos.sock'))
                client.sendall(json.dumps({**req,'operation':op,**changes}).encode()+b'\n')
                return json.loads(client.makefile('rb').readline())['decision']
        def start():
            if '--stdio' in sys.argv:
                return None
            proc=subprocess.Popen([sys.executable,str(service),'serve',folder])
            for _ in range(200):
                try:
                    call('invalid')
                    return proc
                except (FileNotFoundError, ConnectionRefusedError):
                    time.sleep(.02)
            proc.kill()
            raise RuntimeError('service not ready')
        subprocess.run([sys.executable,str(service),'init',folder],check=True)
        proc=start()
        try:
            assert call()=='denied'
            trust()
            assert call()=='denied'
            sign()
            path.write_text(path.read_text().replace('PASS','FAIL'))
            assert call()=='denied'
            for diff in [dict(scope='fixture-only'),dict(pr=171),dict(expiresAt=stamp(now-1)),
                         dict(issuedAt=stamp(now+20)),dict(expiresAt=stamp(now+86401)),dict(anomalies=['hold']),
                         dict(ci=ci[:1]),dict(verdict='REVOKED'),dict(baseSha='e'*40),dict(headSha='e'*40)]:
                sign(**diff)
                assert call()=='denied',diff
            sign()
            assert call(target='voce-compute-trial')=='denied'
            assert call(pr=171)=='denied'
            sign(ci=[{**ci[0],'scope':'invalid-scope'},ci[1]])
            assert call()=='denied'
            sign()
            assert call(artifactSha256='9'*64)=='denied'
            assert call('verify')=='verified'
            trust(epoch=2,revokedKeys=[pin])
            assert call()=='denied'
            trust()
            assert call()=='denied'
            trust(epoch=3,revokedNonces=[verdict['nonce']])
            assert call()=='denied'
            sign(nonce='f'*32)
            assert call('verify')=='verified'
            with concurrent.futures.ThreadPoolExecutor(5) as pool:
                results=list(pool.map(lambda _:call(),range(16)))
            assert results.count('consumed')==1 and results.count('denied')==15
            if proc:
                proc.kill()
                proc.wait()
            proc=start()
            assert call()=='denied'
            assert call('verify')=='denied'
            sign(nonce='e'*32)
            assert call('verify')=='verified'
            if proc:
                def promote(mode):
                    return subprocess.run([sys.executable,str(root/'promote.py'),mode,folder],capture_output=True).returncode
                assert promote('verify')==0 and not (root/'receipts').exists()
                artifact.write_bytes(b'changed')
                assert promote('consume')!=0
                artifact.write_bytes(b'fixture')
                assert promote('consume')==0
                proc.kill()
                proc.wait()
                proc=start()
                assert promote('consume')!=0 and (root/'receipts').read_bytes()==b'fixture'
                print("PASS protected client to fixture publisher, artifact binding and restart")
            (root/'state.sqlite').unlink()
            assert call()=='denied'
            print('PASS persistent CLI reopen' if not proc else 'PASS isolated Ed25519 service, missing/wrong evidence, revocation, rollback, 1/16 consumed, SIGKILL and restart, replay and missing database denied')
            # A fully matching, correctly signed PR171 fixture must still be rejected
            # by the legacy single-signature service (no reliance on missing files).
            import importlib.util
            spec=importlib.util.spec_from_file_location('legacy_fixture',service)
            legacy=importlib.util.module_from_spec(spec)
            spec.loader.exec_module(legacy)
            badrel={**rel,'pr':171,'scope':'mcp-excellence-predictive-intelligence','target':'github'}
            badverdict={**verdict,'pr':171,'scope':badrel['scope']}
            badmsg=json.dumps(badverdict)
            badpath=path.parent.parent/'171'/path.name
            badpath.parent.mkdir()
            badpath.write_text(json.dumps(dict(payload=badmsg,signature=base64.urlsafe_b64encode(key.sign(badmsg.encode())).decode().rstrip('='))))
            badreq={**req,'pr':171,'target':'github','operation':'verify'}
            try:
                legacy.check(root,badreq,{**c,'release':badrel})
            except ValueError:
                print('PASS legacy single-signature PR171 denied despite matching valid fixture')
            else:
                raise AssertionError('Legacy service must not authorize MCP PR171')
        finally:
            if proc:
                proc.kill()
                proc.wait()

if __name__=='__main__':
    if not __debug__:
        raise RuntimeError('assertions required')
    run()

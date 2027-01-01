"""Read-only PingXD MCP capability discovery. No diagnostics or quota consumption requested."""
import argparse
import http.client
import json
import os
import re
import ssl
import sys
import time

HOST = 'api.pingxd.com'
PATH = '/mcp'
MAX_BYTES = 262144
LEGACY = '2025-11-25'
STATELESS = '2026-07-28'
IDENTIFIER = re.compile(r'^[A-Za-z_][A-Za-z0-9_.-]{0,79}$')


class DiscoveryError(Exception):
    pass


def safe_name(value):
    return (isinstance(value, str) and IDENTIFIER.fullmatch(value) is not None
            and 'pxd_live_' not in value.lower())


def envelope(raw, request_id):
    try:
        obj = json.loads(raw)
    except (ValueError, UnicodeError):
        raise DiscoveryError('invalid-json') from None
    if not isinstance(obj, dict) or obj.get('jsonrpc') != '2.0' or type(obj.get('id')) is not int or obj['id'] != request_id:
        raise DiscoveryError('invalid-rpc-envelope')
    if 'error' in obj or not isinstance(obj.get('result'), dict):
        raise DiscoveryError('rpc-error')
    return obj['result']


def read_response(response, request_id):
    media = response.getheader('Content-Type', '').split(';')[0].strip().lower()
    if media == 'application/json':
        data = response.read(MAX_BYTES + 1)
        if len(data) > MAX_BYTES:
            raise DiscoveryError('oversize-response')
        return envelope(data, request_id)
    if media != 'text/event-stream':
        raise DiscoveryError('unexpected-content-type')
    total, deadline, parts = 0, time.monotonic() + 15, []
    while total <= MAX_BYTES and time.monotonic() <= deadline:
        line = response.readline(MAX_BYTES - total + 1)
        if not line:
            break
        total += len(line)
        if total > MAX_BYTES:
            break
        if line.startswith(b'data:'):
            parts.append(line[5:].strip())
        elif not line.strip() and parts:
            data = b'\n'.join(parts)
            parts = []
            try:
                candidate = json.loads(data)
            except (ValueError, UnicodeError):
                raise DiscoveryError('invalid-sse-event') from None
            if isinstance(candidate, dict) and candidate.get('id') == request_id:
                return envelope(data, request_id)
    raise DiscoveryError('incomplete-or-oversize-sse')


class Client:
    def __init__(self, key, protocol=LEGACY, connection_factory=None, *, quota_enabled=False, history_enabled=False):
        if not isinstance(key, str) or not key.startswith('pxd_live_') or not re.fullmatch(r'[A-Za-z0-9_-]{20,160}', key):
            raise DiscoveryError('missing-or-invalid-secret')
        if protocol not in (LEGACY, STATELESS):
            raise DiscoveryError('unsupported-protocol')
        self._key, self.protocol, self.session, self.counter = key, protocol, None, 0
        if quota_enabled is True and history_enabled is True:
            raise DiscoveryError('mutually-exclusive-read-modes')
        self._quota_enabled = quota_enabled is True and protocol == LEGACY
        self._history_enabled = history_enabled is True and protocol == LEGACY
        self._history_ready = False
        self._history_attempted = False
        self._quota_ready = False
        self._quota_attempted = False
        self._factory = connection_factory or (lambda: http.client.HTTPSConnection(HOST, timeout=12, context=ssl.create_default_context()))

    def request(self, method, params=None, notification=False):
        # No arbitrary RPC or diagnostic calls; only the exact quota query after discovery.
        if method == 'tools/call':
            if notification:
                raise DiscoveryError('method-not-allowed')
            if (self._quota_enabled and self._quota_ready and not self._quota_attempted
                    and params == {'name': 'pingxd_get_quota', 'arguments': {}}):
                self._quota_attempted = True
            elif (self._history_enabled and self._history_ready and not self._history_attempted
                    and params == {'name': 'pingxd_get_history', 'arguments': {'page': 1, 'limit': 25}}):
                self._history_attempted = True
            else:
                raise DiscoveryError('method-not-allowed')
        elif method not in ('initialize', 'notifications/initialized', 'tools/list'):
            raise DiscoveryError('method-not-allowed')
        self.counter += 1
        if self.counter > (4 if self._quota_enabled or self._history_enabled else 3):
            raise DiscoveryError('request-budget-exhausted')
        payload = {'jsonrpc': '2.0', 'method': method}
        if not notification:
            payload['id'] = self.counter
        if params is not None:
            payload['params'] = params
        headers = {'Authorization': 'Bearer ' + self._key, 'Content-Type': 'application/json',
                   'Accept': 'application/json, text/event-stream', 'User-Agent': 'VOCE-PingXD-discovery/1.0'}
        if method != 'initialize':
            headers['MCP-Protocol-Version'] = self.protocol
        if self.protocol == STATELESS:
            headers['Mcp-Method'] = method
        if self.session:
            headers['Mcp-Session-Id'] = self.session
        conn = self._factory()
        try:
            conn.request('POST', PATH, body=json.dumps(payload).encode(), headers=headers)
            response = conn.getresponse()
            if notification:
                if response.status != 202:
                    raise DiscoveryError('notification-not-accepted')
                return None
            if response.status != 200:
                raise DiscoveryError('http-' + str(response.status))
            result = read_response(response, self.counter)
            if method == 'initialize':
                session = response.getheader('Mcp-Session-Id')
                if session and (len(session) > 256 or any(not 0x21 <= ord(c) <= 0x7e for c in session)):
                    raise DiscoveryError('invalid-session')
                self.session = session
            return result
        except (OSError, http.client.HTTPException, ValueError):
            # Never print server bodies, request headers, exceptions or credentials.
            raise DiscoveryError('transport-error') from None
        finally:
            conn.close()

    def discover(self):
        if self.protocol == LEGACY:
            result = self.request('initialize', {'protocolVersion': LEGACY, 'capabilities': {},
                'clientInfo': {'name': 'VOCE-PingXD-discovery', 'version': '1.0.0'}})
            version = result.get('protocolVersion')
            if version not in ('2024-11-05', '2025-03-26', '2025-06-18', LEGACY):
                raise DiscoveryError('unsupported-server-protocol')
            self.protocol = version
            if not isinstance(result.get('capabilities'), dict) or 'tools' not in result['capabilities']:
                raise DiscoveryError('tools-capability-absent')
            self.request('notifications/initialized', notification=True)
            result = self.request('tools/list', {})
        else:
            result = self.request('tools/list', {'_meta': {
                'io.modelcontextprotocol/protocolVersion': STATELESS,
                'io.modelcontextprotocol/clientCapabilities': {},
                'io.modelcontextprotocol/clientInfo': {'name': 'VOCE-PingXD-discovery', 'version': '1.0.0'}}})
        catalog = summarize(result, self.protocol, self._key)
        self._quota_ready = catalog['catalog_complete'] and any(
            t['name'] == 'pingxd_get_quota' and not t['fields'] and not t['required']
            for t in catalog['tools'])
        self._history_ready = catalog['catalog_complete'] and any(
            t['name'] == 'pingxd_get_history' and t['fields'] == ['limit', 'page'] and not t['required']
            for t in catalog['tools'])
        return catalog


def summarize(result, protocol, key):
    tools = result.get('tools')
    if not isinstance(tools, list) or not 1 <= len(tools) <= 100:
        raise DiscoveryError('invalid-tool-catalog')
    names, output = set(), []
    for tool in tools:
        if not isinstance(tool, dict):
            raise DiscoveryError('invalid-tool')
        name, schema = tool.get('name'), tool.get('inputSchema')
        if not safe_name(name) or key in name or name in names or not isinstance(schema, dict) or schema.get('type') != 'object':
            raise DiscoveryError('invalid-tool-or-schema')
        properties, required = schema.get('properties', {}), schema.get('required', [])
        if not isinstance(properties, dict) or not isinstance(required, list) or any(not safe_name(p) or key in p for p in properties) or any(not isinstance(p, str) or p not in properties for p in required):
            raise DiscoveryError('invalid-tool-fields')
        names.add(name)
        annotations = tool.get('annotations')
        output.append({'name': name, 'fields': sorted(properties), 'required': sorted(set(required)),
                       'read_only_hint': isinstance(annotations, dict) and annotations.get('readOnlyHint') is True})
    # Partial catalogs are not a complete capability claim; no unbounded pagination.
    return {'provider': 'PingXD', 'endpoint': 'https://' + HOST + PATH, 'protocol': protocol,
            'connection': 'catalog-verified', 'catalog_complete': not bool(result.get('nextCursor')),
            'tool_count': len(output), 'tools': sorted(output, key=lambda item: item['name']),
            'diagnostic_calls': 0, 'quota_verified': False, 'regional_measurements': 0,
            'prediction_ready': False}


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--protocol', choices=[LEGACY, STATELESS], default=LEGACY)
    args = parser.parse_args()
    try:
        result = Client(os.environ.get('PINGXD_API_KEY'), args.protocol).discover()
    except DiscoveryError as err:
        print(json.dumps({'provider': 'PingXD', 'connection': 'unverified', 'reason': str(err), 'diagnostic_calls': 0}))
        return 1
    print(json.dumps(result, indent=2))
    return 0


if __name__ == '__main__':
    sys.exit(main())

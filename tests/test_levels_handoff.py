import base64
import copy
import hashlib
import importlib.util
import io
import json
from pathlib import Path
import os
import stat
import subprocess
import tempfile
import unittest
from unittest.mock import patch
import zipfile

from nacl.public import PrivateKey, SealedBox

ROOT = Path(__file__).resolve().parents[1]
SPEC = importlib.util.spec_from_file_location('handoff', ROOT / 'scripts/transfer-levels-openai.py')
assert SPEC is not None and SPEC.loader is not None
h = importlib.util.module_from_spec(SPEC)
SPEC.loader.exec_module(h)
SHA = 'a' * 40
PROOF = h.evidence(12, 1, SHA)
ARTIFACTS = f'{h.SRC}/actions/runs/12/artifacts?per_page=100'
ZIP = f'{h.SRC}/actions/artifacts/13/zip'
RUN = f'{h.SRC}/actions/runs/12'
INVENTORY = f'{h.SECRETS}?per_page=100'
ENTRY = f'{h.SECRETS}/{h.NAME}'
KEY = f'{h.SECRETS}/public-key'
TIMES = dict(created_at='2026-01-01T10:00:00Z', updated_at='2026-01-01T10:00:00Z')
CIPHER = base64.b64encode(bytes(49)).decode()
EXISTING = dict(name='UNRELATED', **TIMES)


def bundle():
    return dict(evidence=PROOF.copy(), key_id=h.KEY_ID, secrets={h.NAME: CIPHER})


def archive(bundle_bytes, names=(h.MEMBER,)):
    buf = io.BytesIO()
    with zipfile.ZipFile(buf, 'w', compression=zipfile.ZIP_DEFLATED) as z:
        for name in names:
            z.writestr(name, bundle_bytes)
    return buf.getvalue()


class API:
    def __init__(self):
        self.puts = []
        self.reads = []
        self.routes = {
            h.SRC: dict(id=h.SOURCE, owner=dict(id=h.OWNER), private=False, default_branch='main'),
            f'{h.SRC}/branches/main': dict(name='main', commit=dict(sha=SHA)),
            f'{h.SRC}/actions/workflows/{h.WORKFLOW}': dict(id=14, state='active', path=f'.github/workflows/{h.WORKFLOW}'),
            RUN: dict(id=12, run_attempt=1, workflow_id=14, head_branch='main', head_sha=SHA,
                      path=f'.github/workflows/{h.WORKFLOW}', event='workflow_dispatch', status='completed',
                      conclusion='success', repository=dict(id=h.SOURCE), head_repository=dict(id=h.SOURCE)),
            h.DST: dict(id=h.DEST, owner=dict(id=h.OWNER), name='levels-runway', private=True,
                        fork=False, is_template=False),
            KEY: dict(key_id=h.KEY_ID, key=h.PUBLIC_KEY),
            INVENTORY: [dict(total_count=1, secrets=[EXISTING.copy()])],
        }
        self.fix_archive(archive(json.dumps(bundle()).encode()))

    def fix_archive(self, raw):
        self.routes[ZIP] = raw
        self.routes[ARTIFACTS] = [dict(total_count=1, artifacts=[dict(
            id=13, name='levels-openai-encrypted-12-1', expired=False, size_in_bytes=len(raw),
            digest='sha256:' + hashlib.sha256(raw).hexdigest(), workflow_run=dict(
                id=12, head_sha=SHA, head_branch='main', repository_id=h.SOURCE, head_repository_id=h.SOURCE))])]

    def request(self, uri, *, payload=None, pages=False, binary=False):
        if payload is not None:
            self.puts.append((uri, payload))
            self.routes[ENTRY] = dict(name=h.NAME, **TIMES)
            self.routes[INVENTORY] = [dict(total_count=2, secrets=[EXISTING.copy(), self.routes[ENTRY].copy()])]
            return None
        self.reads.append((uri, pages, binary))
        return copy.deepcopy(self.routes[uri])


class HandoffTests(unittest.TestCase):
    def setUp(self):
        environment = patch.dict(os.environ, {'GITHUB_ACTIONS': 'false'})
        environment.start()
        self.addCleanup(environment.stop)

    @staticmethod
    def export_env(root):
        return dict(GITHUB_REPOSITORY_ID=str(h.SOURCE), HANDOFF_OWNER_ID=str(h.OWNER),
                    GITHUB_EVENT_NAME='workflow_dispatch', GITHUB_REF='refs/heads/main',
                    CONFIRM_DESTINATION=str(h.DEST), REVIEWED_SHA=SHA, GITHUB_SHA=SHA,
                    GITHUB_RUN_ID='12', GITHUB_RUN_ATTEMPT='1', RUNNER_TEMP=root,
                    OPENAI_API_KEY='fixture π 雪\r\n')

    def test_roundtrip_exact_utf8_crlf_and_private_output(self):
        key = PrivateKey.generate()
        with tempfile.TemporaryDirectory() as root, patch.object(h, 'PUBLIC_KEY', base64.b64encode(bytes(key.public_key)).decode()):
            env = self.export_env(root)
            h.export(env)
            path = Path(root) / h.OUTPUT / h.MEMBER
            result = json.loads(path.read_bytes())
            self.assertEqual(set(result['secrets']), {h.NAME})
            ciphertext = SealedBox(key).decrypt(base64.b64decode(result['secrets'][h.NAME]))
            self.assertEqual(ciphertext, env[h.NAME].encode())
            self.assertEqual(stat.S_IMODE(path.stat().st_mode), 0o600)
            self.assertEqual(stat.S_IMODE(path.parent.stat().st_mode), 0o700)
            with self.assertRaises(FileExistsError):
                h.export(env)

    def test_export_ref_owner_value_and_sha_guards(self):
        bad = {'GITHUB_REF': 'refs/heads/other', 'HANDOFF_OWNER_ID': '111', 'REVIEWED_SHA': 'b'*40,
               'CONFIRM_DESTINATION': '1', 'GITHUB_EVENT_NAME': 'pull_request', h.NAME: ''}
        with tempfile.TemporaryDirectory() as root:
            for k, v in bad.items():
                with self.subTest(k=k), self.assertRaises(h.HandoffError):
                    h.export(self.export_env(root) | {k: v})
            self.assertFalse((Path(root) / h.OUTPUT).exists())

    def test_output_rejects_symlinked_ancestor_and_final(self):
        with tempfile.TemporaryDirectory() as root:
            path = Path(root)
            (path / 'real' / 'nested').mkdir(parents=True)
            (path / 'alias').symlink_to(path / 'real', target_is_directory=True)
            with self.assertRaises(OSError):
                h.export(self.export_env(str(path / 'alias' / 'nested')))
            (path / h.OUTPUT).symlink_to(path / 'real', target_is_directory=True)
            with self.assertRaises(OSError):
                h.export(self.export_env(root))
            self.assertEqual(list((path / 'real' / 'nested').iterdir()), [])

    def test_preflight_then_dry_run_and_single_scoped_put(self):
        api = API()
        h.preflight(api, SHA)
        h.import_bundle(api, PROOF)
        self.assertEqual(api.puts, [])
        self.assertIn((ZIP, False, True), api.reads)
        h.import_bundle(api, PROOF, apply=True)
        self.assertEqual(api.puts, [(ENTRY, dict(encrypted_value=CIPHER, key_id=h.KEY_ID))])
        self.assertIn((ENTRY, False, False), api.reads)
        with self.assertRaises(h.HandoffError):
            h.import_bundle(api, PROOF, apply=True)
        self.assertEqual(len(api.puts), 1)

    def test_invalid_run_and_destination_have_no_write(self):
        for uri, key, value in [(RUN, 'run_attempt', 2), (RUN, 'workflow_id', 15),
                                (RUN, 'event', 'push'), (RUN, 'conclusion', 'failure'),
                                (RUN, 'head_repository', dict(id=2)), (h.SRC, 'owner', dict(id=2)),
                                (h.DST, 'owner', dict(id=2)), (KEY, 'key', CIPHER)]:
            with self.subTest(uri=uri, key=key):
                api = API()
                api.routes[uri][key] = value
                with self.assertRaises(h.HandoffError):
                    h.import_bundle(api, PROOF, apply=True)
                self.assertEqual(api.puts, [])

    def test_rechecks_ownership_and_run_before_write(self):
        for uri, path, value in [(h.DST, 'owner', dict(id=2)), (RUN, 'run_attempt', 2),
                                 (KEY, 'key_id', 'other')]:
            with self.subTest(uri=uri):
                api = API()
                request = api.request

                def change(endpoint, **kwargs):
                    if endpoint == uri and any(read[0] == uri for read in api.reads):
                        api.routes[uri][path] = value
                    return request(endpoint, **kwargs)

                with patch.object(api, 'request', side_effect=change), self.assertRaises(h.HandoffError):
                    h.import_bundle(api, PROOF, apply=True)
                self.assertEqual(api.puts, [])

    def test_refuses_missing_duplicate_or_changed_inventory(self):
        for pages in [[dict(total_count=2, secrets=[EXISTING])],
                      [dict(total_count=2, secrets=[EXISTING]), dict(total_count=2, secrets=[EXISTING])],
                      [dict(total_count=1, secrets=[EXISTING]), dict(total_count=2, secrets=[])]]:
            api = API()
            api.routes[INVENTORY] = pages
            with self.assertRaises(h.HandoffError):
                h.import_bundle(api, PROOF, apply=True)
            self.assertEqual(api.puts, [])
        api = API()
        request = api.request

        def concurrent(endpoint, **kwargs):
            if endpoint == INVENTORY and any(read[0] == INVENTORY for read in api.reads):
                api.routes[INVENTORY][0]['secrets'][0]['updated_at'] = '2026-01-02T10:00:00Z'
            return request(endpoint, **kwargs)

        with patch.object(api, 'request', side_effect=concurrent), self.assertRaises(h.HandoffError):
            h.import_bundle(api, PROOF, apply=True)
        self.assertEqual(api.puts, [])

    def test_bad_bundle_members_and_allowlist(self):
        valid = json.dumps(bundle()).encode()
        bad = [archive(valid, ('../bundle.json',)), archive(valid, ('bundle.json', 'extra')),
               archive(b'{"key_id": 1, "key_id":2}'),
               archive(json.dumps(bundle() | {'secrets': {h.NAME: CIPHER, 'OTHER': CIPHER}}).encode()),
               archive(json.dumps(bundle() | {'secrets': {h.NAME: 'short'}}).encode()),
               archive(json.dumps(bundle() | {'evidence': PROOF | {'attempt': True}}).encode())]
        symlink = zipfile.ZipInfo(h.MEMBER)
        symlink.create_system = 3
        symlink.external_attr = (stat.S_IFLNK | 0o777) << 16
        bad.append(archive(valid, (symlink,)))
        for raw in bad:
            api = API()
            api.fix_archive(raw)
            with self.assertRaises((h.HandoffError, ValueError)):
                h.import_bundle(api, PROOF, apply=True)
            self.assertEqual(api.puts, [])

    def test_rejects_digest_and_artifact_binding(self):
        for field, value in [('digest', 'sha256:' + '0'*64), ('expired', True), ('workflow_run', {'id': 42})]:
            api = API()
            api.routes[ARTIFACTS][0]['artifacts'][0][field] = value
            with self.assertRaises(h.HandoffError):
                h.import_bundle(api, PROOF, apply=True)
            self.assertEqual(api.puts, [])

    def test_readback_disagreement_no_retry(self):
        api = API()
        request = api.request

        def stale(endpoint, **kwargs):
            if endpoint == ENTRY and not kwargs.get('payload'):
                return dict(name=h.NAME, **(TIMES | {'updated_at': '2026-02-01T10:00:00Z'}))
            return request(endpoint, **kwargs)

        with patch.object(api, 'request', side_effect=stale), self.assertRaises(h.HandoffError):
            h.import_bundle(api, PROOF, apply=True)
        self.assertEqual(len(api.puts), 1)

    def test_transport_put_requires_201_and_uses_stdin_only(self):
        payload = dict(encrypted_value=CIPHER, key_id=h.KEY_ID)
        with patch.dict(os.environ, {h.NAME: 'unused-fixture', 'GH_DEBUG': 'api'}):
            for status in (201, 204):
                result = subprocess.CompletedProcess([], 0, f'HTTP/2.0 {status}\r\n'.encode(), b'')
                with patch.object(h.subprocess, 'run', return_value=result) as run:
                    if status == 201:
                        h.GitHub().request(ENTRY, payload=payload)
                    else:
                        with self.assertRaises(h.HandoffError):
                            h.GitHub().request(ENTRY, payload=payload)
                    args = run.call_args.args[0]
                    self.assertEqual(args[-2:], ['--input', '-'])
                    self.assertNotIn(CIPHER, args)
                    self.assertEqual(json.loads(run.call_args.kwargs['input']), payload)
                    self.assertNotIn(h.NAME, run.call_args.kwargs['env'])
                    self.assertNotIn('GH_DEBUG', run.call_args.kwargs['env'])

    def test_local_only(self):
        api = API()
        with patch.dict(os.environ, {'GITHUB_ACTIONS': 'true'}):
            with self.assertRaises(h.HandoffError):
                h.preflight(api, SHA)
            with self.assertRaises(h.HandoffError):
                h.import_bundle(api, PROOF, apply=True)
        self.assertEqual(api.reads, [])

    def test_workflow_binds_only_one_secret_and_only_manual_trigger(self):
        workflow = (ROOT / '.github/workflows' / h.WORKFLOW).read_text()
        self.assertEqual(workflow.split('on:\n', 1)[1].split('permissions:\n', 1)[0].splitlines()[0], '  workflow_dispatch:')
        for trigger in ('pull_request', 'workflow_call', 'push', 'schedule'):
            self.assertNotIn(f'  {trigger}:', workflow)
        self.assertEqual(workflow.count('secrets.'), 1)
        self.assertIn('secrets.OPENAI_API_KEY', workflow)
        self.assertIn('retention-days: 1', workflow)
        self.assertIn('archive: true', workflow)
        self.assertIn('--require-hashes', workflow)


if __name__ == '__main__':
    unittest.main()

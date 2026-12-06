#!/usr/bin/env python3
"""SavedTube → Levels, encrypted-only repository Secret handoff."""
import argparse
import base64
from datetime import datetime
import hashlib
import io
import json
import os
from pathlib import Path
import re
import stat
import subprocess
import zipfile

SOURCE = 1039424502
DEST = 1484696942
OWNER = 4308399
KEY_ID = '3380204578043523366'
PUBLIC_KEY = 'lKNMeqSDWdpVNenwy2J0SwRa8n7ZTkqG/rziE16CKiI='
NAME = 'OPENAI_API_KEY'
WORKFLOW = 'transfer-levels-openai.yml'
OUTPUT = 'levels-openai-handoff'
MEMBER = 'bundle.json'
LIMIT = 70000
SECRET_LIMIT = 48000
SRC = f'repositories/{SOURCE}'
DST = f'repositories/{DEST}'
SECRETS = f'{DST}/actions/secrets'


class HandoffError(Exception):
    pass


def require(condition, reason):
    if not condition:
        raise HandoffError(reason)


def strict_json(raw):
    def pairs(items):
        result = {}
        for key, value in items:
            require(key not in result, 'duplicate JSON key')
            result[key] = value
        return result

    def reject_constant(_):
        raise HandoffError('invalid JSON constant')

    return json.loads(raw.decode('utf-8'), object_pairs_hook=pairs, parse_constant=reject_constant)


def b64(value, minimum, maximum):
    require(isinstance(value, str), 'invalid base64 type')
    data = base64.b64decode(value, validate=True)
    require(minimum <= len(data) <= maximum and base64.b64encode(data).decode() == value,
            'invalid base64 or decoded length')
    return data


def evidence(run_id, attempt, sha):
    require(type(run_id) is int and 0 < run_id < 2**63 and
            type(attempt) is int and 0 < attempt < 2**31 and
            isinstance(sha, str) and re.fullmatch('[0-9a-f]{40}', sha), 'invalid run identity')
    return dict(repository_id=SOURCE, destination_id=DEST, owner_id=OWNER,
                run_id=run_id, attempt=attempt, sha=sha)


def publish(root, bundle):
    # Walk lexical ancestors without following links; never reuse an output directory.
    path = Path(root)
    require(path.is_absolute() and '..' not in path.parts, 'unsafe output path')
    directory = os.O_RDONLY | os.O_DIRECTORY | os.O_NOFOLLOW
    fd = os.open('/', directory)
    try:
        for part in path.parts[1:]:
            child = os.open(part, directory, dir_fd=fd)
            os.close(fd)
            fd = child
        os.mkdir(OUTPUT, 0o700, dir_fd=fd)
        private = os.open(OUTPUT, directory, dir_fd=fd)
        try:
            pending = os.open('.pending', os.O_WRONLY | os.O_CREAT | os.O_EXCL | os.O_NOFOLLOW,
                              0o600, dir_fd=private)
            with os.fdopen(pending, 'w', encoding='ascii') as stream:
                json.dump(bundle, stream, separators=(',', ':'))
                stream.flush()
                os.fsync(stream.fileno())
            os.replace('.pending', MEMBER, src_dir_fd=private, dst_dir_fd=private)
        finally:
            os.close(private)
    finally:
        os.close(fd)


def export(env):
    require(env.get('GITHUB_REPOSITORY_ID') == str(SOURCE) and
            env.get('HANDOFF_OWNER_ID') == str(OWNER) and
            env.get('GITHUB_EVENT_NAME') == 'workflow_dispatch' and
            env.get('GITHUB_REF') == 'refs/heads/main' and
            env.get('CONFIRM_DESTINATION') == str(DEST) and
            env.get('REVIEWED_SHA') == env.get('GITHUB_SHA'), 'export authorization mismatch')
    proof = evidence(int(env['GITHUB_RUN_ID']), int(env['GITHUB_RUN_ATTEMPT']), env['GITHUB_SHA'])
    value = env.get(NAME, '')
    require(value.strip() and value.strip() != 'SETUP_REQUIRED_REPLACE_WITH_REAL_VALUE',
            'source secret unavailable')
    raw = value.encode('utf-8')
    require(0 < len(raw) <= SECRET_LIMIT and b'\x00' not in raw, 'invalid secret size or encoding')
    from nacl.public import PublicKey, SealedBox
    box = SealedBox(PublicKey(b64(PUBLIC_KEY, 32, 32)))
    encrypted = base64.b64encode(box.encrypt(raw)).decode()
    publish(env['RUNNER_TEMP'], dict(evidence=proof, key_id=KEY_ID, secrets={NAME: encrypted}))


class GitHub:
    """Use existing gh auth. Never forward provider plaintext, debug flags or API errors."""

    def request(self, endpoint, *, pages=False, binary=False, payload=None):
        env = {key: os.environ[key] for key in ('PATH', 'HOME', 'TMPDIR', 'XDG_CONFIG_HOME',
               'GH_CONFIG_DIR', 'GH_TOKEN', 'GITHUB_TOKEN', 'DBUS_SESSION_BUS_ADDRESS',
               'XDG_RUNTIME_DIR') if key in os.environ}
        env['GH_PROMPT_DISABLED'] = '1'
        args = ['gh', 'api', '--hostname', 'github.com', endpoint]
        if pages:
            args += ['--paginate', '--slurp']
        if payload is not None:
            args += ['--method', 'PUT', '--include', '--input', '-']
        response = subprocess.run(args, input=b'' if payload is None else json.dumps(payload).encode(),
                                  capture_output=True, timeout=60, env=env, check=False)
        require(response.returncode == 0, 'GitHub request failed')
        if payload is not None:
            require(re.fullmatch(rb'HTTP/[^ ]+ 201(?: [^\r\n]*)?',
                                 response.stdout.partition(b'\n')[0].rstrip(b'\r')),
                    'GitHub did not confirm creation')
            return None
        return response.stdout if binary else strict_json(response.stdout)


def collection(api, uri, field):
    pages = api.request(uri + '?per_page=100', pages=True)
    require(isinstance(pages, list) and pages, 'invalid inventory')
    entries, total = [], pages[0].get('total_count')
    require(type(total) is int and total >= 0, 'invalid inventory count')
    for page in pages:
        require(type(page.get('total_count')) is int and page['total_count'] == total and
                isinstance(page.get(field), list), 'unstable inventory')
        entries.extend(page[field])
    require(len(entries) == total and all(isinstance(item, dict) for item in entries),
            'incomplete inventory')
    return entries


def source_head(api, sha):
    repo = api.request(SRC)
    require(repo.get('id') == SOURCE and repo.get('owner', {}).get('id') == OWNER and
            repo.get('default_branch') == 'main' and repo.get('private') is False,
            'source identity mismatch')
    branch = api.request(f'{SRC}/branches/main')
    require(branch.get('name') == 'main' and branch.get('commit', {}).get('sha') == sha,
            'reviewed SHA is not source main')


def source_run(api, proof):
    source_head(api, proof['sha'])
    workflow = api.request(f'{SRC}/actions/workflows/{WORKFLOW}')
    require(type(workflow.get('id')) is int and workflow['id'] > 0 and
            workflow.get('state') == 'active' and workflow.get('path') == f'.github/workflows/{WORKFLOW}',
            'wrong workflow')
    run = api.request(f"{SRC}/actions/runs/{proof['run_id']}")
    expected = dict(id=proof['run_id'], run_attempt=proof['attempt'], workflow_id=workflow['id'],
                    path=workflow['path'], head_branch='main', head_sha=proof['sha'],
                    event='workflow_dispatch', status='completed', conclusion='success')
    require(all(type(run.get(k)) is type(v) and run[k] == v for k, v in expected.items()) and
            all(run.get(k, {}).get('id') == SOURCE for k in ('repository', 'head_repository')),
            'wrong run provenance or attempt')


def destination(api):
    repo = api.request(DST)
    require(repo.get('id') == DEST and repo.get('owner', {}).get('id') == OWNER and
            repo.get('name') == 'levels-runway' and repo.get('private') is True and
            repo.get('fork') is False and repo.get('is_template') is False,
            'destination identity mismatch')
    require(api.request(f'{SECRETS}/public-key') == dict(key_id=KEY_ID, key=PUBLIC_KEY),
            'destination key rotation or mismatch')


def metadata(item, name):
    require(item.get('name') == name, 'unexpected secret metadata')
    dates = []
    for field in ('created_at', 'updated_at'):
        value = item.get(field)
        require(isinstance(value, str) and re.fullmatch(r'\d{4}-\d\d-\d\dT\d\d:\d\d:\d\dZ', value),
                'invalid secret timestamp')
        dates.append(datetime.fromisoformat(value))
    require(dates[0] <= dates[1], 'invalid secret chronology')
    return tuple(dates)


def inventory(api):
    result = {}
    for item in collection(api, SECRETS, 'secrets'):
        name = item.get('name')
        require(isinstance(name, str) and re.fullmatch('[A-Z_][A-Z_0-9]*', name) and
                name not in result, 'invalid or duplicate secret name')
        result[name] = metadata(item, name)
    return result


def get_ciphertext(api, proof):
    run_id, attempt = proof['run_id'], proof['attempt']
    entries = collection(api, f'{SRC}/actions/runs/{run_id}/artifacts', 'artifacts')
    require(len(entries) == 1, 'unexpected artifact count')
    entry = entries[0]
    size, artifact_id = entry.get('size_in_bytes'), entry.get('id')
    run = entry.get('workflow_run', {})
    require(type(artifact_id) is int and artifact_id > 0 and type(size) is int and 0 < size <= LIMIT and
            entry.get('name') == f'levels-openai-encrypted-{run_id}-{attempt}' and
            entry.get('expired') is False and run.get('id') == run_id and
            run.get('head_sha') == proof['sha'] and run.get('head_branch') == 'main' and
            run.get('repository_id') == SOURCE and run.get('head_repository_id') == SOURCE,
            'invalid artifact provenance')
    raw = api.request(f'{SRC}/actions/artifacts/{artifact_id}/zip', binary=True)
    require(len(raw) == size and entry.get('digest') == 'sha256:' + hashlib.sha256(raw).hexdigest(),
            'ZIP digest or size mismatch')
    with zipfile.ZipFile(io.BytesIO(raw)) as archive:
        entries = archive.infolist()
        require(len(entries) == 1, 'invalid ZIP member count')
        member = entries[0]
        require(member.orig_filename == MEMBER and 0 < member.file_size <= LIMIT and
                stat.S_IFMT(member.external_attr >> 16) in (0, stat.S_IFREG) and
                member.compress_type in (zipfile.ZIP_STORED, zipfile.ZIP_DEFLATED) and
                not member.flag_bits & 1, 'invalid ZIP member')
        with archive.open(member) as stream:
            bundle = strict_json(stream.read(LIMIT + 1))
    require(isinstance(bundle, dict) and set(bundle) == {'evidence', 'key_id', 'secrets'} and
            bundle['key_id'] == KEY_ID and bundle['evidence'] == proof and
            all(type(bundle['evidence'][k]) is type(v) for k, v in proof.items()), 'invalid bundle proof')
    values = bundle['secrets']
    require(isinstance(values, dict) and set(values) == {NAME}, 'wrong secret allowlist')
    b64(values[NAME], 49, SECRET_LIMIT + 48)
    return values[NAME]


def preflight(api, sha):
    require(os.environ.get('GITHUB_ACTIONS') != 'true', 'local operator only')
    evidence(1, 1, sha)
    source_head(api, sha)
    destination(api)
    require(NAME not in inventory(api), 'destination secret already exists')


def import_bundle(api, proof, *, apply=False):
    require(os.environ.get('GITHUB_ACTIONS') != 'true', 'local operator only')
    proof = evidence(proof['run_id'], proof['attempt'], proof['sha'])
    source_run(api, proof)
    ciphertext = get_ciphertext(api, proof)
    destination(api)
    before = inventory(api)
    require(NAME not in before, 'destination secret already exists')
    if not apply:
        return
    source_run(api, proof)
    destination(api)
    require(inventory(api) == before, 'destination inventory changed')
    uri = f'{SECRETS}/{NAME}'
    api.request(uri, payload=dict(encrypted_value=ciphertext, key_id=KEY_ID))
    source_run(api, proof)
    destination(api)
    direct = metadata(api.request(uri), NAME)
    after = inventory(api)
    require(after.pop(NAME, None) == direct and after == before, 'destination metadata readback mismatch')


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    modes = parser.add_subparsers(dest='mode', required=True)
    modes.add_parser('export')
    check = modes.add_parser('preflight')
    check.add_argument('--source-sha', required=True)
    load = modes.add_parser('import')
    load.add_argument('--source-sha', required=True)
    load.add_argument('--run-id', required=True, type=int)
    load.add_argument('--attempt', required=True, type=int)
    load.add_argument('--apply', action='store_true')
    args = parser.parse_args()
    try:
        if args.mode == 'export':
            export(os.environ)
            print('Encrypted artifact prepared.')
        elif args.mode == 'preflight':
            preflight(GitHub(), args.source_sha)
            print('Read-only preflight passed: reviewed main, shared owner, pinned key and absent target.')
        else:
            import_bundle(GitHub(), evidence(args.run_id, args.attempt, args.source_sha), apply=args.apply)
            print('Creation metadata verified; plaintext and provider validity not tested.' if args.apply
                  else 'Dry run verified encrypted artifact and absent destination entry; no writes.')
    except (HandoffError, OSError, ValueError, KeyError, TypeError, AttributeError, ImportError,
            RuntimeError, EOFError, zipfile.BadZipFile, subprocess.SubprocessError):
        print('Handoff stopped: validation or transport failed.')
        if args.mode == 'import' and args.apply:
            print('Write outcome may be unknown; inspect destination metadata before considering a retry.')
        return 1
    return 0


if __name__ == '__main__':
    raise SystemExit(main())

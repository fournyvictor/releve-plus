"""Construit dist/ : une archive par navigateur, avec un manifeste adapté."""
import json
import pathlib
import zipfile

root = pathlib.Path(__file__).resolve().parent
source = root / 'extension'
base = json.loads((source / 'manifest.json').read_text())
dist = root / 'dist'
dist.mkdir(exist_ok=True)


def chromium(m):
    del m['background']['scripts'], m['browser_specific_settings']


def firefox(m):
    del m['background']['service_worker']
    # Version signée, hébergée sur GitHub : Firefox y cherche les mises à jour.
    m['browser_specific_settings']['gecko']['update_url'] = 'https://github.com/fournyvictor/releve-plus/releases/latest/download/updates.json'


def safari(m):
    pass


for name, adapt in (('chromium', chromium), ('firefox', firefox), ('safari', safari)):
    manifest = json.loads(json.dumps(base))
    adapt(manifest)
    with zipfile.ZipFile(dist / f'releve-plus-{name}-{base["version"]}.zip', 'w', zipfile.ZIP_DEFLATED) as z:
        z.writestr('manifest.json', json.dumps(manifest, indent=2, ensure_ascii=False))
        for f in sorted(source.rglob('*')):
            if f.is_file() and f.name != 'manifest.json' and not f.name.startswith('.'):
                z.write(f, f.relative_to(source).as_posix())
    print(f'dist/releve-plus-{name}-{base["version"]}.zip')

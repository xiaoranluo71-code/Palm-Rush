"""Build the iPad web edition with Unity WebGL in a private staging directory."""
from pathlib import Path
import hashlib, os, shutil, subprocess, sys
here = Path(__file__).resolve().parent
root = here.parent
game = root/'outputs/PalmRush-Unity'
cache = root/'release/ipad'
project = cache/'Project'
assets = project/'Assets'
version = (game/'ProjectSettings/ProjectVersion.txt').read_text().splitlines()[0].split()[-1]
unity = os.environ.get('UNITY_EDITOR', f'/Applications/Unity/Hub/Editor/{version}/Unity.app/Contents/MacOS/Unity')

def stage():
    from tiles import partition
    # Preserve the Library cache for incremental WebGL compilation.
    if (project/'Temp/UnityLockfile').exists():
        sys.exit('Close the staging Unity project before rebuilding.')
    for name in ['Assets','Packages','ProjectSettings']:
        source = game/name
        target = project/name
        if target.exists():
            shutil.rmtree(target)
        shutil.copytree(source,target,ignore=shutil.ignore_patterns('Radio','Radio.meta','LushRadio.png*','SoulRadio.png*','.DS_Store'))
    partition(assets/'Resources')
    credit = assets/'StreamingAssets/ThirdPartyNotices.txt'
    credit.write_text('PALM RUSH / iPad Web Edition\n\nMusic: WAVE 98.6 — Late Tide (procedural)\n\nEnvironment artwork\n' + credit.read_text().split('Environment artwork\n',1)[1])
    shutil.copy2(here/'TabletBuild.cs', assets/'Editor/TabletBuild.cs')
    (assets/'Editor/TabletBuild.cs.meta').write_text('fileFormatVersion: 2\nguid: c3da7bfc01014b429d9e69a3a42dc613\n')

def package():
    # Include only the four release player files, never the Unity logs or debug symbols.
    source = cache/'Coast'
    files = [source/'Build'/('Coast.'+suffix) for suffix in (
        'loader.js','framework.js.unityweb','wasm.unityweb','data.unityweb')]
    digest = hashlib.sha256()
    for f in files:
        digest.update(f.read_bytes())
    version_dir = 'build-' + digest.hexdigest()[:12]
    site = cache/'site'
    if site.exists():
        if (site/'.git').exists():
            sys.exit('Publish from a copy of the site directory, not the build output.')
        shutil.rmtree(site)
    (site/version_dir).mkdir(parents=True)
    for f in files:
        shutil.copy2(f,site/version_dir/f.name)
    (site/'StreamingAssets').mkdir()
    shutil.copy2(source/'StreamingAssets/ThirdPartyNotices.txt',site/'StreamingAssets')
    shutil.copy2(assets/'Brand/AppIcon.png',site/'icon.png')
    shutil.copy2(assets/'Resources/Logo.png',site/'logo.png')
    shutil.copy2(here/'app.webmanifest',site)
    (site/'.nojekyll').touch()
    (site/'index.html').write_text((here/'index.html').read_text().replace('@@BUILD@@',version_dir))
    print('Ready:',site)

if __name__ == '__main__':
    stage()
    log = cache/'build.log'
    print('WebGL build log:', log,flush=True)
    status = subprocess.run([unity,'-batchmode','-quit','-nographics','-projectPath',str(project),
        '-buildTarget','WebGL','-executeMethod','PalmRush.TabletBuild.Export','-logFile',str(log)])
    if status.returncode:
        print('\n'.join(log.read_text(errors='replace').splitlines()[-30:]))
        sys.exit(1)
    package()

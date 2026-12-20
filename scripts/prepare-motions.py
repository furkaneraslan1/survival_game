"""Extract only the selected animation data from the user's local Unity package."""
import os
from pathlib import Path
import subprocess
import sys
import tarfile
import tempfile

root = Path(__file__).resolve().parents[1]
cache = Path(os.getenv("APPDATA", ".")) / "Unity/Asset Store-5.x"
package = Path(sys.argv[1]) if len(sys.argv) > 1 else next(cache.rglob("Human Basic Motions FREE.unitypackage"), None)
if not package or not package.is_file():
    sys.exit("Download Human Basic Motions FREE in Unity or pass its .unitypackage path.")

with tempfile.TemporaryDirectory() as temp, tarfile.open(package) as archive:
    for entry in archive.getmembers():
        if not entry.name.endswith("/pathname"):
            continue
        name = Path(archive.extractfile(entry).read().decode().splitlines()[0]).name
        if name not in {"HumanM_Model.fbx", "HumanM@Idle01.fbx", "HumanM@Walk01_Forward.fbx",
                         "HumanM@Run01_Forward.fbx", "HumanM@Sprint01_Forward.fbx", "HumanM@Jump01.fbx", "HumanM@Fall01.fbx"}:
            continue
        data = archive.extractfile(entry.name.split("/")[0] + "/asset").read()
        Path(temp, name).write_bytes(data)
    subprocess.run(["node", "scripts/retarget-motions.mjs", temp], cwd=root, check=True)

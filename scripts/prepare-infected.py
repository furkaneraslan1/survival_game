"""Prepare the user's licensed AAB package locally. Requires Pillow and npm ci."""
import io
import os
from pathlib import Path
import subprocess
import sys
import tarfile
import tempfile

from PIL import Image

root = Path(__file__).resolve().parents[1]
cache = Path(os.getenv("APPDATA", ".")) / "Unity/Asset Store-5.x"
package = Path(sys.argv[1]) if len(sys.argv) > 1 else next(cache.rglob("FREE Zombie Male AAB.unitypackage"), None)
if not package or not package.is_file():
    sys.exit("Download FREE Zombie Male AAB in Unity or provide the .unitypackage path.")

textures = {
    "ZombieMale_Head_MAT_AlbedoTransparency_V2.png": "Head",
    "ZombieMale_Head_MAT_AlbedoTransparency_V7_1.png": "Body",
    "ZombieMale_Shirt_MAT_AlbedoTransparency_V7.png": "Shirt",
    "ZombieMale_LowerBody_MAT_AlbedoTransparency_V7.png": "LowerBody",
    "Zombie_Eyes_MAT_AlbedoTransparency_V5.png": "Eyes",
}
with tempfile.TemporaryDirectory() as temp, tarfile.open(package) as archive:
    for entry in archive.getmembers():
        if not entry.name.endswith("/pathname"):
            continue
        name = Path(archive.extractfile(entry).read().decode().splitlines()[0]).name
        if name not in textures and name != "ZombieMale_AAB.fbx":
            continue
        data = archive.extractfile(entry.name.split("/")[0] + "/asset").read()
        if name.endswith(".fbx"):
            Path(temp, name).write_bytes(data)
        else:
            size = 256 if textures[name] == "Eyes" else 768
            image = Image.open(io.BytesIO(data)).convert("RGB")
            image.thumbnail((size, size), Image.Resampling.LANCZOS)
            image.save(Path(temp, textures[name] + ".jpg"), quality=88)
    subprocess.run(["node", "scripts/bind-infected.mjs", temp], cwd=root, check=True)

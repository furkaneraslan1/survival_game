using System.Collections.Generic;
using System.IO;
using System.Linq;
using UnityEditor;
using UnityEditor.Build.Reporting;
using UnityEditor.SceneManagement;
using UnityEngine;
using UnityEngine.Rendering;
using UnityEngine.SceneManagement;

public static class VillageScene
{
    private const string VillagePath = "Assets/Environment/Village.glb";
    private const string PreviewPath = "Assets/Environment/VillagePreview.unity";
    private const string Materials = "Assets/Environment/Materials/";

    [MenuItem("Son Nobet/Open Village Preview")]
    public static void Open()
    {
        if (!EditorSceneManager.SaveCurrentModifiedScenesIfUserWantsTo())
            return;

        if (AssetDatabase.LoadAssetAtPath<SceneAsset>(PreviewPath) != null)
        {
            EditorSceneManager.OpenScene(PreviewPath);
            return;
        }

        var village = AssetDatabase.LoadAssetAtPath<GameObject>(VillagePath);
        if (village == null)
        {
            Debug.LogError("Village.glb could not be loaded. Make sure Unity glTFast finished importing it.");
            return;
        }

        var scene = EditorSceneManager.NewScene(NewSceneSetup.EmptyScene, NewSceneMode.Single);
        var environment = (GameObject)PrefabUtility.InstantiatePrefab(village, scene);
        environment.name = "Village Environment";

        var sun = new GameObject("Sun").AddComponent<Light>();
        sun.type = LightType.Directional;
        sun.transform.rotation = Quaternion.Euler(44, -36, 0);
        sun.color = new Color(1f, .88f, .7f);
        sun.intensity = 1.15f;
        sun.shadows = LightShadows.Soft;
        RenderSettings.sun = sun;
        RenderSettings.ambientMode = AmbientMode.Trilight;
        RenderSettings.ambientSkyColor = new Color(.52f, .58f, .65f);
        RenderSettings.ambientEquatorColor = new Color(.39f, .42f, .34f);
        RenderSettings.ambientGroundColor = new Color(.24f, .24f, .18f);
        RenderSettings.fog = true;
        RenderSettings.fogMode = FogMode.ExponentialSquared;
        RenderSettings.fogDensity = .0047f;
        RenderSettings.fogColor = new Color(.66f, .68f, .62f);

        var camera = new GameObject("Village Overview").AddComponent<Camera>();
        camera.tag = "MainCamera";
        camera.clearFlags = CameraClearFlags.SolidColor;
        camera.backgroundColor = RenderSettings.fogColor;
        camera.farClipPlane = 420;
        camera.transform.position = new Vector3(-28, 22, -78);
        camera.transform.LookAt(new Vector3(8, 3, -24));

        EditorSceneManager.SaveScene(scene, PreviewPath);
        Selection.activeGameObject = environment;
    }

    [MenuItem("Son Nobet/Refresh Village Look")]
    public static void RefreshLook()
    {
        if (SceneManager.GetActiveScene().path != PreviewPath)
            Open();
        var scene = SceneManager.GetActiveScene();
        if (scene.path != PreviewPath)
            throw new System.InvalidOperationException("Open the village preview first.");

        var world = GameObject.Find("Village Environment");
        var camera = Camera.main;
        var sun = RenderSettings.sun;
        if (!world.TryGetComponent<VillageInstancing>(out _))
            world.AddComponent<VillageInstancing>();
        if (!camera.TryGetComponent<VillageFlyover>(out var flyover))
            flyover = camera.gameObject.AddComponent<VillageFlyover>();
        flyover.SetOrigin(world.transform);
        flyover.SetView(0);
        camera.clearFlags = CameraClearFlags.Skybox;
        camera.allowHDR = false;
        camera.fieldOfView = 56f;
        camera.farClipPlane = 355;
        camera.nearClipPlane = .18f;

        sun.transform.rotation = Quaternion.Euler(24, -136, 0);
        sun.color = new Color(1f, .83f, .63f);
        sun.intensity = 1.28f;
        sun.shadowStrength = .79f;
        sun.shadowBias = .065f;
        var sky = MakeMaterial("VillageSky", "Last Watch/Village Sky");
        sky.SetVector("_SunDir", -sun.transform.forward);
        sky.SetColor("_Horizon", new Color(.77f, .72f, .62f));
        sky.SetColor("_Zenith", new Color(.23f, .40f, .56f));
        EditorUtility.SetDirty(sky);
        RenderSettings.skybox = sky;
        RenderSettings.ambientMode = AmbientMode.Trilight;
        RenderSettings.ambientSkyColor = new Color(.47f, .53f, .62f);
        RenderSettings.ambientEquatorColor = new Color(.37f, .40f, .32f);
        RenderSettings.ambientGroundColor = new Color(.25f, .24f, .18f);
        RenderSettings.reflectionIntensity = .48f;
        RenderSettings.fog = true;
        RenderSettings.fogMode = FogMode.ExponentialSquared;
        RenderSettings.fogDensity = .00415f;
        RenderSettings.fogColor = new Color(.72f, .72f, .66f);

        var detail = GameObject.Find("Field Details");
        if (detail) Object.DestroyImmediate(detail);
        detail = new GameObject("Field Details");
        var terrain = world.transform.Find("Node-0").gameObject;
        var ground = terrain.AddComponent<MeshCollider>();
        ground.sharedMesh = terrain.GetComponent<MeshFilter>().sharedMesh;
        try
        {
            AddFields(detail.transform, ground, world.transform.position);
            var origin = world.transform.position;
            AddResident(detail.transform, ground, origin + new Vector3(-13, 0, -12),
                "Survivor", new Vector3(0, 0, 5), 1.1f);
            AddResident(detail.transform, ground, origin + new Vector3(-9, 0, 8),
                "Zombie", new Vector3(-5, 0, 0), .62f);
            AddResident(detail.transform, ground, origin + new Vector3(9, 0, -14),
                "ZombieMedic", new Vector3(0, 0, 7), .72f);
        }
        finally
        {
            Object.DestroyImmediate(ground);
        }
        EditorSceneManager.MarkSceneDirty(scene);
        EditorSceneManager.SaveScene(scene);
        AssetDatabase.SaveAssets();
    }

    private static Material MakeMaterial(string name, string shaderName)
    {
        var path = Materials + name + ".mat";
        var existing = AssetDatabase.LoadAssetAtPath<Material>(path);
        if (existing) return existing;
        var shader = Shader.Find(shaderName);
        if (!shader) throw new System.InvalidOperationException("Missing shader: " + shaderName);
        var material = new Material(shader);
        AssetDatabase.CreateAsset(material, path);
        return material;
    }

    private static float GroundHeight(MeshCollider ground, float x, float z)
    {
        var ray = new Ray(new Vector3(x, ground.bounds.max.y + 25, z), Vector3.down);
        return ground.Raycast(ray, out var hit, 80) ? hit.point.y : 0;
    }

    private static void AddResident(Transform parent, MeshCollider ground, Vector3 point, string modelName,
        Vector3 route, float speed)
    {
        var path = $"Assets/Characters/{modelName}.glb";
        var asset = AssetDatabase.LoadAssetAtPath<GameObject>(path);
        if (!asset) throw new System.InvalidOperationException("Character import is missing: " + path);
        var clips = AssetDatabase.LoadAllAssetsAtPath(path).OfType<AnimationClip>().ToArray();
        var clip = clips.FirstOrDefault(c =>
            c.name.Equals("walk", System.StringComparison.OrdinalIgnoreCase) ||
            c.name.Equals("Zombie Shamble", System.StringComparison.OrdinalIgnoreCase)) ??
            clips.FirstOrDefault(c => c.name.EndsWith("Idle", System.StringComparison.OrdinalIgnoreCase));
        var holder = new GameObject(modelName);
        holder.transform.SetParent(parent, false);
        holder.transform.position = new Vector3(point.x, GroundHeight(ground, point.x, point.z), point.z);
        var actor = (GameObject)PrefabUtility.InstantiatePrefab(asset, holder.transform);
        var knife = actor.GetComponentsInChildren<Transform>(true).FirstOrDefault(t => t.name == "Knife");
        if (knife) knife.gameObject.SetActive(false);
        var renderers = actor.GetComponentsInChildren<Renderer>();
        if (renderers.Length > 0)
        {
            var bounds = renderers[0].bounds;
            foreach (var renderer in renderers) bounds.Encapsulate(renderer.bounds);
            if (bounds.size.y > .001f)
            {
                actor.transform.localScale *= 1.86f / bounds.size.y;
                actor.transform.position += Vector3.up *
                    ((holder.transform.position.y - bounds.min.y) * 1.86f / bounds.size.y);
            }
        }
        holder.AddComponent<VillageResident>().SetModel(actor, clip, route, speed);
    }

    private static void AddFields(Transform parent, MeshCollider ground, Vector3 origin)
    {
        var soil = MakeMaterial("Ploughed Soil", "Standard");
        soil.color = new Color(.53f, .42f, .32f);
        soil.mainTexture = ground.GetComponent<MeshRenderer>().sharedMaterial.GetTexture("baseColorTexture");
        soil.SetFloat("_Glossiness", .04f);
        var crop = MakeMaterial("Dry Crops", "Unlit/Color");
        crop.shader = Shader.Find("Unlit/Color");
        crop.color = new Color(.56f, .46f, .27f);
        var wood = MakeMaterial("Weathered Fence", "Standard");
        wood.color = new Color(.27f, .19f, .13f);
        wood.SetFloat("_Glossiness", .08f);
        foreach (var material in new[] { soil, crop, wood }) EditorUtility.SetDirty(material);

        var dirtVertices = new List<Vector3>();
        var dirtTriangles = new List<int>();
        var cropVertices = new List<Vector3>();
        var cropTriangles = new List<int>();
        var timber = new List<CombineInstance>();
        var temporary = GameObject.CreatePrimitive(PrimitiveType.Cube);
        var cube = temporary.GetComponent<MeshFilter>().sharedMesh;
        Object.DestroyImmediate(temporary);
        var random = new System.Random(461);

        foreach (var plot in new[] { new Rect(-39, -73, 17, 16), new Rect(14, 51, 19, 16) })
        {
            var field = new Rect(plot.position + new Vector2(origin.x, origin.z), plot.size);
            const int columns = 12, rows = 14;
            var start = dirtVertices.Count;
            for (int iz = 0; iz <= rows; iz++)
                for (int ix = 0; ix <= columns; ix++)
                {
                    var x = field.x + field.width * ix / columns
                        + ((ix == 0 || ix == columns) ? .23f * Mathf.Sin(iz * 2.4f) : 0);
                    var z = field.y + field.height * iz / rows
                        + ((iz == 0 || iz == rows) ? .21f * Mathf.Sin(ix * 2.8f) : 0);
                    var bump = ix % 2 == 0 ? .048f : .15f;
                    dirtVertices.Add(new Vector3(x, GroundHeight(ground, x, z) + bump, z));
                    if (ix == columns || iz == rows) continue;
                    var i = start + iz * (columns + 1) + ix;
                    dirtTriangles.AddRange(new[] { i, i + columns + 1, i + 1, i + 1, i + columns + 1, i + columns + 2 });
                }

            for (var ix = 1; ix < columns; ix++)
                for (var iz = 1; iz < rows * 4; iz++)
                {
                    var x = field.x + field.width * ix / columns + (float)random.NextDouble() * .33f;
                    var z = field.y + field.height * iz / (rows * 4);
                    var basePoint = new Vector3(x, GroundHeight(ground, x, z) + .11f, z);
                    var h = .24f + .28f * (float)random.NextDouble();
                    var i = cropVertices.Count;
                    cropVertices.AddRange(new[] { basePoint + Vector3.left * .14f, basePoint + Vector3.right * .15f,
                        basePoint + new Vector3(.055f, h, .05f), basePoint + Vector3.forward * .15f,
                        basePoint + Vector3.back * .14f });
                    cropTriangles.AddRange(new[] { i, i + 1, i + 2, i + 2, i + 1, i, i + 3, i + 4, i + 2, i + 2, i + 4, i + 3 });
                }

            for (int k = 0; k <= 7; k++)
            {
                var x = field.x + field.width * k / 7;
                var z = field.y - .55f;
                var y = GroundHeight(ground, x, z);
                timber.Add(new CombineInstance { mesh = cube,
                    transform = Matrix4x4.TRS(new Vector3(x, y + .6f, z), Quaternion.Euler(0, 0, (k % 3 - 1) * 3),
                        new Vector3(.14f, 1.21f, .14f)) });
                if (k == 7 || k == 3) continue;
                var next = x + field.width / 7;
                var rise = GroundHeight(ground, next, z) - y;
                var span = field.width / 7;
                for (var rail = 0; rail < 2; rail++)
                    timber.Add(new CombineInstance { mesh = cube,
                        transform = Matrix4x4.TRS(new Vector3(x + span / 2, y + rise / 2 + .39f + rail * .43f, z),
                            Quaternion.Euler(0, 0, Mathf.Atan2(rise, span) * Mathf.Rad2Deg),
                            new Vector3(Mathf.Sqrt(span * span + rise * rise), .12f, .105f)) });
            }
        }
        var groundMesh = new Mesh { name = "Field Furrows" };
        groundMesh.SetVertices(dirtVertices);
        groundMesh.SetTriangles(dirtTriangles, 0);
        groundMesh.SetUVs(0, dirtVertices.ConvertAll(v => new Vector2(v.x, v.z) * .52f));
        SaveMesh(parent, groundMesh, soil, false);
        var cropMesh = new Mesh { name = "Field Stubble" };
        cropMesh.SetVertices(cropVertices);
        cropMesh.SetTriangles(cropTriangles, 0);
        SaveMesh(parent, cropMesh, crop, false);
        var fences = new Mesh { name = "Timber Fences" };
        fences.CombineMeshes(timber.ToArray());
        SaveMesh(parent, fences, wood, true);
    }

    private static void SaveMesh(Transform parent, Mesh mesh, Material material, bool shadows)
    {
        mesh.RecalculateNormals();
        mesh.RecalculateBounds();
        var path = "Assets/Environment/" + mesh.name.Replace(" ", "") + ".asset";
        var asset = AssetDatabase.LoadAssetAtPath<Mesh>(path);
        if (asset)
        {
            EditorUtility.CopySerialized(mesh, asset);
            Object.DestroyImmediate(mesh);
            mesh = asset;
            EditorUtility.SetDirty(mesh);
        }
        else AssetDatabase.CreateAsset(mesh, path);
        var obj = new GameObject(mesh.name);
        obj.transform.SetParent(parent, false);
        obj.AddComponent<MeshFilter>().sharedMesh = mesh;
        var renderer = obj.AddComponent<MeshRenderer>();
        renderer.sharedMaterial = material;
        renderer.shadowCastingMode = shadows ? ShadowCastingMode.On : ShadowCastingMode.Off;
    }

    [MenuItem("Son Nobet/Build Village Web Preview")]
    public static void BuildWebPreview()
    {
        if (!BuildPipeline.IsBuildTargetSupported(BuildTargetGroup.WebGL, BuildTarget.WebGL))
            throw new System.InvalidOperationException("Install Unity Web Build Support.");
        if (SceneManager.GetActiveScene().path == PreviewPath)
            EditorSceneManager.SaveOpenScenes();
        var output = Path.GetFullPath("Builds/VillageWeb");
        PlayerSettings.WebGL.compressionFormat = WebGLCompressionFormat.Gzip;
        PlayerSettings.WebGL.decompressionFallback = true;
        var report = BuildPipeline.BuildPlayer(new BuildPlayerOptions
        {
            scenes = new[] { PreviewPath },
            locationPathName = output,
            target = BuildTarget.WebGL,
            options = BuildOptions.CompressWithLz4
        });
        if (report.summary.result != BuildResult.Succeeded)
            throw new System.InvalidOperationException("Village Web build failed: " + report.summary.result);
        Debug.Log($"Village Web preview: {output} ({report.summary.totalSize} bytes)");
    }
}

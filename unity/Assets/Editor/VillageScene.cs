using UnityEditor;
using UnityEditor.SceneManagement;
using UnityEngine;
using UnityEngine.Rendering;

public static class VillageScene
{
    private const string VillagePath = "Assets/Environment/Village.glb";
    private const string PreviewPath = "Assets/Environment/VillagePreview.unity";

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
}

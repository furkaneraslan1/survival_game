using System.Collections.Generic;
using UnityEngine;
using UnityEngine.Rendering;

public sealed class VillageInstancing : MonoBehaviour
{
    private sealed class Group
    {
        public Mesh Mesh;
        public Material Material;
        public readonly List<Matrix4x4> Matrices = new();
        public Bounds Bounds;
        public float Range;
    }

    private readonly Dictionary<(Mesh, Material, int, int), Group> groups = new();
    private readonly Plane[] planes = new Plane[6];
    private Camera view;

    private void Awake()
    {
        view = Camera.main;
        if (!view || !SystemInfo.supportsInstancing) return;
        foreach (var renderer in GetComponentsInChildren<MeshRenderer>())
        {
            if (!renderer.name.StartsWith("Primitive_i", System.StringComparison.Ordinal) ||
                !renderer.TryGetComponent<MeshFilter>(out var filter) || !filter.sharedMesh ||
                !renderer.sharedMaterial || filter.sharedMesh.subMeshCount != 1 ||
                !renderer.sharedMaterial.shader.isSupported) continue;

            var center = renderer.bounds.center;
            var material = renderer.sharedMaterial;
            var mesh = filter.sharedMesh;
            var key = (mesh, material, Mathf.FloorToInt(center.x / 40), Mathf.FloorToInt(center.z / 40));
            if (!groups.TryGetValue(key, out var group))
            {
                group = new Group { Mesh = mesh, Material = material, Bounds = renderer.bounds,
                    Range = mesh.vertexCount < 12 ? 88 : 285 };
                material.enableInstancing = true;
                groups.Add(key, group);
            }
            if (group.Matrices.Count == 1023) continue;
            group.Matrices.Add(renderer.localToWorldMatrix);
            group.Bounds.Encapsulate(renderer.bounds);
            renderer.enabled = false;
        }
    }

    private void LateUpdate()
    {
        if (!view || groups.Count == 0) return;
        GeometryUtility.CalculateFrustumPlanes(view, planes);
        var position = view.transform.position;
        foreach (var group in groups.Values)
        {
            if (group.Bounds.SqrDistance(position) > group.Range * group.Range ||
                !GeometryUtility.TestPlanesAABB(planes, group.Bounds)) continue;
            var shadows = group.Mesh.vertexCount < 12 || group.Bounds.SqrDistance(position) > 80 * 80
                ? ShadowCastingMode.Off : ShadowCastingMode.On;
            Graphics.DrawMeshInstanced(group.Mesh, 0, group.Material, group.Matrices, null,
                shadows, true, 0, view, LightProbeUsage.Off);
        }
    }
}

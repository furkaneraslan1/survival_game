using UnityEngine;

public sealed class VillageResident : MonoBehaviour
{
    [SerializeField] private GameObject model;
    [SerializeField] private AnimationClip walk;
    [SerializeField] private Vector3 route;
    [SerializeField] private float speed = .85f;
    private Vector3 home;
    private float elapsed;
    private float sampleAt;

    public void SetModel(GameObject figure, AnimationClip clip, Vector3 patrol, float walkSpeed)
    {
        model = figure;
        walk = clip;
        route = patrol;
        speed = walkSpeed;
    }

    private void Start()
    {
        home = transform.position;
        if (model && walk) walk.SampleAnimation(model, 0);
    }

    private void Update()
    {
        if (!model || !walk) return;
        elapsed += Time.deltaTime;
        var length = route.magnitude;
        if (length > .05f)
        {
            var distance = Mathf.PingPong(elapsed * speed, length);
            transform.position = home + route * (distance / length);
            var sign = Mathf.Repeat(elapsed * speed, length * 2) < length ? 1 : -1;
            transform.rotation = Quaternion.LookRotation(route * sign);
        }
        if (elapsed < sampleAt) return;
        walk.SampleAnimation(model, Mathf.Repeat(elapsed, walk.length));
        sampleAt = elapsed + .05f;
    }
}

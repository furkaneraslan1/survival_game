using UnityEngine;

public sealed class VillageFlyover : MonoBehaviour
{
    private static readonly Vector3[] Positions =
    {
        new(-38, 12, -32), new(-10, 3.2f, -16), new(-58, 37, -52), new(-20, 6, 57.5f),
        new(180, 29, -151), new(-179, 29, 108)
    };
    private static readonly Vector3[] Views =
    {
        new(-8, 1, 2), new(-18, 2, -4), new(0, 1, 0), new(-31, 3, 68.8f),
        new(149, 2, -126), new(-149, 2, 132)
    };
    [SerializeField] private Transform villageOrigin;
    private float yaw;
    private float pitch;
    private Vector3 velocity;

    private void Awake()
    {
        QualitySettings.shadowDistance = 84;
        QualitySettings.shadowCascades = 2;
        QualitySettings.antiAliasing = 2;
        SetView(0);
    }

    private void Update()
    {
        if (Input.GetKeyDown(KeyCode.Alpha1)) SetView(0);
        if (Input.GetKeyDown(KeyCode.Alpha2)) SetView(1);
        if (Input.GetKeyDown(KeyCode.Alpha3)) SetView(2);
        if (Input.GetKeyDown(KeyCode.Alpha4)) SetView(3);
        if (Input.GetKeyDown(KeyCode.Alpha5)) SetView(4);
        if (Input.GetKeyDown(KeyCode.Alpha6)) SetView(5);

        if (Input.GetMouseButton(0) || Input.GetMouseButton(1))
        {
            yaw += Input.GetAxisRaw("Mouse X") * 2.4f;
            pitch = Mathf.Clamp(pitch - Input.GetAxisRaw("Mouse Y") * 2.4f, -78, 78);
            transform.rotation = Quaternion.Euler(pitch, yaw, 0);
        }

        var input = new Vector3(Input.GetAxisRaw("Horizontal"),
            (Input.GetKey(KeyCode.E) ? 1 : 0) - (Input.GetKey(KeyCode.Q) ? 1 : 0),
            Input.GetAxisRaw("Vertical"));
        var heading = Quaternion.Euler(0, yaw, 0);
        var speed = Input.GetKey(KeyCode.LeftShift) ? 26f : 10f;
        velocity = Vector3.Lerp(velocity, heading * Vector3.ClampMagnitude(input, 1) * speed,
            1 - Mathf.Exp(-9 * Time.unscaledDeltaTime));
        var origin = villageOrigin ? villageOrigin.position : Vector3.zero;
        var position = transform.position - origin + velocity * Time.unscaledDeltaTime;
        position += transform.forward * (Input.mouseScrollDelta.y * 2.5f);
        transform.position = origin + new Vector3(Mathf.Clamp(position.x, -239, 239),
            Mathf.Clamp(position.y, 1.4f, 90), Mathf.Clamp(position.z, -239, 239));
    }

    public void SetOrigin(Transform origin)
    {
        villageOrigin = origin;
    }

    public void SetView(int index)
    {
        var origin = villageOrigin ? villageOrigin.position : Vector3.zero;
        transform.position = origin + Positions[index];
        transform.LookAt(origin + Views[index]);
        var angles = transform.eulerAngles;
        pitch = Mathf.DeltaAngle(0, angles.x);
        yaw = angles.y;
        velocity = Vector3.zero;
    }
}

Shader "Last Watch/Village Sky"
{
    Properties
    {
        _Horizon ("Horizon", Color) = (.79,.71,.55,1)
        _Zenith ("Zenith", Color) = (.18,.35,.54,1)
        _SunDir ("Sun direction", Vector) = (.55,.36,.74,0)
    }
    SubShader
    {
        Tags { "Queue"="Background" "RenderType"="Background" "PreviewType"="Skybox" }
        Cull Off ZWrite Off
        Pass
        {
            CGPROGRAM
            #pragma vertex vert
            #pragma fragment frag
            #include "UnityCG.cginc"
            fixed4 _Horizon, _Zenith;
            float4 _SunDir;
            struct Varying { float4 pos : SV_POSITION; float3 dir : TEXCOORD0; };
            Varying vert(appdata_base v)
            {
                Varying o;
                o.pos = UnityObjectToClipPos(v.vertex);
                o.dir = v.vertex.xyz;
                return o;
            }
            float hash21(float2 p)
            {
                return frac(sin(dot(p, float2(127.1, 311.7))) * 43758.5453);
            }
            float noise21(float2 p)
            {
                float2 i = floor(p), f = frac(p);
                f = f*f*(3-2*f);
                return lerp(lerp(hash21(i),hash21(i+float2(1,0)),f.x),
                    lerp(hash21(i+float2(0,1)),hash21(i+1),f.x),f.y);
            }
            fixed4 frag(Varying i) : SV_Target
            {
                float3 d = normalize(i.dir);
                float h = max(0, d.y);
                float sun = saturate(dot(d, normalize(_SunDir.xyz)));
                float3 c = lerp(_Horizon.rgb,_Zenith.rgb,smoothstep(0,.75,h));
                c += float3(.25,.13,.05)*pow(sun, 7)*smoothstep(-.1,.09,d.y);
                float2 p = d.xz/(.27+h)*2.6 + float2(3.2,-1.7);
                float n = noise21(p)*.58 + noise21(p*2.2)*.28 + noise21(p*4.6)*.14;
                float cloud = smoothstep(.49,.7,n)*smoothstep(.045,.19,h);
                c = lerp(c, lerp(float3(.52,.55,.57),float3(.96,.83,.64),saturate(n*1.6-.5)),cloud*.8);
                c += float3(1,.62,.24)*(.4*pow(sun,160)+.65*pow(sun,1900));
                return fixed4(c,1);
            }
            ENDCG
        }
    }
}

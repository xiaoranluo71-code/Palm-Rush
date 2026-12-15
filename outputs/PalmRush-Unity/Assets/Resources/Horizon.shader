Shader "PalmRush/Horizon" {
 Properties { _MainTex("Sky",2D)="white"{} }
 SubShader {
  Tags {"Queue"="Background" "RenderType"="Background" "PreviewType"="Skybox"}
  Cull Off ZWrite Off
  Pass {
   CGPROGRAM
   #pragma vertex vert
   #pragma fragment frag
   #include "UnityCG.cginc"
   sampler2D _MainTex;
   struct app {float4 vertex:POSITION;};
   struct v2f {float4 pos:SV_POSITION;float3 dir:TEXCOORD0;};
   v2f vert(app v){ v2f o; o.pos=UnityObjectToClipPos(v.vertex);o.dir=v.vertex.xyz;return o;}
   float4 frag(v2f i):SV_Target{
    float3 d=normalize(i.dir);
    float2 uv=float2(frac(atan2(-d.z,d.x)*.15915494+.356),.5+asin(saturate(d.y*1.44))*.318309886);
    float3 color=tex2D(_MainTex,uv).rgb;
    float3 fog=float3(.795,.845,.883);
    #if !defined(UNITY_COLORSPACE_GAMMA)
    fog=GammaToLinearSpace(fog);
    #endif
    return float4(lerp(fog,color,smoothstep(-.01,.064,d.y)),1);
   }
   ENDCG
  }
 }
}

Shader "PalmRush/Tide" {
 Properties {
  _MainTex("Ripple",2D)="gray"{}
  _SkyTex("Sky",2D)="white"{}
  _Wet("Foreshore",Float)=0
 }
 SubShader {
  Tags{"Queue"="Transparent" "RenderType"="Transparent"}
  Cull Off ZWrite Off Blend SrcAlpha OneMinusSrcAlpha
  Pass {
   CGPROGRAM
   #pragma target 3.0
   #pragma vertex vert
   #pragma fragment frag
   #include "UnityCG.cginc"
   sampler2D _MainTex,_SkyTex;
   float _Wet;
   float4 _Vehicle;
   struct app {float4 vertex:POSITION;};
   struct v2f {float4 pos:SV_POSITION;float3 world:TEXCOORD0;};
   v2f vert(app v){
    v2f o;float t=_Time.y;
    float3 p=v.vertex.xyz;
    float h=.148*sin(p.x*.729+t*1.45-1.2*sin(.184*p.z))+.075*sin(.24*p.x-.79*t-.069*p.z)+.046*sin(p.x*1.73+t*2.46-.17*p.z);
    p.y+=h*smoothstep(83.,103.,p.x)*(1-_Wet);
    o.pos=UnityObjectToClipPos(p);o.world=mul(unity_ObjectToWorld,float4(p,1)).xyz;return o;
   }
   float4 frag(v2f i):SV_Target{
    float3 wp=i.world,ray=normalize(wp-_WorldSpaceCameraPos);
    float2 p=float2(wp.x,-wp.z);float t=_Time.y;
    float edge=81.+2.55*sin(.036*p.y)+.85*sin(.091*p.y+1.9);
    float q=p.x-edge;
    float2 uv=p*float2(.055,.015);
    float2 n=tex2D(_MainTex,uv+float2(.028*t,-.013*t)).rg-.5;
    float2 fine=tex2D(_MainTex,uv*2.6+float2(.091*t,.033*t)).rg-.5;
    float chop=3.75*n.y+1.2*fine.x;
    float waterline=q+1.35*sin(1.27*t+p.y*.154+sin(p.y*.21))+.65*sin(t*.8+p.y*.37)+chop;
    float3 ref=reflect(ray,normalize(float3(n.x,.98,n.y)*float3(.84,1,.44)));
    float3 env=tex2D(_SkyTex,float2(frac(.356+atan2(-ref.z,ref.x)*.15915),.5+asin(saturate(abs(ref.y)))*.31831)).rgb;
    float fr=pow(1-saturate(-ray.y),3.);
    if(_Wet>.5)return float4(env,smoothstep(-11.,-3.5,q+.56*sin(p.y*.41))*(.12+.36*fr));
    clip(waterline+.32);
    float phase=q*.641+1.55*t+sin(p.y*.25)*.56+sin(p.y*.051)*.75+chop;
    float white=1.-smoothstep(-.32,.45,waterline)+.55*(1.-smoothstep(.09,1.7,waterline+fine.y*6.));
    white+=smoothstep(.72,1.,cos(phase+fine.y*4.))*(1.-smoothstep(0.,43.,q))*(.65+.32*sin(.45*p.y+q*.18));
    float3 color=lerp(float3(.56,.81,.695),float3(.095,.582,.56),smoothstep(-.3,23.,q));
    color=lerp(color,float3(.035,.316,.48),smoothstep(12.,125.,q));
    float2 rel=p-_Vehicle.xy,axis=float2(sin(_Vehicle.z),cos(_Vehicle.z));
    float along=dot(rel,axis)*sign(_Vehicle.w);
    float side=abs(dot(rel,float2(axis.y,-axis.x)));
    float wake=1.-smoothstep(.11,.76,abs(side-(.89+.26*(along+1.5))+n.x*1.3));
    white+=wake*smoothstep(.2,9.,abs(_Vehicle.w))*smoothstep(-2.,-.45,along)*(1.-smoothstep(1.5,9.,along));
    color+=.18*n.x+.083*cos(phase);
    color=lerp(color,float3(.94,.98,.965)+fine.x*.8,saturate(white));
    color=lerp(color,float3(.445,.616,.704),smoothstep(105.,700.,distance(wp,_WorldSpaceCameraPos)));
    #if !defined(UNITY_COLORSPACE_GAMMA)
    color=GammaToLinearSpace(saturate(color));
    #endif
    return float4(lerp(color,env,fr*.43),max(smoothstep(-.32,3.5,waterline)*.86+.14,saturate(white)));
   }
   ENDCG
  }
 }
}

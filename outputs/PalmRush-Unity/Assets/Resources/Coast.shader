Shader "PalmRush/Coast"
{
 Properties
 {
  _MainTex("Surface",2D)="white"{}
  _SkyTex("Coastal panorama",2D)="white"{}
  _Grain("Surface grain",2D)="gray"{}
  _Bumps("Sand normals",2D)="bump"{}
  _Tint("Tint",Color)=(1,1,1,1)
  _Cut("Alpha cutoff",Float)=0
  _Paint("Paint",Color)=(1,1,1,1)
  _Metal("Metallic",Float)=0
  _Rough("Roughness",Float)=.7
  _Unlit("Emissive",Float)=0
  _Role("Surface type",Float)=0
  _Kinds("Car panel codes",Float)=0
  _Glow("Light power",Float)=0
  _SrcBlend("Blend",Float)=1
  _DstBlend("Destination",Float)=0
  _ZWrite("Write Z",Float)=1
  _Offset("Depth bias",Float)=0
 }
 SubShader
 {
  Tags {"RenderType"="Opaque" "Queue"="Geometry"}
  Cull Off
  Pass
  {
   Tags {"LightMode"="ForwardBase"}
   Blend [_SrcBlend] [_DstBlend]
   ZWrite [_ZWrite]
   Offset [_Offset], [_Offset]
   CGPROGRAM
   #pragma target 3.5
   #pragma vertex vert
   #pragma fragment frag
   #pragma multi_compile_fwdbase nolightmap nodirlightmap nodynlightmap novertexlight
   #include "UnityCG.cginc"
   #include "Lighting.cginc"
   #include "AutoLight.cginc"
   sampler2D _MainTex,_SkyTex,_Grain,_Bumps;
   float4 _Tint,_Paint,_MainTex_ST;
   float _Cut,_Metal,_Rough,_Unlit,_Kinds,_Role,_Glow;
   float _RadioOn;
   float4 _Vehicle;
   struct Attrib {
     float4 vertex:POSITION;
     float3 normal:NORMAL;
     float4 color:COLOR;
     float2 uv:TEXCOORD0;
     float3 wear:TEXCOORD1;
   };
   struct Out {
     float4 pos:SV_POSITION;
     float3 wp:TEXCOORD0;
     float2 uv:TEXCOORD1;
     float3 norm:TEXCOORD2;
     float4 col:COLOR;
     SHADOW_COORDS(3)
     float3 wear:TEXCOORD4;
   };
   Out vert(Attrib v) {
     Out o;
     o.pos=UnityObjectToClipPos(v.vertex);
     o.wp=mul(unity_ObjectToWorld,v.vertex).xyz;
     o.norm=UnityObjectToWorldNormal(v.normal);
     o.uv=TRANSFORM_TEX(v.uv,_MainTex);
     o.col=v.color;
     o.wear=v.wear;
     TRANSFER_SHADOW(o)
     return o;
   }
   float3 ToLinear(float3 c) {
    #if defined(UNITY_COLORSPACE_GAMMA)
    return GammaToLinearSpace(c);
    #else
    return c;
    #endif
   }
   float3 OutColor(float3 c) {
    #if defined(UNITY_COLORSPACE_GAMMA)
    return LinearToGammaSpace(max(c,0));
    #else
    return c;
    #endif
   }
   float3 sky(float3 d) {
     float2 uv=float2(frac(atan2(-d.z,d.x)*.15915494+.356),.5+asin(saturate(d.y*1.44))*.318309886);
     return ToLinear(tex2D(_SkyTex,uv).rgb);
   }
   float4 frag(Out i):SV_Target {
     float4 tex=tex2D(_MainTex,i.uv);
     clip(tex.a-_Cut);
     float alpha=tex.a*_Tint.a*(_Kinds>.5?1:i.col.a);
     float3 baseCol=i.col.rgb*ToLinear(tex.rgb)*ToLinear(_Tint.rgb);
     float3 V=normalize(_WorldSpaceCameraPos-i.wp);
     float range=length(_WorldSpaceCameraPos-i.wp);
     float3 N=normalize(i.norm);
     N=dot(N,V)<0?-N:N;
     float shine=_Metal,rgh=_Rough,lit=_Unlit;
     // The coupe shares one material across its body and lights. Only the
     // tail-light panels (kind 5) below should respond to its brake signal.
     float3 emission=(_Kinds>.5)?float3(0,0,0):baseCol*_Glow;
     if(_Role==1) {
       baseCol*=.81;
       float2 b=tex2D(_Bumps,i.uv).xy*2-1;
       float micro=tex2D(_Grain,i.uv*4.07).r;
       N=normalize(N+float3(b.x,.0,b.y)*.75+float3(1,0,.6)*(micro-.64)*.57);
     }
     if(_Role==2){
       float2 grid=abs(frac((i.wp.xz+45.0)/90.0)*90.0-45.0);
       float u=min(grid.x,grid.y);
       float wear=sin(u*1.43);
       float streak=.79+.033*sin(.41*i.wp.x+i.wp.z*.17)+.045*sin(-.29*i.wp.z);
       streak+=(1-smoothstep(7.3,9.,max(grid.x,grid.y)))*(.086*cos(u*2.95-.2)+.014*sin(12.*u)+.024*wear);
       baseCol*=float3(3.35,3.28,3.14)*(streak+ToLinear(tex2D(_MainTex,i.uv*.237).rgb).g*1.32);
     }
     // V on the river ribbon follows the 3D stream length. A positive phase
     // velocity therefore follows the water over the falls and around bends.
     if(_Role==13){
       float m=i.uv.y,u=i.uv.x,bank=abs(u),t=_Time.y;
       float drop=1-smoothstep(.22,.83,abs(N.y));
       float2 p=float2(u*2.07,m*.116);
       float2 wave=tex2D(_Bumps,p-float2(.037,.45)*t).rg*2-1;
       float3 turbulent=tex2D(_MainTex,p*.83+wave*.06-float2(.021,.34*t)).rgb;
       float3 spray=tex2D(_MainTex,float2(u*.85,m*.147)-float2(-.033,.68)*t).bgr;
       float2 jitter=wave+.42*(turbulent.rg-.5)+.3*(spray.bg-.5);
       N=normalize(N+float3(jitter.x,.01,jitter.y)*(.22+.23*drop));
       float still=smoothstep(989.,1021.,i.wp.z);
       float edge=smoothstep(.48,1.,bank+.05*wave.x);
       float shallow=saturate(edge+.125*turbulent.g+.11*sin(u*5.2+m*.025)+.1*still);
       float3 pool=lerp(float3(.005,.079,.081),float3(.055,.309,.195),shallow);
       float rim=min(abs(i.wp.z-384),min(abs(i.wp.z-661),abs(i.wp.z-913)));
       float foam=saturate((1-smoothstep(1.,17.,rim))*1.2+.73*smoothstep(.91,1.,bank)+.033);
       foam=max(foam,1.-smoothstep(.8,7.,length(i.wp.xz-float2(-768,1030))));
       float2 q=float2(u*.78,m*.0051-t*.088);
       float streak=tex2D(_MainTex,q+jitter*.025).r;
       float plume=saturate(.06+streak*.81+turbulent.g*.24+spray.r*.29-.15);
       float3 froth=float3(.50,.67,.69);
       baseCol=lerp(pool+.012*turbulent.r,froth,smoothstep(.35,1.13,foam*(.27+turbulent.g*.87+spray.b*.53)));
       baseCol=lerp(baseCol,lerp(float3(.027,.115,.115),froth,plume),drop);
       emission=drop*float3(.054,.066,.082)*plume;
       float join=1.-smoothstep(160.,206.,i.wp.z);
       float mid=1.-smoothstep(9.,14.,abs(i.wp.x+623.));
       baseCol=lerp(baseCol,lerp(float3(.102,.236,.156),float3(.024,.154,.153),mid),join);
       rgh=.21+.55*drop;shine=.32+.14*join;
     }
     if(_Role==11||_Role==12){
       float3 p=i.wp;
       float3 w=pow(abs(N),float3(4,4,4));
       w/=max(.001,w.x+w.y+w.z);
       float3 rock=ToLinear(tex2D(_Bumps,p.zy*.056).rgb)*w.x
                    +ToLinear(tex2D(_Bumps,p.xz*.068).rgb)*w.y
                    +ToLinear(tex2D(_Bumps,p.xy*.056).rgb)*w.z;
       float3 coarse=ToLinear(tex2D(_Bumps,float2(p.x+.63*p.z,p.y+.34*p.z)*.019).rgb);
       float a=tex2D(_Grain,p.xz*.051).r;
       float grit=rock.g+coarse.r*.36;
       float wall=smoothstep(.12,.52,1.-abs(N.y)+.36*(.28-grit));
       float3 stone=rock*(.33+.87*coarse.g)*float3(.82,.86,.91);
       if(_Role==11){
         float3 sod=ToLinear(tex.rgb)*i.col.rgb*(.8+1.28*a);
         baseCol=lerp(sod,stone,wall*.94);
         float fieldBlend=1.-smoothstep(160.,207.,p.z);
         baseCol=lerp(baseCol,ToLinear(tex.rgb)*(.65+.72*a),fieldBlend);
       }else{
         baseCol=i.col.rgb*stone*4.82;
       }
       N=normalize(N+float3(grit-.28,coarse.r-.26,.19-rock.b)*(.23+.43*wall));
     }
     if(_Role==14){
       N=normalize(float3(.34*N.x,.83,.34*N.z));
       baseCol*=.69+smoothstep(.0,.84,i.uv.y)*.44;
     }
     if(_Role==6||_Role==15) {
       // Lane space follows the bends. Break the edge paint at the village T.
       float across=abs(i.uv.x-.5)*8;
       float gravel=tex2D(_Grain,i.uv*3.3).x;
       float stains=tex2D(_MainTex,i.wp.xz*.027).g;
       float tracks=.095*cos((across-2.)*3.68)+.055*cos(across*1.7);
       baseCol*=float3(2.74,2.60,2.48)*(.46+stains*1.9+gravel*.18+tracks);
       float aa=clamp(fwidth(across)*.56,.008,.12);
       float outside=1-smoothstep(.049-aa,.067+aa,abs(across-3.71));
       float center=1-smoothstep(.044-aa,.058+aa,abs(across-.107));
       float ink=saturate(.32+.80*gravel)*saturate(1.2-aa*3.);
       float junction=distance(i.wp.xz,float2(-803,-180));
       float end=smoothstep(4.45,5.25,junction);
       if(_Role==6 && i.wp.z>74)end*=smoothstep(4.45,5.17,distance(i.wp.xz,float2(-1029,73)));
       if(_Role==15)end=smoothstep(15.2,17.9,distance(i.wp.xz,float2(-874,1051)));
       baseCol=lerp(baseCol,float3(.68,.66,.55),outside*ink*end);
       baseCol=lerp(baseCol,float3(.85,.44,.053),center*ink*end);
       baseCol+=.025*smoothstep(3.85,4.,across);
     }
     if(_Role==7) {
       float2 p=i.wp.xz;
       float a=tex2D(_Grain,p*.028).g;
       float b=tex2D(_Grain,p*.245).r;
       float c=tex2D(_Grain,p*.98).g;
       baseCol*=lerp(float3(.61,.68,.51),float3(1.46,1.22,1.21),saturate(1.7*a+.7*b+.8*c-1.10));
       baseCol*=.86+.10*cos(p.x*.13+p.y*.24)+.07*sin(p.y*.77-p.x*.041);
     }
     if(_Role==8) {
       float2 p=i.wp.xz, uv=p*float2(.073,.19);
       float t=_Time.y;
       float2 ripple=tex2D(_Bumps,uv+float2(t*.015,-t*.025)).rg-.5;
       ripple+=.4*(tex2D(_Bumps,uv.yx*.64+t*.026).rg-.5);
       N=normalize(float3(ripple.x*.65,1,ripple.y*.74));
       float deep=1-smoothstep(9.,14.,abs(i.wp.x+623.));
       baseCol=lerp(float3(.102,.236,.156),float3(.024,.154,.153),deep)+.06*ripple.x;
       rgh=.25; shine=.46;
     }
     if(_Role==9) {
       // Soft canopy lighting across the intersecting leaf clusters.
       N=normalize(float3(.18*N.x,.91,.18*N.z));
       baseCol*=.78+.19*tex.g;
     }
     if(_Role==10) {
       baseCol*=float3(2.45,2.38,2.02);
     }
     if(_Role==3){ baseCol*=ToLinear(_Paint.rgb); }
     if(_Role==4){return float4(.18,1,.85,pow(1-i.uv.y,4)*(.56+.085*sin(_Time.y*3+i.uv.y*18)));}
     if(_Role==5){
       float2 p=float2(i.uv.x,1-i.uv.y)*float2(768,384);
       float3 bg=ToLinear(float3(.072,.156,.201));
       float3 accent=ToLinear(float3(.53,.91,1.));
       if(_RadioOn<.5)return float4(OutColor(bg*.21),1);
       if(p.x>479 && abs(p.y-178)<73){
         float j=(p.x-492)/11.5;
         float t=_Time.y;
         float h=abs(23.5*sin(t*4.5+floor(j)*.85)+21.5*sin(floor(j)*5.3-t*8))+3.5;
         float bar=(j>=0 && j<21)?saturate((.31-abs(frac(j)-.33))*6+.5)*saturate(.5+.5*(h-abs(p.y-178))):0;
         baseCol=lerp(bg,accent,bar);
       }
       if(p.x>680 && p.y>292){
         // North rotates with the road as the driver turns.
         float2 v=p-float2(714,326);
         float2 up=float2(sin(_Vehicle.z),-cos(_Vehicle.z));
         float2 d=float2(abs(dot(v,float2(-up.y,up.x))),dot(v,up));
         float arrow=saturate(.5+min((24-d.y)*.42-d.x,d.y+10+d.x*.52));
         baseCol=lerp(bg,accent,arrow);
       }
     }
     if(_Kinds>.5){
       float k=i.col.a;
       if(k>3.5){
        emission=baseCol*(k>4.5?.23+_Glow:.48);
        baseCol*=.45;shine=.2;rgh=.16;
       }else if(k>2.5){shine=.88;rgh=.21;}
       else if(k>1.5){baseCol=float3(.021,.032,.043);shine=.53;rgh=.097;}
       else if(k>.5){baseCol*=ToLinear(_Paint.rgb)*.70;shine=.2;rgh=.26;}
       else {baseCol*=float3(.87,.91,.82);shine=.045;rgh=.83;}
     }
     // Damaged vehicles use a separate UV channel so changing the paint
     // preserves scraped clear coat and exposed primer at the contact patch.
     if(i.wear.z>.004){
       float2 p=i.wear.xy;
       float streak=p.y*41+p.x*1.6+sin(p.x*8+p.y*13)*.24;
       float grain=frac(sin(dot(floor(float2(p.x*4,streak)),float2(12.27,51.7)))*1827.42);
       float stripe=1-smoothstep(.035,.16,abs(frac(streak)-.5));
       float fade=1-smoothstep(8.,26.,range);
       float wear=saturate(i.wear.z);
       float scratch=stripe*smoothstep(.35,.91,grain)*fade*wear;
       float3 primer=lerp(float3(.039,.042,.046),float3(.38,.38,.36),step(.78,grain));
       baseCol=lerp(baseCol*(1-.63*wear),primer,scratch);
       rgh=lerp(rgh,.86,wear);
       shine*=1-.7*wear;
       emission*=1-.81*wear;
     }
     float3 L=normalize(_WorldSpaceLightPos0.xyz);
     float shadow=SHADOW_ATTENUATION(i);
     float light=saturate(dot(N,L))*shadow;
     float3 ambient=lerp(float3(.36,.29,.245),float3(.60,.652,.74),N.y*.5+.5);
     float3 direct=light*_LightColor0.rgb;
     float3 result=baseCol*(ambient+direct)*(1-.44*shine);
     if(shine>.03||rgh<.45){
       float3 reflection=reflect(-V,N);
       float fresnel=pow(1-saturate(dot(N,V)),4);
       float spec=pow(saturate(dot(reflection,L)),max(9.,130.-rgh*119.));
       float3 env=lerp(float3(.18,.16,.136),sky(reflection),smoothstep(-.1,.18,reflection.y));
       result+=(env*(.044+shine*.48+fresnel*.48)+spec*direct*.64)*(1-rgh);
     }
     result=lerp(result,baseCol,lit)+emission;
     // Preserve the silhouette of the highlands from the village, with a denser
     // marine haze in town. Distant slopes are cooler than the foreground.
     float upland=smoothstep(320,630,-_WorldSpaceCameraPos.x)*smoothstep(-179,193,_WorldSpaceCameraPos.z);
     float aerial=smoothstep(24.,63.,_WorldSpaceCameraPos.y)*smoothstep(405.,550.,-_WorldSpaceCameraPos.x);
     float depth=lerp(.00000807,.00000214,max(upland,aerial));
     if(_Role>=11&&_Role<=14)depth=_Role==11?.00000129:.0000021;
     float fog=exp(-depth*range*range);
     result=lerp(float3(.571,.672,.736),result,fog);
     return float4(OutColor(result),alpha);
   }
   ENDCG
  }
  Pass
  {
    Name "ShadowCaster"
    Tags { "LightMode"="ShadowCaster" }
    ZWrite On ZTest LEqual
    CGPROGRAM
    #pragma vertex vert
    #pragma fragment frag
    #pragma multi_compile_shadowcaster
    #include "UnityCG.cginc"
    sampler2D _MainTex;
    float _Cut;
    struct caster {V2F_SHADOW_CASTER; float2 uv:TEXCOORD1;};
    caster vert(appdata_base v){caster o; o.uv=v.texcoord.xy; TRANSFER_SHADOW_CASTER_NORMALOFFSET(o) return o;}
    float4 frag(caster i):SV_Target{clip(tex2D(_MainTex,i.uv).a-_Cut); SHADOW_CASTER_FRAGMENT(i)}
    ENDCG
  }
 }
}

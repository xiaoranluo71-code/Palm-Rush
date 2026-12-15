Shader "PalmRush/Cluster"
{
    Properties
    {
        _MainTex ("Gauge faces", 2D) = "black" {}
        _Digits  ("Digits and DNR alpha atlas", 2D) = "black" {}
        _Truck   ("Cayo layout", Range(0,1)) = 1
        _Speed   ("Signed speed (m/s)", Float) = 0
        _Turn    ("Steering", Range(-1,1)) = 0
        _Brake   ("Brake", Range(0,1)) = 0
        _Boost   ("Nitrous active", Range(0,1)) = 0
        _Fuel    ("Nitrous remaining", Range(0,1)) = 1
    }
    SubShader
    {
        Tags { "RenderType"="Opaque" "Queue"="Geometry" }
        Cull Off
        ZWrite On
        Pass
        {
            CGPROGRAM
            #pragma vertex vert
            #pragma fragment frag
            #pragma target 3.0

            sampler2D _MainTex, _Digits;
            float _Truck, _Speed, _Turn, _Brake, _Boost, _Fuel;

            struct ClusterVertex
            {
                float4 vertex : POSITION;
                float2 uv : TEXCOORD0;
            };
            struct ClusterVaryings
            {
                float4 pos : SV_POSITION;
                float2 uv : TEXCOORD0;
            };

            ClusterVaryings vert (ClusterVertex v)
            {
                ClusterVaryings o;
                o.pos = mul(UNITY_MATRIX_VP, mul(unity_ObjectToWorld, v.vertex));
                o.uv = v.uv;
                return o;
            }

            // The dial artwork is in 375 x 135 logical units, top left origin.
            float3 enamel(float3 c)
            {
                #ifdef UNITY_COLORSPACE_GAMMA
                    return c;
                #else
                    return c * (c * (c * 0.305306 + 0.682171) + 0.012523);
                #endif
            }
            float coverage(float distanceToEdge, float aa)
            {
                return saturate(0.5 - distanceToEdge / aa);
            }
            float rectangle(float2 p, float2 halfSize)
            {
                float2 q = abs(p) - halfSize;
                return max(q.x, q.y);
            }
            float glyph(float2 p, float2 center, float2 size, float index)
            {
                float2 q = (p - center) / size;
                float2 uv = float2((index + 0.5 + clamp(q.x,-0.48,0.48)) / 16.0,
                                    0.5 - clamp(q.y,-0.49,0.49));
                float alpha = tex2D(_Digits, uv).a;
                return alpha * step(max(abs(q.x),abs(q.y)),0.475);
            }
            float3 gauge(float3 c, float2 d, float reading, float aa)
            {
                float theta = 3.14159265 * (0.75 + 1.5 * saturate(reading));
                float2 axis = float2(cos(theta), sin(theta));
                float2 v = float2(dot(d,axis),dot(d,float2(-axis.y,axis.x)));
                float edge = max(-12.0-v.x,v.x-56.0);
                float taper = lerp(2.1,0.8,saturate((v.x+12.0)/68.0));
                float shadow = max(edge,abs(v.y-0.85)-taper-0.2);
                c = lerp(c,enamel(float3(0.06,0.05,0.055)),coverage(shadow,aa));
                float3 pointer = enamel(lerp(float3(1,0.157,0.157),float3(1,0.325,0.224),_Truck));
                c = lerp(c,pointer,coverage(max(edge,abs(v.y)-taper),aa));
                float glint = max(max(5.0-v.x,v.x-54.0),abs(v.y + taper*0.62)-0.4);
                c = lerp(c,enamel(float3(1,0.81,0.68)),coverage(glint,aa));
                float radius = length(d);
                c = lerp(c,enamel(float3(0.008,0.016,0.020)),coverage(radius-7.0,aa));
                c = lerp(c,enamel(float3(0.68,0.72,0.74)),coverage(radius-5.6,aa));
                return lerp(c,enamel(float3(0.13,0.15,0.17)),coverage(radius-4.4,aa));
            }

            float4 frag (ClusterVaryings i) : SV_Target
            {
                float2 p = float2(i.uv.x,1.0-i.uv.y) * float2(375.0,135.0);
                float2 px = fwidth(p);
                float aa = clamp(max(px.x,px.y),0.35,2.4);
                float3 c = tex2D(_MainTex,i.uv).rgb;
                float v = abs(_Speed);
                float km = min(999.0,floor(v*3.6+0.5));
                float ratio = v/13.0;
                float gear = clamp(floor(ratio),0.0,4.0);
                float rpm = lerp(0.125,0.113,_Truck) + saturate(ratio)*0.36
                          + (ratio-gear)*0.32 + gear*0.028 + _Boost*0.115;
                // Truck has the tachometer on the left, Kestrel has it on the right.
                float rightSide = step(187.5,p.x);
                float2 offset = p - float2(lerp(68.0,307.0,rightSide),67.5);
                float reading = lerp(km/240.0,min(rpm,0.97),abs(_Truck-rightSide));
                c = gauge(c,offset,reading,aa);

                float hundreds = floor(km/100.0);
                float tens = floor(km/10.0) - hundreds*10.0;
                float units = km - floor(km/10.0)*10.0;
                float hasTens = step(10.0,km), hasHundreds = step(100.0,km);
                float lastX = 176.0 + 11.8*(hasTens+hasHundreds);
                float2 cell = float2(32.0,52.0);
                float number = glyph(p,float2(lastX,51.0),cell,units);
                number += hasTens * glyph(p,float2(lastX-23.6,51.0),cell,tens);
                number += hasHundreds * glyph(p,float2(lastX-47.2,51.0),cell,hundreds);
                float3 readoutTint = enamel(lerp(float3(1,0.96,0.86),float3(0.95,0.98,1),_Truck));
                c = lerp(c,readoutTint,saturate(number));

                float reverseGear = 1.0-step(-0.1,_Speed);
                float mode = _Speed>0.2 ? 10.0 : 11.0+reverseGear;
                float3 status = enamel(lerp(float3(0.6,1,0.79),float3(1,0.71,0.34),reverseGear));
                float box = abs(rectangle(p-float2(225,51),float2(10,12)))-0.72;
                float gearGlyph = glyph(p,float2(225,51),float2(13.4,20.0),mode);
                c = lerp(c,status,max(coverage(box,aa),gearGlyph));

                // Parking / brake warning and the twelve-segment nitrous gauge.
                float2 bp = p-float2(225,75);
                float warning = abs(length(bp)-5.1)-0.78;
                warning = min(warning,rectangle(bp+float2(0,1.2),float2(0.78,1.8)));
                warning = min(warning,length(bp-float2(0,2.35))-0.9);
                c = lerp(c,enamel(float3(1,0.28,0.21)),saturate(_Brake)*coverage(warning,aa));

                float segment = clamp(floor((p.x-163.3)/6.0),0.0,11.0);
                float filled = floor(saturate(_Fuel)*12.0+0.5);
                float2 bar = p - float2(166.3+segment*6.0,100.5);
                float3 accent = lerp(float3(1,0.67,0.31),float3(0.42,0.86,1),_Truck);
                accent = lerp(accent,float3(0.69,1,1),saturate(_Boost));
                float3 barColor = lerp(float3(0.20,0.235,0.26),accent,step(segment+0.5,filled));
                c = lerp(c,enamel(barColor),coverage(rectangle(bar,float2(2.3,4.5)),aa));

                float side = _Turn>0.0 ? 1.0 : -1.0;
                float2 arrow = p-float2(187.5-side*43.0,22.0);
                arrow.x *= -side;
                float stem = rectangle(arrow+float2(2,0),float2(4,1.6));
                float head = max(1.0-arrow.x,arrow.x+abs(arrow.y)*1.2-7.0);
                float blink = step(0.55,abs(_Turn))*step(frac(_Time.y/0.74),0.42/0.74);
                c = lerp(c,enamel(float3(0.34,1,0.58)),coverage(min(stem,head),aa)*blink);
                return float4(c,1.0);
            }
            ENDCG
        }
    }
    Fallback Off
}

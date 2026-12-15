using System;
using System.Collections.Generic;
using UnityEngine;
using UnityEngine.Rendering;

namespace PalmRush
{
    // Shared cast concrete, galvanized rail and warning signs around the
    // outside of the asphalt. Geometry only; Drive resolves the solid edges.
    public sealed class CityRail : IDisposable
    {
        readonly Transform group;
        readonly List<Mesh> meshes = new List<Mesh>();
        readonly Texture2D aggregate;

        public CityRail(Transform parent, CoastWorld world)
        {
            group = CoastWorld.Child(parent,"Perimeter guardrails");
            aggregate = Concrete();
            Material finish = world.Create("Coast");
            finish.mainTexture = aggregate;
            finish.SetFloat("_Rough",.74f);
            var b = new Builder(this,finish);
            b.SkylineGround();
            // Map-space endpoints, traversed so the roadway is on the inside.
            b.Run(-382.8f,385.8f,-382.8f,188,true);
            b.Run(-382.8f,172,-382.8f,-385.8f,true);
            b.Run(-382.8f,-385.8f,16.5f,-385.8f,true);
            b.Run(16.5f,385.8f,-382.8f,385.8f,true);
            b.Run(16.5f,-385.8f,16.5f,-373f,false);
            b.Run(16.5f,373f,16.5f,385.8f,false);
        }

        static Texture2D Concrete()
        {
            // One repeating tile of fine aggregate, pores and rain streaks.
            var tex = new Texture2D(256,128,TextureFormat.RGB24,true) {
                name="Precast aggregate", wrapMode=TextureWrapMode.Repeat,
                filterMode=FilterMode.Trilinear, anisoLevel=4
            };
            var rng = new System.Random(437);
            var pixels = new Color32[256*128];
            for (int x=0; x<256; ++x)
            {
                float runoff = (float)rng.NextDouble()*11;
                for (int y=0; y<128; ++y)
                {
                    int k = 252-rng.Next(22)-(int)(runoff*(.5f+.5f*Mathf.Cos(y*.049087f)));
                    if (rng.Next(40)==0) k-=rng.Next(20,80);
                    if (x<8 && y<8) k=255; // plain swatch for signs and steel
                    pixels[x+256*y]=new Color32((byte)k,(byte)k,(byte)k,255);
                }
            }
            tex.SetPixels32(pixels);
            tex.Apply(true,true);
            return tex;
        }

        public void Dispose()
        {
            if (group) UnityEngine.Object.Destroy(group.gameObject);
            foreach (Mesh m in meshes) UnityEngine.Object.Destroy(m);
            if (aggregate) UnityEngine.Object.Destroy(aggregate);
        }

        sealed class Builder
        {
            readonly CityRail owner;
            readonly Material material;
            readonly List<Vector3> pos = new List<Vector3>(), normals = new List<Vector3>();
            readonly List<Vector2> uv = new List<Vector2>();
            readonly List<Color> colors = new List<Color>();
            readonly List<int> triangles = new List<int>();
            static readonly Color ConcreteColor = Paint(0xd5d2c6), Steel = Paint(0x89979a),
                Foot = Paint(0x4c5557), Stripe = Paint(0xffbd19), Black = Paint(0x191d1f),
                Enamel = Paint(0xfaf3d9), Joint = Paint(0x686961);
            static readonly Vector2 Blank = new Vector2(.015625f,.03125f);
            static readonly Vector3 Up = Vector3.up;
            Vector3 start, along, inward;

            public Builder(CityRail owner, Material material)
            {
                this.owner=owner;
                this.material=material;
            }

            static Color Paint(int hex)
            {
                Color c=new Color32((byte)(hex>>16),(byte)(hex>>8),(byte)hex,255);
                return c.linear;
            }

            Vector3 P(float distance, float y, float offset)
            {
                Vector3 p=start+along*distance+inward*offset;
                p.y=Drive.Ground(p.x,-p.z)+y;
                return p;
            }

            void Quad(Vector3 a,Vector3 b,Vector3 c,Vector3 d,Color tint,bool stone=false)
            {
                int i=pos.Count;
                pos.Add(a); pos.Add(b); pos.Add(c); pos.Add(d);
                Vector3 n=Vector3.Cross(b-a,d-a).normalized;
                tint.a=1;
                for (int k=0;k<4;k++)
                {
                    normals.Add(n);
                    colors.Add(tint);
                    Vector3 p=pos[i+k];
                    uv.Add(stone ? new Vector2((p.x+p.z)*.49f,p.y*.98f) : Blank);
                }
                triangles.Add(i);triangles.Add(i+1);triangles.Add(i+2);
                triangles.Add(i);triangles.Add(i+2);triangles.Add(i+3);
            }

            void Face(float a,float b,float low,float high,float front,Color color)
            {
                Quad(P(a,low,front),P(a,high,front),P(b,high,front),P(b,low,front),color);
            }

            void Box(float x,float w,float y,float h,float rear,float face,Color tint)
            {
                float a=x-w*.5f,b=x+w*.5f;
                Vector3 p=P(a,y,rear),q=P(b,y,rear),r=P(b,y,face),s=P(a,y,face),u=Up*h;
                Quad(s,s+u,r+u,r,tint);
                Quad(q,q+u,p+u,p,tint*.72f);
                Quad(p,p+u,s+u,s,tint*.87f);
                Quad(r,r+u,q+u,q,tint*.87f);
                Quad(s+u,p+u,q+u,r+u,tint*1.12f);
                Quad(s,r,q,p,tint*.58f);
            }

            void Sign(float x,int direction)
            {
                // The paired chevrons at through streets split left and right.
                // The last street at either end points back toward the city.
                for (int i=-1;i<=1;i+=2)
                    Box(x+i*.76f,.065f,.64f,1.05f,-.042f,.042f,Steel);
                Box(x,2.74f,1.24f,.98f,.040f,.116f,Foot);
                Face(x-1.35f,x+1.35f,1.26f,2.20f,.121f,Stripe);
                Face(x-1.31f,x+1.31f,1.30f,2.16f,.126f,Black);
                Face(x-1.275f,x+1.275f,1.335f,2.125f,.131f,Stripe);
                for (int i=0;i<4;i++)
                {
                    int sign = direction==0 ? (i<2?-1:1) : direction;
                    float cx=x+(i-1.5f)*.605f;
                    for (int j=-1;j<=1;j+=2)
                    {
                        float y=1.73f+j*.36f;
                        Quad(P(cx-.252f*sign,y,.14f),P(cx-.015f*sign,y,.14f),
                             P(cx+.26f*sign,1.73f,.14f),P(cx+.018f*sign,1.73f,.14f),Black);
                    }
                }
            }

            void Block(float a,float b,int index)
            {
                float middle=(a+b)*.5f;
                Color mix=ConcreteColor*(.94f+.065f*Mathf.Sin(28.1f*index));
                // Wide foot, battered shoulder, thin upstand and bevelled crown.
                Strip(a,b,-.16f,.26f,.145f,.26f,mix*.65f);
                Strip(a,b,.145f,.26f,.374f,.139f,mix*.86f);
                Strip(a,b,.374f,.139f,.693f,.108f,mix);
                Strip(a,b,.693f,.108f,.73f,.071f,mix*1.08f);
                Strip(a,b,.73f,.071f,.73f,-.112f,mix*1.06f);
                Strip(a,b,.73f,-.112f,-.16f,-.26f,mix*.76f);
                Strip(a,a+.022f,.15f,.263f,.374f,.145f,Joint);
                Strip(a,a+.022f,.374f,.145f,.691f,.114f,Joint);
                Box(middle,.22f,.73f,.036f,-.105f,.066f,Foot);
                Box(middle,.087f,.766f,.228f,-.067f,.021f,Steel);
                Face(middle-.24f,middle+.24f,.451f,.63f,.14f,Foot);
                Face(middle-.212f,middle+.212f,.477f,.605f,.147f,Enamel);
                Face(middle-.175f,middle+.175f,.477f,.605f,.154f,Stripe);
                for (int i=0;i<8;i++)
                {
                    float t=i*Mathf.PI*.25f, u=t+Mathf.PI*.25f;
                    float y=.991f+.061f*Mathf.Sin(t),z=.061f*Mathf.Cos(t)-.022f;
                    float y2=.991f+.061f*Mathf.Sin(u),z2=.061f*Mathf.Cos(u)-.022f;
                    Color pipe=Steel*(i==1 ? 1.55f : i==0 ? 1.16f : .86f);
                    Quad(P(a,y,z),P(a,y2,z2),P(b,y2,z2),P(b,y,z),pipe);
                }
            }

            void Strip(float a,float b,float y0,float z0,float y1,float z1,Color c)
            {
                Quad(P(a,y0,z0),P(a,y1,z1),P(b,y1,z1),P(b,y0,z0),c,true);
            }

            // The old landscaping stopped at the first row of distant towers.
            // Extend the ground under the skyline, behind the playable streets.
            public void SkylineGround()
            {
                void Patch(float x0,float x1,float z0,float z1,int tint)
                {
                    const float y = .018f;
                    Quad(new Vector3(x0,y,z0),new Vector3(x0,y,z1),
                         new Vector3(x1,y,z1),new Vector3(x1,y,z0),Paint(tint),true);
                }
                // Leave the canal below the bridge clear of the skyline plane.
                Patch(-606,-428,-1050,1050,0x727968);
                Patch(-428,-423,-1050,1050,0xb5afa4);
                Patch(-423,-412,-1050,1050,0x5f605d);
                Patch(-412,-405,-1050,1050,0xaba79a);
                Patch(-405,59,402,1050,0x7c826d);
                Patch(-405,59,-1050,-402,0x7c826d);
                Flush();
            }

            public void Run(float x0,float z0,float x1,float z1,bool signs)
            {
                start=new Vector3(x0,0,-z0);
                Vector3 span=new Vector3(x1,0,-z1)-start;
                float len=span.magnitude;
                along=span/len;
                inward=Vector3.Cross(Up,along);
                int count=Mathf.CeilToInt(len/4f);
                for (int i=0;i<count;++i)
                {
                    float a=len*i/count,b=len*(i+1)/count;
                    Block(a,b,i);
                    if (signs)
                    {
                        float s=Vector3.Dot(start,along);
                        float at=90f*Mathf.Round((s+(a+b)*.5f)/90f)-s;
                        if (at>=a && at<b)
                            Sign(at,at<30?1:at>len-30?-1:0);
                    }
                    if (!signs && (i==0 || i==count-1))
                        Box(i==0 ? a+.032f : b-.032f,.064f,-.1f,.83f,-.15f,.15f,Joint);
                    if (i%50==49 || i==count-1) Flush();
                }
            }

            // A batch covers roughly two city blocks, so the camera can cull
            // distant sides without issuing a separate draw per guardrail.
            void Flush()
            {
                var mesh=new Mesh {name="Street edge "+owner.meshes.Count};
                mesh.SetVertices(pos);mesh.SetNormals(normals);mesh.SetUVs(0,uv);
                mesh.SetColors(colors);mesh.SetTriangles(triangles,0);
                mesh.UploadMeshData(true);
                owner.meshes.Add(mesh);
                var go=CoastWorld.Child(owner.group,mesh.name).gameObject;
                go.AddComponent<MeshFilter>().sharedMesh=mesh;
                var renderer=go.AddComponent<MeshRenderer>();
                renderer.sharedMaterial=material;
                renderer.shadowCastingMode=ShadowCastingMode.TwoSided;
                renderer.lightProbeUsage=LightProbeUsage.Off;
                renderer.reflectionProbeUsage=ReflectionProbeUsage.Off;
                pos.Clear();normals.Clear();uv.Clear();colors.Clear();triangles.Clear();
            }
        }
    }
}

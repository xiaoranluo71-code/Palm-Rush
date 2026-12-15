using System.Collections.Generic;
using UnityEngine;
using UnityEngine.Rendering;

namespace PalmRush
{
    // Traffic shares its body meshes until first impact. A changed panel belongs
    // only to this car; swapping the original back also restores the finish.
    public sealed class CarDamage : System.IDisposable
    {
        readonly Transform root;
        readonly Dictionary<MeshFilter,Panel> damaged = new Dictionary<MeshFilter,Panel>();
        MeshFilter[] parts;

        public CarDamage(Transform root) { this.root = root; }

        public void Strike(Vector3 point, Vector3 outward, float speed)
        {
            if (!root || speed < 1.7f) return;
            Vector3 n = root.InverseTransformDirection(outward);
            n.y = 0;
            if (n.sqrMagnitude < .001f) return;
            n.Normalize();
            Vector3 center = root.InverseTransformPoint(point);
            center.y = Mathf.Clamp(center.y, .46f, .82f);
            float impact = Mathf.Clamp01((speed - 1.7f) / 32f);
            Vector3 tangent = new Vector3(n.z,0,-n.x);
            float width = .45f + Mathf.Sqrt(impact) * .97f;
            float height = .33f + .64f * impact;
            float depth = .52f + .81f * impact;
            if (parts == null) parts = root.GetComponentsInChildren<MeshFilter>(true);
            foreach (var filter in parts)
            {
                var src = filter.sharedMesh;
                if (!src || !src.isReadable || src.bounds.max.y < .13f) continue;
                string section = filter.transform.parent.name;
                if (section == "Ground" || section == "Boost" || section == "FrontRight" ||
                    section == "FrontLeft" || section == "RearRight" || section == "RearLeft") continue;

                Matrix4x4 toBody = root.worldToLocalMatrix * filter.transform.localToWorldMatrix;
                Matrix4x4 toPanel = toBody.inverse;
                if (src.bounds.SqrDistance(toPanel.MultiplyPoint3x4(center)) > width*width) continue;
                if (!damaged.TryGetValue(filter,out var panel))
                {
                    var finish = filter.GetComponent<MeshRenderer>().sharedMaterial;
                    if (finish && finish.HasProperty("_DstBlend") && finish.GetInt("_DstBlend") == (int)BlendMode.One)
                        continue; // Additive lamps and exhaust flares are not sheet metal.
                    panel = new Panel(filter);
                    damaged.Add(filter,panel);
                }
                panel.Crush(toBody, toPanel, center, n, tangent, impact, width, height, depth);
            }
        }

        public void Reset()
        {
            foreach (var item in damaged)
            {
                if (item.Key) item.Key.sharedMesh = item.Value.original;
                Object.Destroy(item.Value.mesh);
            }
            damaged.Clear();
        }
        public void Dispose() { Reset(); }

        sealed class Panel
        {
            public readonly Mesh original, mesh;
            readonly Vector3[] rest, vertices, normals, scars;

            public Panel(MeshFilter filter)
            {
                original = filter.sharedMesh;
                var surface = new Surface(original);
                rest = surface.pos.ToArray();
                vertices = (Vector3[])rest.Clone();
                normals = surface.norm.ToArray();
                scars = new Vector3[rest.Length];
                // UV1 stores coordinates attached to the pristine panel and
                // cumulative wear. Material codes already occupy vertex alpha.
                for (int i=0; i<rest.Length; ++i)
                    scars[i] = new Vector3(rest[i].x + rest[i].z*.87f,rest[i].y,0);
                mesh = new Mesh { name = original.name + " (impacted)",
                    indexFormat = rest.Length > 65534 ? IndexFormat.UInt32 : IndexFormat.UInt16 };
                mesh.vertices = vertices;
                mesh.normals = normals;
                mesh.SetColors(surface.rgb);
                mesh.SetUVs(0,surface.uv);
                mesh.SetTriangles(surface.indices,0);
                filter.sharedMesh = mesh;
            }

            public void Crush(Matrix4x4 toBody, Matrix4x4 toPanel, Vector3 center, Vector3 n,
                              Vector3 tangent, float hit, float width, float height, float depth)
            {
                // Compression ramps up after light paint damage. Doors have less
                // travel than the crush zones in front of and behind the cabin.
                float strength = (.19f + .22f*n.z*n.z) * hit * (.48f + .52f*hit);
                float invW = 1/(width*width), invH = 1/(height*height), invD = 1/(depth*depth);
                for (int i=0; i<rest.Length; ++i)
                {
                    Vector3 p = toBody.MultiplyPoint3x4(rest[i]);
                    Vector3 delta = p-center;
                    float h = delta.y;
                    if (Mathf.Abs(h)>height || p.y<.12f) continue;
                    float s = Vector3.Dot(delta,tangent), d = Vector3.Dot(delta,n);
                    float q = s*s*invW + h*h*invH + d*d*invD;
                    if (q>=1) continue;
                    float falloff = 1-q;
                    float weight = falloff*falloff*(1+q)*Mathf.Clamp01((p.y-.12f)*4.2f);
                    float phase = 17*s + 9*d - 11*h;
                    float buckle = Mathf.Sin(phase);
                    float crush = strength*weight;
                    Vector3 movement = -n*(1+.12f*buckle) + Vector3.up*(.2f+.1f*buckle);
                    Vector3 offset = toBody.MultiplyVector(vertices[i]-rest[i]) + movement*crush;
                    // Bound accumulated damage in model space, keeping the floor,
                    // wheels and cabin intact even after repeated contact.
                    offset.x = Mathf.Clamp(offset.x,-.22f,.22f);
                    offset.z = Mathf.Clamp(offset.z,-.49f,.49f);
                    offset.y = Mathf.Clamp(offset.y,0,.13f);
                    vertices[i] = rest[i]+toPanel.MultiplyVector(offset);

                    // Bend the imported normals with the surface, preserving
                    // the designer's smooth shading and hard panel boundaries.
                    Vector3 normal = toBody.MultiplyVector(normals[i]);
                    Vector3 grad = tangent*(s*invW)+n*(d*invD)+Vector3.up*(h*invH);
                    grad *= -2*strength*falloff*(1+3*q);
                    grad += (17*tangent + 9*n - 11*Vector3.up)*(.12f*crush*Mathf.Cos(phase));
                    normal -= grad*Vector3.Dot(normal,movement);
                    normals[i] = toPanel.MultiplyVector(normal).normalized;

                    float wear = weight*(.27f+1.22f*Mathf.Sqrt(hit));
                    scars[i].z = Mathf.Min(1,scars[i].z+wear);
                }
                mesh.vertices = vertices;
                mesh.normals = normals;
                mesh.SetUVs(1,scars);
                mesh.RecalculateBounds();
            }
        }

        // Some traffic doors are only two triangles. Bisect long edges so
        // a contact in the middle actually leaves a local depression. Always
        // split the longest edge to give neighbours the same edge samples.
        sealed class Surface
        {
            public readonly List<Vector3> pos = new List<Vector3>(), norm = new List<Vector3>();
            public readonly List<Color> rgb = new List<Color>();
            public readonly List<Vector2> uv = new List<Vector2>();
            public readonly List<int> indices = new List<int>();
            readonly float maxEdgeSquared;

            public Surface(Mesh source)
            {
                maxEdgeSquared = source.bounds.size.z>8 ? .25f : .134f;
                source.GetVertices(pos); source.GetNormals(norm);
                source.GetColors(rgb); source.GetUVs(0,uv);
                int[] triangles=source.triangles;
                for (int i=0;i<triangles.Length;i+=3)
                    Refine(triangles[i],triangles[i+1],triangles[i+2],0);
            }

            void Refine(int a,int b,int c,int depth)
            {
                float ab=(pos[a]-pos[b]).sqrMagnitude, bc=(pos[b]-pos[c]).sqrMagnitude,
                      ca=(pos[c]-pos[a]).sqrMagnitude;
                if (depth>=11 || (ab<maxEdgeSquared && bc<maxEdgeSquared && ca<maxEdgeSquared))
                {
                    indices.Add(a);indices.Add(b);indices.Add(c);
                    return;
                }
                if (bc>ab && bc>=ca) { int t=a;a=b;b=c;c=t; }
                else if (ca>ab && ca>bc) { int t=c;c=b;b=a;a=t; }
                int mid=pos.Count;
                pos.Add((pos[a]+pos[b])*.5f);
                norm.Add((norm[a]+norm[b]).normalized);
                rgb.Add((rgb[a]+rgb[b])*.5f);
                uv.Add((uv[a]+uv[b])*.5f);
                Refine(a,mid,c,depth+1);
                Refine(mid,b,c,depth+1);
            }
        }
    }
}

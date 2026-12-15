using UnityEngine;
using UnityEngine.Rendering;

namespace PalmRush
{
    // Persistent marks, sand plumes and sea spray. Three pooled meshes for the
    // entire map, with no objects created or destroyed as individual tyres move.
    public sealed class BeachFX
    {
        internal sealed class Quads
        {
            readonly GameObject node;
            readonly MeshRenderer renderer;
            readonly Material material;
            readonly Mesh mesh;
            readonly Vector3[] positions;
            readonly Vector2[] uv;
            readonly Color32[] colour;
            int head, count;
            bool dirty;

            public Quads(Transform parent, Shader shader, Texture tex, int capacity, int order, string name)
            {
                node = new GameObject(name);
                node.transform.SetParent(parent, true);
                mesh = new Mesh { name = name };
                mesh.MarkDynamic();
                node.AddComponent<MeshFilter>().sharedMesh = mesh;
                renderer = node.AddComponent<MeshRenderer>();
                renderer.shadowCastingMode = ShadowCastingMode.Off;
                renderer.receiveShadows = false;
                renderer.enabled = false;
                material = new Material(shader) { name = name };
                material.SetTexture("_MainTex", tex);
                if (material.HasProperty("_Tint")) material.SetColor("_Tint", Color.white);
                if (material.HasProperty("_Cull")) material.SetInt("_Cull", (int)CullMode.Off);
                if (material.HasProperty("_Unlit")) material.SetFloat("_Unlit", 1f);
                if (material.HasProperty("_SrcBlend")) material.SetInt("_SrcBlend", (int)BlendMode.SrcAlpha);
                if (material.HasProperty("_DstBlend")) material.SetInt("_DstBlend", (int)BlendMode.OneMinusSrcAlpha);
                if (material.HasProperty("_ZWrite")) material.SetInt("_ZWrite", 0);
                material.renderQueue = (int)RenderQueue.Transparent + order;
                renderer.sharedMaterial = material;

                positions = new Vector3[capacity * 4];
                uv = new Vector2[capacity * 4];
                colour = new Color32[capacity * 4];
                var indices = new int[capacity * 6];
                for (int i = 0; i < capacity; i++)
                {
                    int v = i * 4, t = i * 6;
                    indices[t] = v; indices[t + 1] = v + 2; indices[t + 2] = v + 1;
                    indices[t + 3] = v + 1; indices[t + 4] = v + 2; indices[t + 5] = v + 3;
                }
                mesh.vertices = positions;
                mesh.triangles = indices;
                mesh.bounds = new Bounds(new Vector3(-145, 1, 0), new Vector3(540, 40, 810));
            }

            public void Add(Vector3 a, Vector3 b, Vector3 c, Vector3 d, float start, float end, Color32 tint)
            {
                int i = head;
                positions[i] = a; positions[i + 1] = b;
                positions[i + 2] = c; positions[i + 3] = d;
                uv[i] = new Vector2(0, start); uv[i + 1] = new Vector2(1, start);
                uv[i + 2] = new Vector2(0, end); uv[i + 3] = new Vector2(1, end);
                colour[i] = colour[i + 1] = colour[i + 2] = colour[i + 3] = tint;
                head = (head + 4) % positions.Length;
                count = Mathf.Min(positions.Length, count + 4);
                dirty = true;
            }

            public void Clear()
            {
                if (count > 0)
                {
                    System.Array.Clear(positions, 0, count);
                    count = head = 0;
                    renderer.enabled = false;
                }
            }

            public void Upload()
            {
                if (!dirty || count == 0) return;
                mesh.vertices = positions;
                mesh.uv = uv;
                mesh.colors32 = colour;
                renderer.enabled = true;
                dirty = false;
            }

            public void Dispose()
            {
                if (node) Object.Destroy(node);
                if (mesh) Object.Destroy(mesh);
                if (material) Object.Destroy(material);
            }
        }

        struct Mote
        {
            public Vector3 position, velocity;
            public float life, ttl, size, gravity;
            public Color tint;
            public bool drop;
        }

        struct Track
        {
            public Vector3 left, right;
            public float length;
            public int kind;
        }

        Track[] previous = new Track[2];
        readonly Mote[] motes = new Mote[540];
        readonly float[] carry = new float[2];
        readonly Quads tread, rubber, plume;
        readonly Texture2D skids, glow;
        readonly System.Random random = new System.Random(5594);
        int next;
        Camera viewer;

        public BeachFX(Transform parent)
        {
            Shader shader = Shader.Find("PalmRush/Coast");
            if (!shader) shader = Shader.Find("Sprites/Default");
            var print = Resources.Load<Texture2D>("Art/Tread");
            if (print) print.wrapMode = TextureWrapMode.Repeat;
            skids = Mask(false);
            glow = Mask(true);
            tread = new Quads(parent, shader, print ? print : skids, 1152, 10, "Sand tread");
            rubber = new Quads(parent, shader, skids, 480, 11, "Rubber streaks");
            plume = new Quads(parent, shader, glow, motes.Length, 12, "Spray and dust");
        }

        static Texture2D Mask(bool radial)
        {
            const int n = 64;
            var tex = new Texture2D(n, n, TextureFormat.RGBA32, true);
            tex.name = radial ? "Soft particle" : "Tyre rubber";
            tex.wrapMode = radial ? TextureWrapMode.Clamp : TextureWrapMode.Repeat;
            var pixels = new Color32[n * n];
            for (int y = 0; y < n; y++)
            for (int x = 0; x < n; x++)
            {
                float u = (2 * x + 1f) / n - 1, v = (2 * y + 1f) / n - 1;
                float a = radial ? Mathf.Clamp01(1 - u * u - v * v)
                                 : Mathf.Clamp01((1 - Mathf.Abs(u)) * 5) * (.87f + .13f * Mathf.Sin(22 * u));
                pixels[y * n + x] = new Color32(255, 255, 255, (byte)(255 * a * a));
            }
            tex.SetPixels32(pixels);
            tex.Apply(true, true);
            return tex;
        }

        static Vector3 Surface(float x, float z)
        {
            return new Vector3(x, Drive.Ground(x, z) + .036f, -z);
        }

        void Mark(int slot, float x, float z, float sin, float cos, bool drifting, float speed)
        {
            int kind = x > 17.7f && x < Drive.Coast(z) - .3f ? 1 : (drifting && x < 9 ? 2 : 0);
            if (kind == 0) { previous[slot].kind = 0; return; }
            float w = kind == 1 ? .2f : .13f;
            var left = Surface(x - cos * w, z + sin * w);
            var right = Surface(x + cos * w, z - sin * w);
            Track last = previous[slot];
            float phase = 0;
            if (last.kind == kind)
            {
                float d = Vector3.Distance(left, last.left);
                if (d < .20f) return;
                // Never join two points on opposite sides of a recovery teleport.
                if (d < 8 && speed > .01f)
                {
                    var strip = kind == 1 ? tread : rubber;
                    Color32 tint = kind == 1 ? new Color32(255, 255, 255, 184) : new Color32(34, 27, 42, 178);
                    phase = last.length;
                    int parts = Mathf.CeilToInt(d / .85f);
                    Vector3 a = last.left, b = last.right;
                    for (int i = 1; i <= parts; i++)
                    {
                        float t = (float)i / parts;
                        var p = Vector3.Lerp(last.left, left, t);
                        var q = Vector3.Lerp(last.right, right, t);
                        p.y = Drive.Ground(p.x, -p.z) + .036f;
                        q.y = Drive.Ground(q.x, -q.z) + .036f;
                        float end = phase + d / (parts * 1.13f);
                        strip.Add(a, b, p, q, phase, end, tint);
                        phase = end - Mathf.Floor(end);
                        a = p; b = q;
                    }
                }
            }
            previous[slot] = new Track { left = left, right = right, kind = kind, length = phase };
        }

        float Rand() { return (float)random.NextDouble(); }

        void Emit(float x, float z, float sin, float cos, float side, float v, bool spray, bool smoke)
        {
            bool drop = spray && Rand() < .81f;
            float spread = (.4f + Rand()) * side * (spray ? 3.2f : .83f);
            float wake = v * .062f;
            float ttl = (.28f + Rand() * .42f) * (spray ? 1f : 1.22f);
            var m = new Mote();
            m.position = new Vector3(x, Mathf.Max(Drive.Ground(x, z) + .17f, -1.03f), -z);
            m.velocity = new Vector3(spread * cos + sin * wake, (spray ? 2.9f : .86f) * (.32f + Rand()),
                                     spread * sin - cos * wake);
            m.ttl = m.life = ttl;
            m.gravity = spray ? -8.7f : -.35f;
            m.drop = drop;
            m.size = drop ? .023f + Rand() * .085f : spray ? .20f + Rand() * .35f : .31f + Rand() * .53f;
            m.tint = spray ? new Color(.97f, 1f, .997f, drop ? .91f : .53f)
                           : smoke ? new Color(.91f, .90f, .93f, .32f) : new Color(.94f, .86f, .68f, .27f);
            motes[next] = m;
            next = (next + 1) % motes.Length;
        }

        public void Step(Drive c, float dt)
        {
            if (dt <= 0) return;
            float sin = Mathf.Sin(c.yaw), cos = Mathf.Cos(c.yaw), speed = Mathf.Abs(c.v);
            float slip = Mathf.Abs(c.VelocityX*cos + c.VelocityZ*sin);
            bool sliding = c.drift || slip > 3.6f;
            if(sliding) speed=Mathf.Max(speed, slip);
            for (int i = 0; i < 2; i++)
            {
                float s = i == 0 ? -1f : 1f;
                float rear = c.truck ? 1.58f : 1.407f;
                float outer = s * (c.truck ? .88f : .925f);
                float x = c.x + sin * rear + cos * outer;
                float z = c.z + cos * rear - sin * outer;
                if(sliding && x<9)
                {
                    float vx=c.VelocityX,vz=c.VelocityZ;
                    float mag=Mathf.Max(.1f,Mathf.Sqrt(vx*vx+vz*vz));
                    Mark(i,x,z,-vx/mag,-vz/mag,true,speed);
                }
                else Mark(i,x,z,sin,cos,false,speed);
                bool smoke = x < 9 && sliding;
                if (speed <= 1.1f || (x <= 17.6f && !smoke)) { carry[i] = 0; continue; }
                bool spray = x > Drive.Coast(z) - .19f;
                float rate = smoke ? 36f : spray ? 294f : 50f;
                carry[i] += Mathf.Min(dt, .05f) * Mathf.Clamp01(speed * .125f) * rate;
                while (carry[i] >= 1f)
                {
                    carry[i] -= 1f;
                    float f = spray && Rand() < .45f ? (c.truck ? -1.66f : -1.426f) : rear;
                    float px = c.x + sin * f + cos * s * .977f, pz = c.z + cos * f - sin * s * .977f;
                    Emit(px, pz, sin, cos, s, c.v, spray, smoke);
                }
            }

            // Sliding tyres on the other vehicle also leave a trail, perpendicular
            // to their motion even when the wheels no longer point that way.
            int slots = 2 + 2*c.traffic.Count;
            if(previous.Length<slots)System.Array.Resize(ref previous,slots);
            for(int j=0;j<c.traffic.Count;j++)
            {
                var other=c.traffic[j];
                int slot=2+2*j;
                if(!other.displaced || other.active<=0 || other.x>9)
                {
                    previous[slot].kind=previous[slot+1].kind=0;
                    continue;
                }
                float a=Mathf.Sin(other.yaw),b=Mathf.Cos(other.yaw);
                float sx=other.VelocityX,sz=other.VelocityZ;
                float rate=Mathf.Sqrt(sx*sx+sz*sz);
                if(rate<2.4f || (!other.parked && Mathf.Abs(b*sx-a*sz)<1.8f && other.stop<=0))
                {
                    previous[slot].kind=previous[slot+1].kind=0;
                    continue;
                }
                for(int k=0;k<2;k++)
                {
                    float side=(k==0?-.41f:.41f)*other.width;
                    float rear=.31f*other.length;
                    Mark(slot+k,other.x+a*rear+b*side,other.z+b*rear-a*side,-sx/rate,-sz/rate,true,rate);
                }
            }
            tread.Upload();
            rubber.Upload();
            plume.Clear();
            if (!viewer || !viewer.isActiveAndEnabled) viewer = Camera.main;
            var right = viewer ? viewer.transform.right : new Vector3(cos, 0, sin);
            var up = viewer ? viewer.transform.up : Vector3.up;
            for (int i = 0; i < motes.Length; i++)
            {
                Mote m = motes[i];
                if (m.life <= 0) continue;
                m.life -= dt;
                m.velocity.y += m.gravity * dt;
                m.position += m.velocity * dt;
                motes[i] = m;
                if (m.life <= 0) continue;
                float age = m.life / m.ttl;
                float radius = .5f * m.size * (m.drop ? 1f : 2.34f - 1.47f * age);
                Vector3 r = right * radius, u = up * radius;
                Color tint = m.tint; tint.a *= age;
                plume.Add(m.position - r - u, m.position + r - u,
                          m.position - r + u, m.position + r + u, 0, 1, tint);
            }
            plume.Upload();
        }

        public void Reset()
        {
            tread.Clear(); rubber.Clear(); plume.Clear();
            System.Array.Clear(motes, 0, motes.Length);
            System.Array.Clear(previous, 0, previous.Length);
            carry[0] = carry[1] = 0;
            next = 0;
        }

        public void Dispose()
        {
            tread.Dispose(); rubber.Dispose(); plume.Dispose();
            if (skids) Object.Destroy(skids);
            if (glow) Object.Destroy(glow);
        }
    }
}

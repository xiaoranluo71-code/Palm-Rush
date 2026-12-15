using UnityEngine;
using UnityEngine.Rendering;

namespace PalmRush
{
    // World-space particle pool. Dust, sand, fragments and tapered spark trails
    // share one texture atlas and one draw call. Nothing is allocated on contact.
    public sealed class ImpactFX
    {
        const int Capacity = 384;
        enum Type { Dust, Grain, Chip, Spark }

        struct Particle
        {
            public Type type;
            public Vector3 p, v;
            public float radius, life, age, spin, angle, thickness;
            public Color color;
            public bool bounced;
        }

        readonly Particle[] particles = new Particle[Capacity];
        readonly Vector3[] vertices = new Vector3[Capacity * 4];
        readonly Vector2[] uv = new Vector2[Capacity * 4];
        readonly Color32[] colors = new Color32[Capacity * 4];
        readonly int[] indices = new int[Capacity * 6];
        readonly GameObject node;
        readonly Mesh mesh;
        readonly MeshRenderer renderer;
        readonly Material mat;
        readonly Texture2D atlas;
        readonly System.Random rng = new System.Random(92711);
        int count, overwrite;
        bool disposed;

        public ImpactFX(Transform parent)
        {
            node = new GameObject("Impact particles");
            node.transform.SetParent(parent, true);
            mesh = new Mesh { name = "Impact particles" };
            mesh.MarkDynamic();
            for (int i = 0; i < Capacity; i++)
            {
                int v = i * 4, t = i * 6;
                indices[t] = v; indices[t + 1] = v + 2; indices[t + 2] = v + 1;
                indices[t + 3] = v + 1; indices[t + 4] = v + 2; indices[t + 5] = v + 3;
            }
            var normals = new Vector3[vertices.Length];
            for (int i = 0; i < normals.Length; i++) normals[i] = Vector3.up;
            mesh.vertices = vertices;
            mesh.normals = normals;
            node.AddComponent<MeshFilter>().sharedMesh = mesh;
            renderer = node.AddComponent<MeshRenderer>();
            renderer.enabled = false;
            renderer.shadowCastingMode = ShadowCastingMode.Off;
            renderer.receiveShadows = false;
            atlas = MakeAtlas();
            var shader = Shader.Find("PalmRush/Coast");
            if (!shader) shader = Shader.Find("Sprites/Default");
            mat = new Material(shader) { name = "Impact dust and sparks", mainTexture = atlas };
            if (mat.HasProperty("_Unlit"))
            {
                mat.SetFloat("_Unlit", 1f);
                mat.SetInt("_ZWrite", 0);
                mat.SetInt("_SrcBlend", (int)BlendMode.SrcAlpha);
                mat.SetInt("_DstBlend", (int)BlendMode.OneMinusSrcAlpha);
            }
            mat.renderQueue = (int)RenderQueue.Transparent + 14;
            renderer.sharedMaterial = mat;
        }

        static Texture2D MakeAtlas()
        {
            const int n = 64;
            var tex = new Texture2D(n * 4, n, TextureFormat.RGBA32, false)
            {
                name = "Impact masks", wrapMode = TextureWrapMode.Clamp,
                filterMode = FilterMode.Bilinear
            };
            var pixels = new Color32[n * n * 4];
            for (int y = 0; y < n; y++)
            for (int x = 0; x < n; x++)
            {
                float u = (x + .5f) * (2f / n) - 1, v = (y + .5f) * (2f / n) - 1;
                int offset = 4 * n * y + x;
                float d = Mathf.Max(0, 1 - u * u - v * v);
                float cloud = .54f + .81f * Mathf.PerlinNoise(3.3f + u * 2.5f, 5f + v * 2.5f);
                pixels[offset] = new Color(1, 1, 1, Mathf.Clamp01(d * d * cloud));
                pixels[offset + n] = new Color(1, 1, 1, Mathf.Clamp01(4f * d - .45f));
                float chip = Mathf.Min(.75f - Mathf.Abs(v), .66f + .23f * v - Mathf.Abs(u + .19f * v));
                pixels[offset + n * 2] = new Color(1, 1, 1, Mathf.Clamp01(chip * 26));
                // The bright head sits at positive V. The tail tapers to zero.
                float t = (v + 1f) * .5f;
                float width = Mathf.Abs(u) / (.28f + .70f * t);
                float hot = Mathf.Clamp01(1.5f - 4.2f * width);
                float corona = Mathf.Max(0, 1 - width);
                float alpha = Mathf.Max(hot, .57f * corona * corona)
                              * Mathf.Clamp01(2 * t) * Mathf.Clamp01(12 * (1 - t));
                pixels[offset + n * 3] = new Color(1, .51f + .46f * hot, .16f + .61f * hot * t, alpha);
            }
            tex.SetPixels32(pixels);
            tex.Apply(false, true);
            return tex;
        }

        float Range(float low, float high) { return low + (high - low) * (float)rng.NextDouble(); }

        void Emit(Type type, Vector3 p, Vector3 v, float radius, float life, Color tint, float thickness = 1f)
        {
            int index = count < Capacity ? count++ : overwrite++ % Capacity;
            particles[index] = new Particle {
                type = type, p = p, v = v, radius = radius, life = life, color = tint,
                spin = Range(-12, 12), angle = Range(-3.14f, 3.14f), thickness = thickness
            };
        }

        void Boardwalk(int kind, Vector3 point, Vector3 direction, Vector3 side, float floor, float strength, float speed)
        {
            // The promenade is paved. A small puff comes from the foot of
            // a loose fixture, with material flecks at bumper height.
            if (speed > 3f)
            {
                var foot = new Vector3(point.x, floor + .045f, point.z);
                Emit(Type.Dust, foot, direction * .36f + Vector3.up * .32f,
                     .105f + .071f * strength, .38f, new Color(.58f, .53f, .43f, .205f * strength));
            }
            if (speed < 4.5f) return;
            point.y = Mathf.Clamp(point.y, floor + .24f, floor + .81f);
            bool wood = kind == 4, sign = kind == 5;
            int flecks = Mathf.RoundToInt((wood ? 8f : sign ? 5f : 4f) * strength);
            for (int i = 0; i < flecks; i++)
            {
                Vector3 p = point + side * Range(-.17f, .17f);
                Vector3 v = direction * Range(-.6f, 3.2f) + side * Range(-2.9f, 2.9f)
                            + Vector3.up * Range(.46f, 3.5f);
                Color tint;
                if (wood) tint = Color.Lerp(new Color(.18f, .083f, .034f), new Color(.7f, .42f, .15f), Range(0, 1));
                else if (sign) tint = i % 2 == 0 ? new Color(.56f, .6f, .61f) : new Color(.025f, .14f, .13f);
                else tint = i % 3 == 0 ? new Color(.81f, .76f, .62f) : new Color(.045f, .105f, .062f);
                Emit(Type.Chip, p, v * strength, Range(.023f, wood ? .066f : .044f),
                     Range(.68f, 1.18f), tint, wood ? .36f : .88f);
            }
            if (!sign || speed < 11f) return;
            for (int i = 0; i < Mathf.RoundToInt(4 * strength); i++)
            {
                Vector3 v = direction * Range(-1f, 2f) + side * Range(-4.7f, 4.7f) + Vector3.up * Range(-.6f, 2.1f);
                Emit(Type.Spark, point, v, Range(.013f, .021f), Range(.093f, .21f), Color.white);
            }
        }

        public void Burst(int kind, Vector3 point, Vector3 direction, float speed)
        {
            if (disposed || (uint)kind > 6u || !(speed > .55f)) return;
            bool metal = kind == 0;
            float strength = Mathf.Sqrt(Mathf.Clamp01(speed / (kind == 3 ? 13f : 34f)));
            direction.y = 0;
            direction = direction.sqrMagnitude > .0001f ? direction.normalized : Vector3.forward;
            Vector3 side = new Vector3(direction.z, 0, -direction.x);
            float floor = Drive.Ground(point.x, -point.z);
            if (kind >= 4)
            {
                Boardwalk(kind, point, direction, side, floor, strength, speed);
                return;
            }
            point.y = metal ? Mathf.Max(point.y, floor + .15f) : floor + .055f;
            float spread = kind == 3 ? .75f : 1f;

            // A short plume rises at the contact patch. Soft impacts only
            // disturb the sand directly beneath the object.
            int clouds = Mathf.RoundToInt((metal ? 3 : 8) * strength * spread) + 1;
            for (int i = 0; i < clouds; i++)
            {
                Vector3 p = point + side * Range(-.28f, .28f) + Vector3.up * Range(.03f, .14f);
                Vector3 v = direction * Range(-.17f, 1.34f) + side * Range(-1.7f, 1.7f)
                            + Vector3.up * Range(.42f, 1.6f);
                var tint = metal ? new Color(.71f, .69f, .66f, .23f * strength)
                                 : new Color(.91f, .79f, .57f, .36f * strength);
                Emit(Type.Dust, p, v * strength, Range(.18f, .33f) * spread, Range(.36f, .89f), tint);
            }
            if (!metal)
            {
                int grains = Mathf.RoundToInt((kind == 1 ? 31 : 18) * strength * spread);
                for (int i = 0; i < grains; i++)
                {
                    Vector3 p = point + side * Range(-.24f, .24f);
                    Vector3 v = direction * Range(-1.25f, 3.25f) + side * Range(-3.1f, 3.1f)
                                + Vector3.up * Range(.75f, 3.85f);
                    float light = Range(.36f, .98f);
                    Emit(Type.Grain, p, v * strength * spread, Range(.007f, .022f),
                         Range(.38f, .72f), new Color(light, .78f * light, .51f * light, .83f));
                }
                return;
            }

            if (speed < 3.5f) return;
            // Lateral fans follow the contact tangent instead of forming a ball.
            int sparks = Mathf.RoundToInt(21 * strength);
            for (int i = 0; i < sparks; i++)
            {
                Vector3 p = point + side * Range(-.43f, .43f) + Vector3.up * Range(-.12f, .05f);
                Vector3 v = side * Range(-13f, 13f) + direction * Range(-2f, 5f)
                            + Vector3.up * Range(-1.1f, 5.6f);
                Emit(Type.Spark, p, v * strength, Range(.022f, .039f),
                     Range(.19f, .51f) * (.65f + .35f * strength), Color.white);
            }
            if (speed < 7) return;
            for (int i = 0; i < Mathf.RoundToInt(11 * strength); i++)
            {
                Vector3 v = direction * Range(-2f, 3f) + side * Range(-5.2f, 5.2f)
                            + Vector3.up * Range(.34f, 4.75f);
                Color tint = i % 3 == 0 ? new Color(.54f, .7f, .79f, .83f)
                                       : new Color(.062f, .069f, .084f, .98f);
                Emit(Type.Chip, point, v * strength, Range(.023f, .056f), Range(.79f, 1.43f), tint);
            }
        }

        static bool Advance(ref Particle m, float dt)
        {
            m.age += dt;
            if (m.age >= m.life) return false;
            m.angle += m.spin * dt;
            if (m.type == Type.Dust)
            {
                m.v *= Mathf.Exp(-1.83f * dt);
                m.p += m.v * dt;
                return true;
            }
            float drag = m.type == Type.Chip ? .54f : m.type == Type.Spark ? 2f : 1.26f;
            m.v *= Mathf.Exp(-drag * dt);
            m.p += m.v * dt;
            m.p.y -= 4.905f * dt * dt;
            m.v.y -= 9.81f * dt;
            float ground = Drive.Ground(m.p.x, -m.p.z) + .018f;
            if (m.p.y <= ground)
            {
                if (m.type == Type.Grain || (m.type == Type.Spark && m.bounced)) return false;
                m.p.y = ground;
                if (m.bounced) { m.v = Vector3.zero; m.spin = 0; }
                else
                {
                    m.v *= .56f; m.v.y = Mathf.Abs(m.v.y) * .56f;
                    m.spin *= .47f;
                    m.bounced = true;
                }
            }
            return true;
        }

        public void Step(float dt, Camera camera)
        {
            if (disposed || count == 0) return;
            dt = Mathf.Max(0, dt);
            Vector3 right = camera ? camera.transform.right : Vector3.right;
            Vector3 up = camera ? camera.transform.up : Vector3.up;
            Vector3 forward = camera ? camera.transform.forward : Vector3.forward;
            var local = node.transform.worldToLocalMatrix;
            for (int i = 0; i < count; i++)
            {
                ref Particle m = ref particles[i];
                if (!Advance(ref m, dt))
                {
                    particles[i--] = particles[--count];
                    continue;
                }
                float age = m.age / m.life;
                Color tint = m.color;
                Vector3 center = m.p, x, y;
                if (m.type == Type.Spark)
                {
                    Vector3 projected = m.v - forward * Vector3.Dot(forward, m.v);
                    float length = projected.magnitude;
                    Vector3 along = length > .01f ? projected / length : up;
                    x = Vector3.Cross(along, forward) * m.radius;
                    y = along * Mathf.Clamp(length * .019f, .026f, .175f);
                    center -= y;
                    tint.g = 1 - age * .72f; tint.b = 1 - age * .93f;
                    tint.a *= Mathf.Clamp01((1 - age) * 2.6f);
                }
                else
                {
                    float r = m.radius;
                    if (m.type == Type.Dust) { r *= 1 + age * 1.9f; tint.a *= (1 - age) * (1 - age); }
                    else tint.a *= Mathf.Clamp01((1 - age) * 4);
                    float c = Mathf.Cos(m.angle), s = Mathf.Sin(m.angle);
                    x = (right * c + up * s) * r;
                    y = (up * c - right * s) * r;
                    if (m.type == Type.Chip) y *= m.thickness * (.21f + .54f * Mathf.Abs(s));
                }
                int a = i * 4;
                vertices[a] = local.MultiplyPoint3x4(center - x - y);
                vertices[a + 1] = local.MultiplyPoint3x4(center + x - y);
                vertices[a + 2] = local.MultiplyPoint3x4(center - x + y);
                vertices[a + 3] = local.MultiplyPoint3x4(center + x + y);
                float u = (int)m.type * .25f;
                uv[a] = new Vector2(u + .002f, .008f);
                uv[a + 1] = new Vector2(u + .248f, .008f);
                uv[a + 2] = new Vector2(u + .002f, .992f);
                uv[a + 3] = new Vector2(u + .248f, .992f);
                colors[a] = colors[a + 1] = colors[a + 2] = colors[a + 3] = tint;
            }
            renderer.enabled = count > 0;
            if (count == 0) return;
            mesh.vertices = vertices;
            mesh.uv = uv;
            mesh.colors32 = colors;
            mesh.SetTriangles(indices, 0, count * 6, 0, true);
        }

        public void Reset()
        {
            count = overwrite = 0;
            if (renderer) renderer.enabled = false;
        }

        public void Dispose()
        {
            if (disposed) return;
            disposed = true;
            Reset();
            if (node) Object.Destroy(node);
            if (mat) Object.Destroy(mat);
            if (mesh) Object.Destroy(mesh);
            if (atlas) Object.Destroy(atlas);
        }
    }
}

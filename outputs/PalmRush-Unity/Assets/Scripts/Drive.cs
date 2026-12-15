using System;
using System.Collections.Generic;

namespace PalmRush
{
    // The simulation uses map coordinates in metres (+x east, -z north).
    // Unity world coordinates are (x, height, -z). Positive yaw steers left.
    [Serializable]
    public class Obstacle
    {
        public float x, z, w, d, r;
    }

    public sealed class TrafficCar
    {
        public float x, z, yaw;
        public float VelocityX, VelocityZ;
        public bool parked;
        internal float omega, cruise, width, length, mass, homeX, homeZ, active;
        internal bool displaced;
        internal Lane path;
        internal double start, distance;
        internal float speed, stop;

        internal void Place()
        {
            if (distance >= path.length) distance %= path.length;
            path.Sample((float)distance, out x, out z);
            double ahead = distance + .48;
            if (ahead >= path.length) ahead -= path.length;
            float fx, fz;
            path.Sample((float)ahead, out fx, out fz);
            yaw = (float)Math.Atan2(x - fx, z - fz);
        }
    }

    // Share a distance-indexed loop between vehicles. The corners are quadratic
    // Beziers with 7 m setbacks and a sampled arc-length table for even speed.
    internal sealed class Lane
    {
        struct Node
        {
            internal float x, z, distance;
            internal Node(float x, float z, float d = 0)
            {
                this.x = x; this.z = z; distance = d;
            }

            internal Node Towards(Node end)
            {
                float dx = end.x - x, dz = end.z - z;
                float t = 7f / (float)Math.Sqrt(dx * dx + dz * dz);
                return new Node(x + t * dx, z + t * dz);
            }
        }

        readonly List<Node> nodes = new List<Node>(101);
        internal float length;

        internal Lane(float x1, float z1, float x2, float z2, bool reverse)
        {
            float d = reverse ? 2.55f : -2.55f;
            Node[] corners = {
                new Node(x1 + d, z1 + d), new Node(x2 - d, z1 + d),
                new Node(x2 - d, z2 - d), new Node(x1 + d, z2 - d)
            };
            if (!reverse) Array.Reverse(corners);
            Add(corners[0].Towards(corners[1]));
            for (int i = 0; i < 4; i++)
            {
                Node b = corners[(i + 1) % 4];
                Node a = b.Towards(corners[i]);
                Node c = b.Towards(corners[(i + 2) % 4]);
                Add(a);
                const int n = 24;
                for (int j = 1; j <= n; j++)
                {
                    float t = (float)j / n, u = 1f - t;
                    Add(new Node(u * u * a.x + 2 * t * u * b.x + t * t * c.x,
                                 u * u * a.z + 2 * t * u * b.z + t * t * c.z));
                }
            }
        }

        void Add(Node node)
        {
            if (nodes.Count != 0)
            {
                Node prev = nodes[nodes.Count - 1];
                float dx = prev.x - node.x, dz = prev.z - node.z;
                length += (float)Math.Sqrt(dx * dx + dz * dz);
            }
            node.distance = length;
            nodes.Add(node);
        }

        internal void Sample(float distance, out float x, out float z)
        {
            int low = 0, high = nodes.Count - 1;
            while (high - low > 1)
            {
                int mid = (low + high) / 2;
                if (nodes[mid].distance <= distance) low = mid;
                else high = mid;
            }
            Node a = nodes[low], b = nodes[high];
            float t = (distance - a.distance) / (b.distance - a.distance);
            x = a.x + (b.x - a.x) * t;
            z = a.z + (b.z - a.z) * t;
        }
    }

    public sealed partial class Drive
    {
        public float x, z, yaw, course, v, turn, fuel, shake, combo;
        public bool truck = true, brake, boost, drift, hit, edge;
        public int points;
        public Action<int,int,float,float,float,float,float> impact;
        float slideX, slideZ, spin, lostGrip;
        public float VelocityX { get { return -Sin(course) * v + slideX; } }
        public float VelocityZ { get { return -Cos(course) * v + slideZ; } }
        public readonly List<TrafficCar> traffic = new List<TrafficCar>(31);

        const float Pi = (float)Math.PI, RightAngle = Pi * .5f;
        // Each static object occupies only the nearby cells. The padding
        // covers a bus corner even when the centre is in the next cell.
        readonly Dictionary<long,List<Obstacle>> solids = new Dictionary<long,List<Obstacle>>();
        static int Cell(float x) { return (int)Math.Floor(x / 16f); }
        static long Key(int x, int z) { return ((long)x << 32) | (uint)z; }
        void Index(List<Obstacle> objects)
        {
            if (objects == null) return;
            foreach (var b in objects)
            {
                if (b == null || b.w <= 0 || b.d <= 0) continue;
                float w = b.w * .5f + 6f, d = b.d * .5f + 6f;
                for (int i = Cell(b.x - w); i <= Cell(b.x + w); i++)
                for (int j = Cell(b.z - d); j <= Cell(b.z + d); j++)
                {
                    long key = Key(i,j);
                    List<Obstacle> list;
                    if (!solids.TryGetValue(key, out list)) solids[key] = list = new List<Obstacle>();
                    list.Add(b);
                }
            }
        }
        float cooldown, driftTimer;
        bool empty, started;

        public Drive(List<Obstacle> obstacles, List<Obstacle> parked = null, List<Obstacle> city = null)
        {
            Index(obstacles); Index(city);
            AddLane(-360, -360, 0, 360, true, 8, 74f, 13.6f);
            AddLane(-360, -360, 0, 360, false, 6, 163f, 11f);
            AddLane(-270, -180, 0, 180, true, 4, 122f, 12.3f);
            AddLane(-180, -270, -90, 270, false, 5, 43f, 10.9f);
            AddLane(-360, -90, -90, 90, true, 4, 92f, 10.3f);
            AddLane(-270, 0, -90, 360, false, 4, 10f, 12.7f);
            if (parked != null)
                foreach (var p in parked)
                    traffic.Add(new TrafficCar {
                        parked = true, homeX = p.x, homeZ = p.z, width = p.w, length = p.d,
                        mass = p.d > 8 ? 11500f : p.d > 5 ? 2240f : 1550f
                    });
            Reset(false);
        }

        static float Sin(float a) { return (float)Math.Sin(a); }
        static float Cos(float a) { return (float)Math.Cos(a); }
        static float Exp(float a) { return (float)Math.Exp(a); }
        static float Clamp(float a, float lo, float hi) { return Math.Max(lo, Math.Min(hi, a)); }
        static float Angle(float target, float current)
        {
            return (float)Math.Atan2(Math.Sin(target - current), Math.Cos(target - current));
        }

        static float Smooth(float a, float b, float value)
        {
            float t = Clamp((value - a) / (b - a), 0, 1);
            return t * t * (3 - 2 * t);
        }

        public static float Coast(float z)
        {
            return 81f + 2.55f * Sin(.036f * z) + .85f * Sin(.091f * z + 1.9f);
        }

        // Distances follow the centreline from the city to the junction, then
        // round the entire loop and back to the same junction.
        struct RoadSpan
        {
            internal Vec start, tangent;
            internal float length, distance, elevation, grade;
            internal float Project(Vec p, out Vec nearest, out float along)
            {
                float t = Clamp((p-start).Dot(tangent), 0, length);
                nearest = start + tangent*t;
                along = distance+t;
                Vec delta = p-nearest;
                return delta.Dot(delta);
            }
        }

        struct RoadSample
        {
            internal Vec tangent;
            internal float squared, elevation, grade;
            internal bool apron;
        }

        sealed class CountryRoad
        {
            internal readonly List<RoadSpan> spans = new List<RoadSpan>();
            readonly Dictionary<long,List<RoadSpan>> tiles = new Dictionary<long,List<RoadSpan>>();
            internal readonly float halfway;
            internal readonly Vec first, last;
            readonly float summit;
            readonly bool hasApron;

            internal CountryRoad(float[] xs, float[] zs, int loop, float[] heights = null)
            {
                int end = xs.Length-1;
                first = new Vec(xs[0],zs[0]); last = new Vec(xs[end],zs[end]);
                hasApron = heights != null;
                summit = hasApron ? heights[end] : 0;
                float distance = 0, junction = 0;
                for (int i = 0; i < xs.Length-1; ++i)
                {
                    if (i == loop) junction = distance;
                    Vec a = new Vec(xs[i],zs[i]), b = new Vec(xs[i+1],zs[i+1]);
                    Vec delta = b-a;
                    float length = delta.Magnitude;
                    if (length < .001f) continue;
                    var span = new RoadSpan {start=a, tangent=delta*(1/length), length=length, distance=distance};
                    if (heights != null)
                    {
                        span.elevation = heights[i];
                        span.grade = (heights[i+1]-heights[i])/length;
                    }
                    spans.Add(span);
                    distance += length;
                    // Six metres covers the pavement and both gravel shoulders.
                    int x1 = Cell(Math.Max(a.x,b.x)+6), z1 = Cell(Math.Max(a.z,b.z)+6);
                    for (int x = Cell(Math.Min(a.x,b.x)-6); x <= x1; x++)
                    for (int z = Cell(Math.Min(a.z,b.z)-6); z <= z1; z++)
                    {
                        long key = Key(x,z);
                        if (!tiles.TryGetValue(key,out var list)) tiles[key] = list = new List<RoadSpan>();
                        list.Add(span);
                    }
                }
                halfway = loop >= 0 && loop < xs.Length-1 ? (junction+distance)*.5f : distance;
            }

            // The tyres and suspension only need local spans. A lookup outside
            // the road corridor yields grass without scanning the whole route.
            internal RoadSample Sample(float x, float z)
            {
                Vec p = new Vec(x,z);
                var result = new RoadSample {squared=36};
                if (tiles.TryGetValue(Key(Cell(x),Cell(z)),out var list))
                {
                    foreach (var span in list)
                    {
                        float score = span.Project(p,out _,out float along);
                        if (score >= result.squared) continue;
                        result.squared = score;
                        result.tangent = span.tangent;
                        result.grade = span.grade;
                        result.elevation = span.elevation+(along-span.distance)*span.grade;
                    }
                }
                if (hasApron)
                {
                    Vec delta = p-last;
                    float r2 = delta.Dot(delta);
                    if (r2 < 16.05f*16.05f)
                    {
                        result.apron = true;
                        result.elevation = summit;
                        result.grade = 0;
                        float edge = (float)Math.Sqrt(r2)-15.5f+5.3f;
                        result.squared = r2 <= 15.5f*15.5f ? 0 : Math.Min(result.squared,edge*edge);
                    }
                }
                return result;
            }
        }

        static CountryRoad country;
        public static void SetCountryRoad(float[] xs, float[] zs, int loop)
        {
            country = xs == null || zs == null || xs.Length != zs.Length || xs.Length < 2
                ? null : new CountryRoad(xs,zs,loop);
            if (country != null && country.spans.Count == 0) country = null;
        }

        const int HillColumns = 465, HillRows = 457;
        static CountryRoad mountain;
        static float[] terrain;
        public static void SetMountainRoad(float[] xs, float[] zs, float[] altitudes, byte[] field)
        {
            mountain = null;
            terrain = null;
            if (xs == null || zs == null || altitudes == null || xs.Length < 2 ||
                xs.Length != zs.Length || xs.Length != altitudes.Length) return;
            var route = new CountryRoad(xs,zs,-1,altitudes);
            if (route.spans.Count == 0) return;
            mountain = route;
            if (field == null || field.Length != HillColumns*HillRows*4) return;
            terrain = new float[HillColumns*HillRows];
            if (BitConverter.IsLittleEndian) Buffer.BlockCopy(field,0,terrain,0,field.Length);
            else
            {
                var word = new byte[4];
                for (int i=0; i<terrain.Length; ++i)
                {
                    for (int j=0; j<4; ++j) word[j] = field[4*i+3-j];
                    terrain[i] = BitConverter.ToSingle(word,0);
                }
            }
        }

        // Use the exact triangle under the wheel. The mesh diagonal joins the
        // low-X, low-Z vertex to the high-X, high-Z vertex of every 2.5 m cell.
        static float Hillside(float x, float z)
        {
            if (terrain == null || z > -160) return .145f;
            float u = Clamp((x+1420)*.4f,0,HillColumns-1);
            float t = Clamp((z+1300)*.4f,0,HillRows-1);
            int col = Math.Min((int)u,HillColumns-2), row = Math.Min((int)t,HillRows-2);
            int i = row*HillColumns+col;
            u -= col; t -= row;
            float a = terrain[i], b = terrain[i+1], c = terrain[i+HillColumns], d = terrain[i+HillColumns+1];
            return u >= t ? a+(b-a)*u+(d-b)*t : a+(d-c)*u+(c-a)*t;
        }

        static bool InHighlands(float x, float z)
        {
            return mountain != null && z <= mountain.first.z+6 && x <= -382.8f;
        }

        static bool InCountry(float x, float z)
        {
            return x <= -382.8f || (x < -368.65f && Math.Abs(z-180) <= 8);
        }

        public static float Ground(float x, float z)
        {
            if (x <= 9)
            {
                if (x < -368.65f && InCountry(x,z) && (country != null || mountain != null))
                {
                    if (InHighlands(x,z))
                    {
                        RoadSample sample = mountain.Sample(x,z);
                        if (sample.squared <= 5.3f*5.3f) return sample.elevation;
                        if (sample.squared < 5.85f*5.85f)
                        {
                            float blend = Smooth(5.3f*5.3f,5.85f*5.85f,sample.squared);
                            return sample.elevation + (Hillside(x,z)-sample.elevation)*blend;
                        }
                        if (z <= -160) return Hillside(x,z);
                    }
                    float d2 = country == null ? 36 : country.Sample(x,z).squared;
                    float road = 1-Smooth(16,4.35f*4.35f,d2);
                    float h = .145f + .022f*road;
                    if (x >= -663 && x <= -583 && Math.Abs(z-180) < 4.5f)
                    {
                        float c = Cos((x+623)*(Pi/80));
                        h += 1.4f*c*c*(1-Smooth(4,4.5f,Math.Abs(z-180)));
                    }
                    return h*Smooth(368.65f,369.28f,-x);
                }
                // These are heights of the visible kerbstones, not travel limits.
                // Blend the step over the tyre contact patch as each axle passes.
                float az = Math.Abs(z);
                float verge = .145f * Smooth(368.65f,369.28f,-x);
                float apron = .175f * Smooth(368.65f,369.28f,az) * Smooth(-369.32f,-368.68f,x);
                if (x >= -8 || x <= -352 || az >= 352) return Math.Max(verge,apron);
                float dx = Math.Abs(x-GridX(x)), dz = Math.Abs(z-GridZ(z));
                return .153f * Smooth(8.46f,9.48f,Math.Min(dx,dz));
            }
            float ramp = .095f * Smooth(9, 11, x);
            if (x < 17) return ramp;
            float relief = .055f * Sin(z * .41f + x * .51f) + .054f * Sin(z * .14f - x * .53f)
                         + .015f * Sin(x * 1.7f + z * .82f);
            float dune = .23f * Sin(z * .063f + x * .06f) + .22f * Sin(z * .027f - 2.1f) + .22f;
            float loose = ramp + Smooth(17, 26, x) * (.1f + relief * (1 - Smooth(58, 72, x))
                                                      + dune * (1 - Smooth(33, 60, x)));
            float slope = Smooth(52, 72, x);
            return loose * (1 - slope) + (-1.13f + (Coast(z) - x) * .071f) * slope;
        }

        void AddLane(float left, float top, float right, float bottom, bool reverse, int count,
                     float offset, float speed)
        {
            Lane path = new Lane(left, top, right, bottom, reverse);
            for (int i = 0; i < count; i++)
            {
                int type = traffic.Count % 3;
                traffic.Add(new TrafficCar {
                    width = type == 2 ? 2f : 1.84f,
                    length = type == 2 ? 4.68f : type == 1 ? 3.96f : 4.36f,
                    mass = type == 2 ? 1980f : type == 1 ? 1190f : 1520f,
                    path = path, speed = speed, start = (offset + path.length * i / count) % path.length
                });
            }
        }

        public void Reset(bool beach)
        {
            x = beach ? 65f : 3.63f;
            z = beach ? 220f : 219f;
            yaw = course = v = turn = shake = combo = cooldown = driftTimer = 0;
            points = 0; fuel = 1; ResetResponse();
            brake = boost = drift = hit = edge = empty = started = false;
            foreach (TrafficCar ai in traffic)
            {
                ai.stop = ai.omega = ai.VelocityX = ai.VelocityZ = ai.active = 0;
                ai.displaced = false;
                ai.cruise = ai.speed;
                if (ai.parked)
                {
                    ai.x = ai.homeX; ai.z = ai.homeZ; ai.yaw = Pi;
                    continue;
                }
                ai.distance = ai.start;
                ai.Place();
                if (ai.x > 0 && ai.z > 60 && ai.z < 240)
                {
                    ai.distance += 141;
                    ai.Place();
                }
            }
        }

        static float Snap(float a, float step) { return (float)Math.Floor(a / step + .5f) * step; }
        static float GridX(float a) { return Clamp(Snap(a, 90), -360, 0); }
        static float GridZ(float a) { return Clamp(Snap(a, 90), -360, 360); }

        bool CountryClear(Vec p, float heading)
        {
            foreach (var a in traffic)
            {
                float dx = a.x-p.x, dz = a.z-p.z, radius = a.length*.5f + 3.4f;
                if (dx*dx + dz*dz < radius*radius) return false;
            }
            if (solids.TryGetValue(Key(Cell(p.x),Cell(p.z)),out var near))
            {
                var car = new Body(p.x,p.z,heading,0,0,0,2.2f,truck ? 5.5f : 4.8f,1,true);
                foreach (var b in near)
                    if (Contact(ref car,b,out _,out _)) return false;
            }
            return true;
        }

        bool RecoverCountry(bool race, bool checkEach = false)
        {
            Vec p = new Vec(x,z), travel = new Vec(VelocityX,VelocityZ);
            if (travel.Dot(travel) < 1) travel = new Vec(-Sin(yaw),-Cos(yaw));
            Vec nearest = p, forward = travel;
            float best = float.PositiveInfinity, alignment = -1;
            // Only manual recovery searches globally, since the car can be in
            // any field. At the T junction prefer the arm matching our heading.
            bool hills = InHighlands(x,z);
            for (int branch = 0; branch < (hills ? 2 : 1); ++branch)
            {
                var path = branch == 0 ? country : mountain;
                if (path == null) continue;
                foreach (var span in path.spans)
                {
                    float score = span.Project(p,out var q,out var along);
                    float dot = span.tangent.Dot(travel);
                    if (score > best+.0001f ||
                        (score >= best-.0001f && (race || Math.Abs(dot) <= alignment))) continue;
                    bool reverse = race ? along <= path.halfway : dot < 0;
                    Vec f = span.tangent*(reverse ? -1 : 1);
                    if (checkEach && !CountryClear(q,(float)Math.Atan2(-f.x,-f.z))) continue;
                    nearest = q; forward = f;
                    best = score; alignment = Math.Abs(dot);
                }
            }
            if (float.IsInfinity(best)) return false;
            float heading = (float)Math.Atan2(-forward.x,-forward.z);
            // Normally the closest point is free. Only check other road spans
            // for traffic and guardrails when that first choice is occupied.
            if (!checkEach && !CountryClear(nearest,heading)) return RecoverCountry(race,true);
            x = nearest.x; z = nearest.z;
            ResetMotion(heading);
            return true;
        }

        public void Recover(float direction)
        {
            if (x < -368.65f && (country != null || mountain != null) && InCountry(x,z) &&
                RecoverCountry(!float.IsNaN(direction))) return;
            if (x > 8.9f)
            {
                x = 2.7f;
                z = Clamp(z, -356, 356);
                yaw = Cos(yaw) >= 0 ? 0 : Pi;
            }
            float gx = GridX(x), gz = GridZ(z);
            float dx = Math.Abs(x - gx), dz = Math.Abs(z - gz);
            direction = Snap(float.IsNaN(direction) ? yaw : direction, RightAngle);
            bool vertical = Math.Abs(Cos(direction)) > .5f;
            if ((vertical && dx > 13) || (!vertical && dz > 13))
            {
                vertical = dx < dz;
                direction = vertical ? (Cos(yaw) >= 0 ? 0 : Pi) : (Sin(yaw) > 0 ? RightAngle : -RightAngle);
            }
            if (vertical) x = gx + Cos(direction) * 2.6f;
            else z = gz - Sin(direction) * 2.6f;
            ResetMotion(direction);
            FreeSpawn(vertical);
        }

        public void ResetMotion(float direction)
        {
            yaw = course = direction;
            v = turn = shake = cooldown = 0;
            hit = edge = brake = boost = drift = empty = false;
            ResetResponse();
            fuel = Math.Max(.3f, fuel);
        }

        void Crash(float impact)
        {
            if (cooldown > 0 || impact < 2.5f) return;
            hit = true;
            cooldown = .47f;
            shake = Math.Min(.36f, impact * .023f);
        }

        // Called in small fixed or substepped intervals (at most 10 ms).
        public void Tick(float dt, float steer, bool up, bool down, bool hand, bool nitro)
        {
            hit = edge = false;
            if (dt <= 0) return;
            if (dt > .01001f)
            {
                int steps = (int)Math.Ceiling(dt * 120);
                bool touched = false, ended = false;
                for (int i = 0; i < steps; i++)
                {
                    Tick(dt / steps, steer, up, down, hand, nitro);
                    touched |= hit; ended |= edge;
                }
                hit = touched; edge = ended;
                return;
            }
            float speed = Math.Abs(v);
            shake *= Exp(-dt * 9);

            cooldown = Math.Max(0, cooldown - dt);
            started |= up || down || speed > .001f;
            steer = Clamp(steer, -1, 1);
            nitro &= up && !down && !hand && v >= 0;
            if (!nitro || fuel > .17f) empty = false;
            boost = nitro && !empty && fuel > .001f;
            float sand = Smooth(16, 22, x);
            float offshore = x - Coast(z);
            float water = Smooth(-.5f, 4, offshore);
            float soft = sand * (1 - Smooth(-12, -4, offshore) * .65f);
            bool rural = x < -368.65f && InCountry(x,z) && (country != null || mountain != null);
            bool upland = rural && InHighlands(x,z);
            float grass = 0, grade = 0, steep = 0;
            Vec tangent = new Vec();
            bool apron = false;
            if (rural)
            {
                var road = country != null && z > -160 ? country.Sample(x,z) : new RoadSample {squared=36};
                if (upland)
                {
                    var hill = mountain.Sample(x,z);
                    if (hill.squared < road.squared) road = hill;
                    apron = road.apron;
                    var fwd = new Vec(-Sin(course),-Cos(course));
                    if (road.squared <= 5.3f*5.3f) grade = road.grade*road.tangent.Dot(fwd);
                    else if (z < -160)
                    {
                        var slope = new Vec(Ground(x+.5f,z)-Ground(x-.5f,z),Ground(x,z+.5f)-Ground(x,z-.5f));
                        grade = Clamp(slope.Dot(fwd),-.37f,.37f);
                        steep = Smooth(.32f,.85f,slope.Dot(slope));
                    }
                }
                tangent = road.tangent;
                grass = Smooth(3.7f*3.7f,5.1f*5.1f,road.squared);
                soft = grass*(truck ? .22f : .31f);
            }

            drift = hand && speed > 7 && steer != 0;
            turn += (steer - turn) * (1 - Exp(-dt * (steer != 0 ? 9.8f : 13f)));
            brake = hand || (down && v >= 0) || (up && v < 0);
            if (up && !down)
                v += dt * (v < 0 ? 30f : boost ? 23.5f : 13.7f - Math.Min(11f, speed * .224f));
            else if (down)
                v -= dt * (v > 0 ? 29 : 8.1f);
            else
                v = Math.Sign(v) * Math.Max(0, speed - dt * (3.35f + speed * .066f));

            if (upland && v != 0)
            {
                // Gravity acts along the direction of travel, including reverse.
                // Static friction holds a parked car. A steeper uphill grade
                // also leaves less power for acceleration at high speed.
                float rise = grade*Math.Sign(v);
                float pull = 9.81f*rise/(float)Math.Sqrt(1+rise*rise);
                float drag = Math.Max(0,rise)*speed*.92f + steep*speed*2.1f;
                v = Math.Sign(v)*Math.Max(0,Math.Abs(v)-(pull+drag)*dt);
            }
            if (!boost && v > 42) v = Math.Max(42, v - 13 * dt);
            // Reverse gear is limited, but a collision can push the car backwards faster.
            v = Clamp(v, lostGrip > 0 ? -72 : -12, 72);
            if (boost && v > 62) v = Math.Max(62, v - 36 * dt);
            if (sand > 0)
                v *= Exp(-dt * ((truck ? .17f : .27f) * soft + .075f * sand + water * 1.1f));
            else if (grass > 0)
                v *= Exp(-dt * (truck ? .128f : .17f) * grass);
            if (hand) v = Math.Sign(v) * Math.Max(0, Math.Abs(v) - (drift ? 19 : 25) * dt);
            fuel = Clamp(fuel + (boost ? -.292f : drift ? .28f : .039f) * dt, 0, 1);
            if (fuel <= .001f) empty = true;

            float rate = drift ? 2.68f : Clamp(2.33f - speed * .033f, 1.02f, 2.19f);
            yaw += turn * rate * dt * Clamp(v / 6.5f, -1, 1);
            if (steer == 0 && !hand && speed > 3 && !apron)
            {
                // Keep the original cardinal assistance in the city. On bends
                // favour the nearby tangent and never snap across a grass field.
                float straight = Snap(yaw, RightAngle);
                if (rural && grass < 1)
                {
                    float roadYaw = (float)Math.Atan2(-tangent.x,-tangent.z);
                    straight = roadYaw + Snap(yaw-roadYaw,Pi);
                }
                if ((!rural || grass < 1) && Math.Abs(straight-yaw) < .17f)
                    yaw += (straight-yaw)*(1-grass)*(1-Exp(-dt*6.5f));
            }
            // Heading leads the velocity vector on sand and during handbrake turns.
            course += Angle(yaw, course) * (1 - Exp(-dt * (hand && speed > 6 ? 4.7f : 16.2f - soft * 9)));
            Slip(dt, soft);
            Vec previous = new Vec(x,z);
            x += VelocityX * dt;
            z += VelocityZ * dt;
            if (upland && z < -158 && grass > .95f && terrain != null) CheckSlope(previous);

            if (drift)
            {
                combo += dt * Math.Abs(v) * 2.2f;
                driftTimer = .46f;
            }
            else if (combo > 0 && (driftTimer -= dt) <= 0)
            {
                points += (int)combo;
                combo = 0;
            }

            if (x > 15) Shore(dt);
            SolveVehicles(dt);
        }

        // Off-road, test both the support plane under the tyres and the
        // clearance over a sharp crest. Values above one exceed the available
        // grade, cross-slope or clearance of the rigid car body.
        static float LoadAt(Vec p, Vec axle)
        {
            Vec side = axle.Perp;
            float front = Ground(p.x+axle.x*1.59f,p.z+axle.z*1.59f);
            float rear = Ground(p.x-axle.x*1.59f,p.z-axle.z*1.59f);
            float right = Ground(p.x+side.x,p.z+side.z);
            float left = Ground(p.x-side.x,p.z-side.z);
            float centre = Ground(p.x,p.z);
            float pitch = Math.Abs(front-rear)/(3.18f*.76f);
            float roll = Math.Abs(right-left)/(2*.62f);
            float hump = (centre-(front+rear)*.5f)/.22f;
            return Math.Max(hump,Math.Max(pitch,roll));
        }

        void CheckSlope(Vec previous)
        {
            Vec p = new Vec(x,z), step = p-previous;
            if (step.Dot(step) < 1e-9f) return;
            Vec axle = new Vec(-Sin(yaw),-Cos(yaw));
            float load = LoadAt(p,axle);
            if (load <= 1) return;
            float old = LoadAt(previous,axle);
            // Backing off or travelling along a contour must always be possible.
            if (load <= old) return;
            Vec dx = new Vec(.18f,0), dz = new Vec(0,.18f);
            Vec normal = new Vec(LoadAt(p+dx,axle)-LoadAt(p-dx,axle),
                                 LoadAt(p+dz,axle)-LoadAt(p-dz,axle));
            float length = normal.Magnitude;
            normal = length < .0001f || normal.Dot(step) <= 0
                ? step*(1/step.Magnitude) : normal*(1/length);
            p -= normal*(step.Dot(normal)*Math.Min(1,(load-1)/(load-old)));
            if (LoadAt(p,axle) > Math.Max(1,old)+.001f) p = previous;
            x = p.x; z = p.z;
            Vec velocity = new Vec(VelocityX,VelocityZ);
            float incoming = Math.Max(0,velocity.Dot(normal));
            velocity -= normal*incoming;
            Vec heading = new Vec(-Sin(course),-Cos(course));
            v = velocity.Dot(heading);
            slideX = velocity.x-heading.x*v;
            slideZ = velocity.z-heading.z*v;
            lostGrip = Math.Max(lostGrip,.7f);
            if (incoming > 6) Crash(incoming);
        }

        void Shore(float dt)
        {
            float limit = Coast(z) + 4.8f;
            if (x > limit)
            {
                x = limit;
                yaw += Angle(Cos(yaw) > 0 ? 0 : Pi, yaw) * dt * 4.8f;
                course = yaw;
                v *= Exp(-dt * 2.7f);
            }
            // The breakwater tapers into the promenade. An approach from
            // the west meets the side of it, never warping back along Z.
            float end = Math.Abs(z) - 365.4f;
            if (end <= 0) return;
            Vec outward = new Vec(0, Math.Sign(z));
            float penetration = end;
            if (x < 19)
            {
                float side = x - 15f;
                if (end >= 7.6f) { outward = new Vec(1, 0); penetration = side; }
                else
                {
                    penetration = (side * 1.9f + end - 7.6f) / 2.147091f;
                    if (penetration <= 0) return;
                    outward = new Vec(1.9f, Math.Sign(z)) * (1f / 2.147091f);
                }
            }
            x -= outward.x * penetration; z -= outward.z * penetration;
            if (VelocityX * outward.x + VelocityZ * outward.z > 0)
            {
                v *= -.3f; slideX = slideZ = 0;
                edge = true;
            }
        }

        public float ChaseDistance(float distance, float camYaw)
        {
            // Sphere-trace the camera arm against the rounded footprints.
            // Small street furniture below the camera is deliberately ignored.
            float dx = Sin(camYaw), dz = Cos(camYaw);
            for (float d = 0; d < distance; )
            {
                float px = x + dx * d, pz = z + dz * d, step = 4f;
                List<Obstacle> near;
                if (solids.TryGetValue(Key(Cell(px), Cell(pz)), out near))
                foreach (var b in near)
                {
                    float building = b.x < -408 ? 5f : 20f;
                    if (b.w < building || b.d < building) continue;
                    float r = Clamp(b.r, 0, .5f * Math.Min(b.w,b.d));
                    float u = Math.Max(0, Math.Abs(px - b.x) - b.w * .5f + r);
                    float v = Math.Max(0, Math.Abs(pz - b.z) - b.d * .5f + r);
                    float gap = (float)Math.Sqrt(u*u + v*v) - r - .28f;
                    if (gap < .025f) return Math.Min(distance, Math.Max(.52f, d - .12f));
                    step = Math.Min(step, gap);
                }
                d += step;
            }
            return distance;
        }
    }
}

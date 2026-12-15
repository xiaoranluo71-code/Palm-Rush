using System;
using System.Collections.Generic;

namespace PalmRush
{
    public sealed partial class Drive
    {
        // Map-space 2D rigid bodies. Positive angular velocity is the X/Z
        // cross product convention, i.e. the negative of vehicle yaw rate.
        struct Vec
        {
            public float x, z;
            public Vec(float x, float z) { this.x = x; this.z = z; }
            public static Vec operator +(Vec a, Vec b) { return new Vec(a.x + b.x, a.z + b.z); }
            public static Vec operator -(Vec a, Vec b) { return new Vec(a.x - b.x, a.z - b.z); }
            public static Vec operator *(Vec a, float b) { return new Vec(a.x * b, a.z * b); }
            public float Dot(Vec b) { return x * b.x + z * b.z; }
            public float Cross(Vec b) { return x * b.z - z * b.x; }
            public Vec Perp { get { return new Vec(-z, x); } }
            public float Magnitude { get { return (float)Math.Sqrt(x * x + z * z); } }
            public Vec Limit(float max)
            {
                float m = Magnitude;
                return m > max && m > 0 ? this * (max / m) : this;
            }
        }

        struct Body
        {
            public Vec p, vel, right, back;
            public float w, l, im, ii, omega;
            public bool active, changed, wall;
            public Body(float px, float pz, float heading, float vx, float vz, float angular,
                        float width, float length, float mass, bool active)
            {
                p = new Vec(px, pz); vel = new Vec(vx, vz);
                right = new Vec(Cos(heading), -Sin(heading)); back = right.Perp;
                w = width * .5f; l = length * .5f;
                im = 1f / mass; ii = 3 * im / (w * w + l * l);
                omega = angular; this.active = active; wall = changed = false;
            }
            public float Extent(Vec n) { return w * Math.Abs(right.Dot(n)) + l * Math.Abs(back.Dot(n)); }
            public Vec PointVelocity(Vec r) { return vel + r.Perp * omega; }
            public void Impulse(Vec r, Vec j)
            {
                vel += j * im;
                omega = Clamp(omega + ii * r.Cross(j), -6.8f, 6.8f);
            }
        }

        Body[] bodies;
        float[,] lastTouch;
        float time;
        void ResetResponse()
        {
            spin = slideX = slideZ = lostGrip = time = 0;
            int n = traffic.Count + 1;
            if (bodies == null || bodies.Length < n)
            {
                bodies = new Body[n]; lastTouch = new float[n, n];
            }
            else Array.Clear(lastTouch, 0, lastTouch.Length);
        }

        void FreeSpawn(bool vertical)
        {
            // Choose an empty patch of road before committing a manual recovery.
            for (int k = 0; k <= 20; k++)
            {
                float d = ((k + 1) / 2) * (k % 2 == 0 ? 3 : -3);
                float px = vertical ? x : x + d, pz = vertical ? z + d : z;
                if (px < -368 || px > 8 || Math.Abs(pz) > 368) continue;
                bool clear = true;
                foreach (var a in traffic)
                {
                    float dx = a.x - px, dz = a.z - pz;
                    float reach = a.length * .5f + 3.4f;
                    if (dx * dx + dz * dz < reach * reach) { clear = false; break; }
                }
                if (clear) { x = px; z = pz; return; }
            }
        }

        void Slip(float dt, float sand)
        {
            if (lostGrip <= 0) return;
            lostGrip = Math.Max(0f, lostGrip - dt);
            float turnBy = spin * dt;
            yaw -= turnBy;
            spin *= Exp(-dt * (3.1f - sand));
            // Rotate the body under its momentum. Tyres recover lateral grip
            // progressively rather than snapping speed to the new orientation.
            float s = Sin(course), c = Cos(course);
            float vx = -s * v + slideX, vz = -c * v + slideZ;
            course -= turnBy;
            s = Sin(course); c = Cos(course);
            v = -s * vx - c * vz;
            float lateral = c * vx - s * vz;
            float grip = (1 - sand * .5f) * (2.3f + 5.2f * Smooth(.9f, 1.7f, 1.7f - lostGrip));
            lateral *= Exp(-dt * grip);
            slideX = c * lateral; slideZ = -s * lateral;
            if (lostGrip == 0) slideX = slideZ = spin = 0;
        }

        // Route-following traffic yields to a leader or a car reaching an
        // intersection first. Impacts switch it to independent dynamic motion.
        float TargetSpeed(int index)
        {
            var a = traffic[index];
            float wanted = a.speed;
            Vec f = new Vec(-Sin(a.yaw), -Cos(a.yaw));
            for (int j = 0; j < traffic.Count; ++j)
            {
                if (index == j) continue;
                var b = traffic[j];
                Vec r = new Vec(b.x - a.x, b.z - a.z);
                if (Math.Abs(r.x) > 23 || Math.Abs(r.z) > 23) continue;
                float ahead = f.Dot(r), perp = f.Cross(r);
                if (ahead <= 0) continue;
                Vec g = new Vec(-Sin(b.yaw), -Cos(b.yaw));
                float parallel = g.Dot(f);
                // A curved slip lane can intersect another vehicle's path even
                // when their current headings are parallel. Forecast both arcs.
                if (!a.displaced && !b.parked && !b.displaced && parallel < .95f &&
                    ahead > -g.Dot(r) + (index < j ? .001f : -.001f))
                {
                    for (int k = 1; k <= 9; ++k)
                    {
                        float eta = k * .16f, ax, az, bx, bz;
                        a.path.Sample((float)((a.distance + a.speed * eta) % a.path.length), out ax, out az);
                        b.path.Sample((float)((b.distance + b.cruise * eta) % b.path.length), out bx, out bz);
                        float dx = ax - bx, dz = az - bz;
                        if (dx * dx + dz * dz > 22.6f) continue;
                        wanted = Math.Min(wanted, Math.Max(0, (a.speed * eta - 2.5f) * .48f));
                        break;
                    }
                }
                if (Math.Abs(perp) < 2.28f && (parallel > .74f || b.parked || b.active > 0))
                {
                    float space = ahead - .5f * (a.length + b.length) - 1.1f;
                    float leader = Math.Max(0, b.VelocityX * f.x + b.VelocityZ * f.z);
                    wanted = Math.Min(wanted, Math.Max(0, Math.Min(1.5f * space, leader + .85f * (space - 2))));
                }
                else if (!b.parked && Math.Abs(parallel) < .78f)
                {
                    float crossing = f.Cross(g);
                    float da = r.Cross(g) / crossing, db = -perp / crossing;
                    if (db < -3.8f || db > 18 || da < 1f || da > 19) continue;
                    if (da < db - .05f || (Math.Abs(da - db) <= .05f && index < j)) continue;
                    wanted = Math.Min(wanted, (float)Math.Sqrt(12 * Math.Max(0, da - 5.1f)));
                }
            }
            return wanted;
        }

        // Never commit an ordinary lane step into occupied space, including
        // unusually tight merges. Once either car has been struck, use impulses.
        bool Occupied(int index, TrafficCar a)
        {
            Vec f = new Vec(Sin(a.yaw), Cos(a.yaw));
            for (int i = 0; i < traffic.Count; ++i)
            {
                TrafficCar b = traffic[i];
                if (index == i || b.displaced || Math.Abs(a.x - b.x) > 8.5f ||
                    Math.Abs(a.z - b.z) > 8.5f) continue;
                Vec g = new Vec(Sin(b.yaw), Cos(b.yaw));
                Vec r = new Vec(a.x - b.x, a.z - b.z);
                float c = Math.Abs(f.Dot(g)), s = Math.Abs(f.Cross(g));
                if (Math.Abs(f.Dot(r)) * 2 < a.length + b.length * c + b.width * s &&
                    Math.Abs(f.Cross(r)) * 2 < a.width + b.width * c + b.length * s &&
                    Math.Abs(g.Dot(r)) * 2 < b.length + a.length * c + a.width * s &&
                    Math.Abs(g.Cross(r)) * 2 < b.width + a.width * c + a.length * s) return true;
            }
            return false;
        }

        void Advance(int index, float dt)
        {
            TrafficCar a = traffic[index];
            if (a.parked && !a.displaced) return;
            float target = a.parked ? 0 : TargetSpeed(index);
            a.cruise += Clamp(target - a.cruise, -dt * 8.6f, dt * 3.5f);
            if (!a.displaced)
            {
                double oldDistance = a.distance;
                a.distance += dt * a.cruise;
                a.Place();
                if (Occupied(index, a))
                {
                    a.distance = oldDistance;
                    a.Place();
                    a.cruise = 0;
                }
                a.VelocityX = -Sin(a.yaw) * a.cruise;
                a.VelocityZ = -Cos(a.yaw) * a.cruise;
                return;
            }

            Vec pos = new Vec(a.x, a.z), velocity = new Vec(a.VelocityX, a.VelocityZ);
            a.active = Math.Max(0, a.active - dt);
            a.stop = Math.Max(0, a.stop - dt);
            a.yaw -= a.omega * dt;
            a.omega *= Exp(-dt * (a.parked ? 3.25f : 2.9f));
            if (a.parked || a.stop > 0 || a.path == null)
            {
                float resistance = a.parked ? 5.9f : 3.7f;
                float speed = velocity.Magnitude;
                if (speed > 0) velocity *= Math.Max(0, 1f - dt * (resistance / speed + .39f));
                if (a.parked && speed < .01f && Math.Abs(a.omega) < .02f)
                {
                    velocity = new Vec(); a.omega = 0; a.displaced = false;
                }
            }
            else
            {
                // Track the driven distance along the lane, then steer towards
                // its look-ahead point. The lane cursor never owns our position.
                float px, pz, qx, qz;
                a.path.Sample((float)a.distance, out px, out pz);
                a.path.Sample((float)((a.distance + .6) % a.path.length), out qx, out qz);
                Vec tangent = new Vec((qx - px) / .6f, (qz - pz) / .6f);
                Vec offset = new Vec(px, pz) - pos;
                float error = offset.Dot(tangent);
                float speed = Math.Max(0, Math.Min(a.cruise, 1f + 16f / (1 + offset.Magnitude * .27f)));
                Vec desired = tangent * speed + (offset - tangent * error).Limit(5f) * 1.3f;
                velocity += (desired - velocity).Limit(6.4f * dt);
                a.distance += dt * Clamp(velocity.Dot(tangent) - error * 2, -24, 47);
                if (a.distance < 0) a.distance += a.path.length;
                if (a.distance >= a.path.length) a.distance -= a.path.length;
                Vec look = desired + tangent * .75f;
                float delta = Angle((float)Math.Atan2(-look.x, -look.z), a.yaw);
                a.yaw += Clamp(delta * 5, -2.35f, 2.35f) * dt;
                if (offset.Magnitude < .045f && Math.Abs(delta) < .035f &&
                    Math.Abs(a.omega) < .03f && (velocity - desired).Magnitude < .15f &&
                    a.active <= 0) a.displaced = false;
            }
            pos += velocity * dt;
            if (pos.x > 15)
            {
                if (pos.x > Coast(pos.z) + 4.8f)
                { pos.x = Coast(pos.z) + 4.8f; velocity.x = Math.Min(0, velocity.x); }
                if (Math.Abs(pos.z) > 365.4f)
                {
                    float end = Math.Abs(pos.z) - 365.4f;
                    if (end > pos.x - 15) { pos.x = 15; velocity.x = Math.Min(0, velocity.x); }
                    else { pos.z = Math.Sign(pos.z) * 365.4f; velocity.z *= -.15f; }
                }
            }
            a.x = pos.x; a.z = pos.z;
            a.VelocityX = velocity.x; a.VelocityZ = velocity.z;
        }

        static bool Axis(ref Body a, ref Body b, Vec delta, Vec axis, ref float depth, ref Vec normal)
        {
            float centre = delta.Dot(axis);
            float overlap = a.Extent(axis) + b.Extent(axis) - Math.Abs(centre);
            if (overlap <= 0) return false;
            if (overlap < depth)
            {
                depth = overlap;
                normal = centre >= 0 ? axis : axis * -1;
            }
            return true;
        }

        static void Clip(Vec axis, float half, Vec r, Vec tangent, ref float low, ref float high)
        {
            float k = axis.Dot(tangent);
            if (Math.Abs(k) < .00001f) return;
            float mid = -axis.Dot(r) / k, span = half / Math.Abs(k);
            low = Math.Max(low, mid - span);
            high = Math.Min(high, mid + span);
        }

        static float EffectiveInverseMass(ref Body a, ref Body b, Vec ra, Vec rb, Vec axis)
        {
            float ma = ra.Cross(axis), mb = rb.Cross(axis);
            return a.im + b.im + a.ii * ma * ma + b.ii * mb * mb;
        }

        bool Resolve(int i, int j)
        {
            ref Body a = ref bodies[i];
            ref Body b = ref bodies[j];
            Vec delta = b.p - a.p;
            if (Math.Abs(delta.x) > 11 || Math.Abs(delta.z) > 11) return false;
            float depth = float.MaxValue;
            Vec n = new Vec();
            if (!Axis(ref a, ref b, delta, a.right, ref depth, ref n) ||
                !Axis(ref a, ref b, delta, a.back, ref depth, ref n) ||
                !Axis(ref a, ref b, delta, b.right, ref depth, ref n) ||
                !Axis(ref a, ref b, delta, b.back, ref depth, ref n)) return false;
            if (!a.active && !b.active) return false;

            // Intersect both boxes with the contact plane. Its overlap midpoint
            // gives a centred bumper impulse or an off-axis lever arm at a corner.
            Vec t = n.Perp;
            Vec plane = a.p + n * (a.Extent(n) - depth * .5f);
            float low = -12, high = 12;
            Clip(a.right, a.w, plane - a.p, t, ref low, ref high);
            Clip(a.back, a.l, plane - a.p, t, ref low, ref high);
            Clip(b.right, b.w, plane - b.p, t, ref low, ref high);
            Clip(b.back, b.l, plane - b.p, t, ref low, ref high);
            Vec point = plane + t * (.5f * (low + high));
            Vec ra = point - a.p, rb = point - b.p;
            float closing = (a.PointVelocity(ra) - b.PointVelocity(rb)).Dot(n);
            if (closing > 0)
            {
                float bounce = .08f + .13f * Smooth(1, 5, closing) * (1 - Smooth(9, 32, closing));
                float normalJ = (1 + bounce) * closing / EffectiveInverseMass(ref a, ref b, ra, rb, n);
                a.Impulse(ra, n * -normalJ); b.Impulse(rb, n * normalJ);
                float shear = (a.PointVelocity(ra) - b.PointVelocity(rb)).Dot(t);
                float friction = Clamp(shear / EffectiveInverseMass(ref a, ref b, ra, rb, t), -.46f * normalJ, .46f * normalJ);
                a.Impulse(ra, t * -friction); b.Impulse(rb, t * friction);
                if (closing > .9f && time >= lastTouch[i, j])
                {
                    lastTouch[i, j] = time + .16f;
                    if (i == 0) Crash(closing);
                    if (impact != null) impact(i - 1, j - 1, point.x, point.z, n.x, n.z, closing);
                }
            }
            float separation = Math.Min(.42f, depth + .0004f) / (a.im + b.im);
            a.p -= n * (a.im * separation); b.p += n * (b.im * separation);
            a.active = b.active = a.changed = b.changed = true;
            return true;
        }

        // An OBB against a rounded rectangle is equivalent to an OBB
        // against the inner rectangle dilated by a disk. The separating
        // directions are the four face normals and corner-to-corner normals.
        static bool WallAxis(ref Body car, Vec offset, float w, float l, float r,
                             Vec axis, ref float depth, ref Vec outward)
        {
            float centre = offset.Dot(axis);
            float d = car.Extent(axis) + w * Math.Abs(axis.x) + l * Math.Abs(axis.z) + r - Math.Abs(centre);
            if (d <= 0) return false;
            if (d < depth)
            {
                depth = d;
                outward = centre >= 0 ? axis : axis * -1;
            }
            return true;
        }

        static bool Contact(ref Body car, Obstacle b, out Vec normal, out float depth)
        {
            normal = new Vec(); depth = float.PositiveInfinity;
            Vec offset = car.p - new Vec(b.x, b.z);
            float w = b.w * .5f, l = b.d * .5f;
            if (Math.Abs(offset.x) > w + car.l + car.w || Math.Abs(offset.z) > l + car.l + car.w) return false;
            float r = Clamp(b.r, 0, Math.Min(w, l));
            w -= r; l -= r;
            if (!WallAxis(ref car, offset, w, l, r, new Vec(1,0), ref depth, ref normal) ||
                !WallAxis(ref car, offset, w, l, r, new Vec(0,1), ref depth, ref normal) ||
                !WallAxis(ref car, offset, w, l, r, car.back, ref depth, ref normal) ||
                !WallAxis(ref car, offset, w, l, r, car.right, ref depth, ref normal)) return false;
            if (r > 0)
            for (int i = -1; i <= 1; i += 2)
            for (int j = -1; j <= 1; j += 2)
            {
                Vec corner = offset + car.right * (i * car.w) + car.back * (j * car.l);
                Vec n = corner - new Vec(Clamp(corner.x, -w, w), Clamp(corner.z, -l, l));
                float size = n.Magnitude;
                if (size > .00001f &&
                    !WallAxis(ref car, offset, w, l, r, n * (1 / size), ref depth, ref normal)) return false;
            }
            return true;
        }

        bool Walls(ref Body car, bool player)
        {
            List<Obstacle> near;
            if (!solids.TryGetValue(Key(Cell(car.p.x), Cell(car.p.z)), out near)) return false;
            bool touched = false;
            foreach (var b in near)
            {
                float depth;
                Vec n;
                if (!Contact(ref car, b, out n, out depth)) continue;
                car.p += n * (depth + .0007f);
                touched = car.wall = true;
                float speed = -car.vel.Dot(n);
                if (speed <= 0) continue;
                if (player) Crash(speed);
                // Keep tangential velocity. Slow glances remove only the inward
                // component. A square-on impact rebounds and compresses briefly.
                float bounce = .16f * Smooth(3, 12, speed);
                car.vel += n * (speed * (1 + bounce));
                float angle = car.back.Dot(n);
                float align = car.back.Cross(n) * angle;
                car.omega = Clamp(car.omega * .72f - align * Math.Min(4, speed * .32f), -4, 4);
                if (!player && Math.Abs(angle) > .89f && car.vel.Magnitude < 1f)
                {
                    // A recovering driver steers around a post instead of
                    // continually accelerating straight into its surface.
                    Vec tangent = n.Perp;
                    car.vel += tangent * (car.vel.Dot(tangent) >= 0 ? 1.2f : -1.2f);
                }
            }
            return touched;
        }

        void SolveVehicles(float dt)
        {
            if (bodies.Length <= traffic.Count) ResetResponse();
            time += dt;
            bodies[0] = new Body(x, z, yaw, VelocityX, VelocityZ, spin,
                truck ? 2.10f : 2.08f, truck ? 5.40f : 4.68f, truck ? 2240 : 1420, true);
            for (int i = 0; i < traffic.Count; i++)
            {
                TrafficCar a = traffic[i];
                if (started) Advance(i, dt);
                bodies[i + 1] = new Body(a.x, a.z, a.yaw, a.VelocityX, a.VelocityZ,
                    a.omega, a.width, a.length, a.mass, a.displaced);
            }
            for (int pass = 0; pass < 5; pass++)
            {
                bool touching = false;
                for (int i = 0; i < traffic.Count; i++)
                for (int j = i + 1; j <= traffic.Count; j++)
                    if (bodies[i].active || bodies[j].active) touching |= Resolve(i, j);
                for (int i = 0; i <= traffic.Count; ++i)
                    if (bodies[i].active) touching |= Walls(ref bodies[i], i == 0);
                if (!touching) break;
            }
            if (bodies[0].changed || bodies[0].wall)
            {
                Body p = bodies[0];
                x = p.p.x; z = p.p.z; spin = p.omega;
                float s = Sin(course), c = Cos(course);
                v = -s * p.vel.x - c * p.vel.z;
                slideX = p.vel.x + s * v; slideZ = p.vel.z + c * v;
                lostGrip = 1.7f;
            }
            for (int i = 0; i < traffic.Count; i++)
            {
                Body body = bodies[i + 1];
                if (!body.changed && !body.wall) continue;
                TrafficCar a = traffic[i];
                a.x = body.p.x; a.z = body.p.z; a.omega = body.omega;
                a.VelocityX = body.vel.x; a.VelocityZ = body.vel.z;
                if (body.changed) { a.displaced = true; a.stop = .63f; a.active = 1.7f; }
            }
        }
    }
}

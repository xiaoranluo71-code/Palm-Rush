using System; namespace PalmRush { public sealed class CoastAudio {
        sealed class Dsp
        {
            const int TableSize = 2048;
            const double Tau = Math.PI * 2, Tick = 60.0 / 104 / 4;
            public readonly int rate;
            readonly float[] warm, bass, bell, reed, exhaust, sine, triangle;
            readonly float[] echo;
            int echoPos;
            readonly Voice[] notes = new Voice[80];
            int count, step, gear;
            double phase, phaseB, nextTick;
            long clock, crashUntil;
            uint noise = 23873;
            float master, road, music, pitch = 30, volume, peak;
            readonly float fadeMaster, fadeRoad, fadeMusic, easePitch, easeLevel, release;
            int duck;
            readonly int duckStart, duckEnd;
            Filter engineA, engineB, echoTone;
            Noise intake, air, slip, turbo, surf, sand;

            enum Bus { Music, Pad, Road, Direct }

            // Direct Form II transposed resonant bandpass or lowpass.
            struct Filter
            {
                float a1, a2, b0, b1, b2, z1, z2;
                public void Tune(double f, double q, int sr, bool low = false)
                {
                    double w = Tau * Math.Min(f / sr, .46);
                    double k = Math.Sin(w) / (2 * q), c = Math.Cos(w), norm = 1 / (1 + k);
                    b0 = (float)((low ? (1 - c) * .5 : k) * norm);
                    b1 = low ? b0 * 2 : 0;
                    b2 = low ? b0 : -b0;
                    a1 = (float)(-2 * c * norm);
                    a2 = (float)((1 - k) * norm);
                }

                public float Feed(float x)
                {
                    float y = x * b0 + z1;
                    z1 = x * b1 - y * a1 + z2;
                    z2 = x * b2 - y * a2;
                    return y;
                }
            }

            struct Noise
            {
                Filter filter;
                float level, target, amount;
                double frequency;
                public void Aim(double f, double q, double amp, double tau, double dt, int sr)
                {
                    frequency = frequency == 0 ? f : f + (frequency - f) * Math.Exp(-dt / tau);
                    filter.Tune(frequency, q, sr);
                    target = (float)amp;
                    amount = (float)(1 - Math.Exp(-1.0 / (sr * tau)));
                }

                public float Next(float white)
                {
                    level += (target - level) * amount;
                    return filter.Feed(white) * level;
                }
            }

            struct Voice
            {
                public int elapsed, attack, length, glide;
                public float gain, change, decay, left, right, send;
                public double phase, inc, bend;
                public float[] wave;
                public Filter filter;
                public Bus group;
            }

            public Dsp(int sr)
            {
                rate = sr;
                warm = Wave(1, .32, .15, .09, .08, .04, .025);
                bass = Wave(1, .29, .14, .04, .023);
                bell = Wave(1, .1, .37, 0, .075, 0, .045);
                reed = Wave(1, .47, .11, .17, .03, .025, .06);
                exhaust = Wave(.78, .56, .18, .82, .14, .16, .1, .3, .07, .08, .04, .1);
                sine = Wave(1);
                triangle = Wave(1, 0, -1.0 / 9, 0, 1.0 / 25, 0, -1.0 / 49);
                echo = new float[(int)Math.Round(3 * Tick * sr)];
                echoTone.Tune(2850, .58, sr, true);
                fadeMaster = Fade(.020);
                fadeRoad = Fade(.035);
                fadeMusic = Fade(.065);
                easePitch = Fade(.084);
                easeLevel = Fade(.082);
                release = Fade(.21);
                duckStart = (int)(rate * .012);
                duckEnd = duck = (int)(rate * .265);
            }

            float Fade(double t) { return (float)(1 - Math.Exp(-1.0 / (rate * t))); }

            static float[] Wave(params double[] partials)
            {
                float[] table = new float[TableSize + 1];
                float high = .0001f;
                for (int i = 0; i < TableSize; i++)
                {
                    double sum = 0;
                    for (int n = 0; n < partials.Length; n++)
                        sum += partials[n] * Math.Sin((n + 1) * i * Tau / TableSize);
                    table[i] = (float)sum;
                    high = Math.Max(high, Math.Abs(table[i]));
                }
                for (int i = 0; i < TableSize; i++) table[i] /= high;
                return table;
            }

            static float ReadWave(float[] wave, ref double p, double increment)
            {
                int j = (int)p;
                float value = wave[j] + (wave[j + 1] - wave[j]) * (float)(p - j);
                p += increment;
                if (p >= TableSize) p -= TableSize;
                return value;
            }

            float White()
            {
                noise = unchecked(noise * 1664525u + 1013904223u);
                return noise * (1f / 2147483648f) - 1;
            }

            static double Hz(int n) { return 440 * Math.Pow(2, (n - 69) / 12.0); }

            void Tone(Bus bus, float[] wave, double f, double amp, double length, double attack = .008,
                      double end = 0, double send = 0, double pan = 0, double delay = 0, double q = 1)
            {
                if (count == notes.Length) return;
                var v = new Voice();
                v.group = bus;
                v.wave = wave;
                v.elapsed = -(int)(delay * rate);
                v.attack = Math.Max(1, (int)(attack * rate));
                v.length = (int)(length * rate);
                v.change = (float)(amp / v.attack);
                v.decay = (float)Math.Pow(.0001 / amp, 1.0 / (v.length - v.attack));
                v.inc = f * TableSize / rate;
                if (end > 0)
                {
                    v.glide = (int)(Math.Min(.12, length * .65) * rate);
                    v.bend = Math.Pow(end / f, 1.0 / v.glide);
                }
                if (wave == null) v.filter.Tune(f, q, rate);
                v.left = (float)Math.Sqrt(1 - pan);
                v.right = (float)Math.Sqrt(1 + pan);
                v.send = (float)send;
                notes[count++] = v;
            }

            void Hiss(Bus bus, double f, double amp, double length, double q = 1, double delay = 0)
            {
                Tone(bus, null, f, amp, length, .003, delay: delay, q: q);
            }

            static readonly int[][] Cues =
            {
                new[]{76,81,85}, new[]{85,88}, new[]{69,73,76,80,81,85,88},
                new[]{66,64,61,54}, new[]{81}, new[]{64,69,73,76}
            };

            public void Trigger(int id)
            {
                if (id == 6)
                {
                    if (clock < crashUntil) return;
                    crashUntil = clock + (long)(.29 * rate);
                    Tone(Bus.Road, triangle, 130, .41, .35, .004, 39);
                    Hiss(Bus.Road, 530, .8, .44, .55);
                    Hiss(Bus.Road, 3400, .23, .24, delay: .034);
                }
                else if (id == 7)
                {
                    Hiss(Bus.Road, 1660, .35, .89, .5);
                    Tone(Bus.Road, warm, 78, .099, .44, .03, 360);
                }
                else
                {
                    bool slow = id == 2 || id == 3;
                    int[] phrase = Cues[id];
                    for (int i = 0; i < phrase.Length; i++)
                    {
                        double at = i * (slow ? .122 : .063), f = Hz(phrase[i]);
                        Tone(Bus.Direct, bell, f, .154, slow ? 1.08 : .47, delay: at);
                        if (slow) Tone(Bus.Direct, warm, f * .5, .108, 1.3, .023, delay: at);
                    }
                }
            }

            // Late Tide, 104 bpm. Bass plus four chord notes, then sixteenth,
            // melody pitch and duration triples for each of the sixteen bars.
            static readonly int[,] Chord =
            {
                {38,57,61,64,66}, {40,56,59,62,66}, {42,57,61,64,68}, {37,56,59,64,68},
                {35,54,57,61,62}, {37,56,59,64,68}, {38,57,61,64,66}, {40,57,59,62,66},
                {33,56,59,61,64}, {32,56,59,64,66}, {42,57,61,64,68}, {38,57,61,64,66},
                {35,54,57,61,62}, {37,56,59,64,68}, {38,57,61,64,66}, {40,56,59,62,66}
            };
            static readonly int[][] Hooks =
            {
                new[]{2,73,7,8,76,4,11,73,6,14,69,7}, new[]{6,71,6,10,68,6,14,66,9},
                new[]{6,69,5,9,73,10}, new[]{7,71,4,10,68,6,13,64,7},
                new[]{2,66,7,7,69,5,11,73,8}, new[]{3,71,6,7,68,4,10,64,6},
                new[]{0,66,8,6,69,5,10,73,8}, new[]{2,71,7,9,68,5,12,71,4,14,73,5},
                new[]{0,76,10,7,73,5,10,71,5,14,69,7}, new[]{6,68,6,10,71,7},
                new[]{0,73,7,6,76,7,12,80,7}, new[]{2,78,9,9,76,7,14,73,7},
                new[]{3,71,5,7,69,6,11,66,7}, new[]{4,68,6,8,71,6,12,73,6},
                new[]{2,69,9,9,66,6,13,64,7}, new[]{5,68,6,9,71,7}
            };
            static readonly int[] Arp = {1,3,2,4,1,3,4,2};

            void Sequence(int k)
            {
                int bar = k >> 4, i = bar % 16, s = k % 16;
                bool light = bar >= 24 && bar < 28;
                if (s == 0)
                {
                    for (int n = 1; n <= 4; n++)
                    {
                        double f = Hz(Chord[i, n]);
                        Tone(Bus.Pad, warm, f, .049, 5.8, .21, pan: -.55);
                        Tone(Bus.Pad, warm, f * 1.004, .041, 5.1, .29, pan: .55);
                    }
                }
                if (s % 4 == 0 && !light)
                {
                    Tone(Bus.Music, sine, 146, .42, .46, .003, 48);
                    Hiss(Bus.Music, 3200, .051, .052);
                    duck = 0;
                }
                if (s % 8 == 4 && !light)
                {
                    Hiss(Bus.Music, 2200, .28, .32, .65);
                    Hiss(Bus.Music, 1600, .17, .42, .7, .022);
                    Tone(Bus.Music, triangle, 224, .132, .24, .003, 155);
                }
                if (s % 4 == 2 || (bar % 4 == 3 && s == 15))
                    Hiss(Bus.Music, 8800, .082, s == 14 ? .24 : .13, .87);
                bool octave = s == 3 || s == 10;
                if (s == 0 || (!light && (octave || s == 6 || s == 8 || s == 14)))
                    Tone(Bus.Music, bass, Hz(Chord[i, 0] + (octave ? 12 : 0)), octave ? .105 : .217,
                         light ? 1.9 : .47, .018, delay: .01);
                if (s % 4 == 2 || (bar >= 16 && s % 4 == 0))
                    Tone(Bus.Music, bell, Hz(Chord[i, Arp[s >> 1]] + 12), .048, .73, .013,
                         send: .57, pan: s % 4 == 0 ? -.33 : .33);
                if (bar >= 16 && bar < 28) return;
                int[] hook = Hooks[i];
                for (int n = 0; n < hook.Length; n += 3)
                {
                    if (s != hook[n]) continue;
                    double f = Hz(hook[n + 1]), length = hook[n + 2] * Tick;
                    Tone(Bus.Music, reed, f * .976, .092, length, .038, f, .82);
                    Tone(Bus.Music, warm, f * 1.005, .056, length, .048);
                }
            }

            public void Render(float[] data, int channels, bool mute, bool radio, bool drive,
                               float v, float push, float turn, bool drift, bool boost, float x, float coast)
            {
                double dt = (double)(data.Length / channels) / rate, t = (double)clock / rate;
                float u = v / 65;
                while (gear < 4 && v > (gear + 1) * 13) gear++;
                while (gear > 0 && v < gear * 13 - 3) gear--;
                float rpm = 30 + Math.Min(v, 13) * 2.23f + (v - gear * 13) * 1.85f + gear * 5 + push * 6 + (boost ? 11 : 0);
                float gain = .029f + u * .04f + push * .033f;
                double low = 290 + push * 545 + u * 530;
                engineA.Tune(low, .6, rate, true);
                engineB.Tune(low, .6, rate, true);
                intake.Aim(rpm * 3, 1.3, .12 + .24 * u + .22 * push, .095, dt, rate);
                air.Aim(700, .52, u * u * .112, .16, dt, rate);
                bool wet = x > coast - .45, onSand = x > 17;
                double tide = .48 + .35 * Math.Sin(t * 1.24) + .14 * Math.Sin(t * .38);
                surf.Aim(430 + 440 * tide, .49, Math.Min(1, Math.Max(0, (x - 5) / 64)) * (.042 + .11 * tide), .15, dt, rate);
                sand.Aim(wet ? 1890 : 178 + u * 260, .61,
                    onSand ? Math.Min(.33, u * (wet ? 1.54 : .44)) * (drift ? 1.47 : 1) : 0, .1, dt, rate);
                slip.Aim(1380 + v * 12 + Math.Sin(t * 18) * 115, 5.5,
                    drift && !onSand ? Math.Min(.46, v * .022) * (.7 + turn * .3) : 0, .049, dt, rate);
                turbo.Aim(620 + u * 1350, .68, boost ? .24 : 0, .075, dt, rate);
                float masterTarget = mute ? 0 : .68f, roadTarget = drive ? .86f : 0, songTarget = radio && drive ? .69f : 0;

                for (int frame = 0; frame < data.Length; frame += channels, clock++)
                {
                    master += (masterTarget - master) * fadeMaster;
                    road += (roadTarget - road) * fadeRoad;
                    music += (songTarget - music) * fadeMusic;
                    if (drive && --nextTick <= 0)
                    {
                        if (radio && !mute) Sequence(step);
                        step = (step + 1) & 511;
                        nextTick += rate * Tick;
                    }
                    float pump = 1;
                    if (duck < duckEnd)
                    {
                        pump = duck < duckStart ? 1 - .5f * duck / duckStart :
                            .5f + .5f * (duck - duckStart) / (duckEnd - duckStart);
                        duck++;
                    }
                    float left = 0, right = 0, direct = 0, effects = 0, send = 0;
                    for (int n = count - 1; n >= 0; n--)
                    {
                        ref Voice a = ref notes[n];
                        int age = a.elapsed++;
                        if (age < 0) continue;
                        if (age >= a.length)
                        {
                            notes[n] = notes[--count];
                            continue;
                        }
                        a.gain = age < a.attack ? a.gain + a.change : a.gain * a.decay;
                        float y = a.wave == null ? a.filter.Feed(White()) : ReadWave(a.wave, ref a.phase, a.inc);
                        if (age < a.glide) a.inc *= a.bend;
                        y *= a.gain;
                        if (a.group == Bus.Direct) direct += y;
                        else if (a.group == Bus.Road) effects += y;
                        else
                        {
                            if (a.group == Bus.Pad) y *= pump;
                            left += y * a.left;
                            right += y * a.right;
                            send += y * a.send;
                        }
                    }
                    float tail = echoTone.Feed(echo[echoPos]);
                    echo[echoPos] = send + tail * .29f;
                    if (++echoPos == echo.Length) echoPos = 0;
                    if (road > .00001f)
                    {
                        pitch += (rpm - pitch) * easePitch;
                        volume += (gain - volume) * easeLevel;
                        double inc = (double)pitch * TableSize / rate;
                        effects += volume * (engineA.Feed(ReadWave(exhaust, ref phase, inc))
                                   + engineB.Feed(ReadWave(exhaust, ref phaseB, inc * 1.013)));
                        effects += intake.Next(White()) + air.Next(White()) + slip.Next(White())
                                 + turbo.Next(White()) + surf.Next(White()) + sand.Next(White());
                    }
                    float center = effects * road + direct + .32f * music * tail;
                    left = master * (center + left * music);
                    right = master * (center + right * music);
                    float highest = Math.Max(Math.Abs(left), Math.Abs(right));
                    peak = Math.Max(highest, peak * (1 - release));
                    float limit = peak > .50f ? .5f / peak : 1;
                    if (channels == 1) data[frame] += (left + right) * .5f * limit;
                    else
                    {
                        data[frame] += left * limit;
                        data[frame + 1] += right * limit;
                    }
                }
            }
        }
    }
}

// PALM RUSH / Late Tide. Native, sample-clocked score, engine and sound effects.
using System;
using UnityEngine;

namespace PalmRush
{
    // The preset numbers also drive the dashboard and keyboard shortcuts.
    internal sealed class RadioStation
    {
        public readonly string name,title,artist,label,clip,screen;
        public readonly float volume;
        RadioStation(string name,string title,string artist,string clip,string screen,float volume)
        {
            this.name=name; this.title=title; this.artist=artist;
            this.clip=clip; this.screen=screen; this.volume=volume;
            label=string.IsNullOrEmpty(artist)?title:title+" · "+artist;
        }
        internal static readonly RadioStation[] Presets={
            new RadioStation("WAVE 98.6","Late Tide",null,null,null,0),
            new RadioStation("LUSH 105.3","Snooze","SZA","Radio/Snooze","LushRadio",.245f),
            new RadioStation("SOUL 102.7","Man I Need","Olivia Dean","Radio/ManINeed","SoulRadio",.232f)
        };
    }

#if !UNITY_WEBGL || UNITY_EDITOR
    [RequireComponent(typeof(AudioSource))]
#endif
    [DisallowMultipleComponent]
    public sealed class CoastAudio : MonoBehaviour
    {
        // SetMix and Cue run on the main thread. The audio thread owns every
        // oscillator and filter. It never waits on a lock or calls a Unity API.
        volatile bool muted, radioOn = true, running, boostOn, drifting;
        volatile float velocity, steering, throttle, positionX, positionZ, waterline;
        float lastSpeed;
        volatile Dsp dsp;
        const int QueueMask = 31;
        struct Request
        {
            public int id;
            public float speed, pan;
        }
        readonly Request[] queue = new Request[QueueMask + 1];
        volatile int read, write;

#if UNITY_WEBGL && !UNITY_EDITOR
        // Web players have no Unity audio-thread callback. Run the same score
        // and vehicle DSP in short batches, paced by the browser's audio clock.
        const int WebRate = 24000, WebFrames = 1024;
        readonly float[] stereoBlock = new float[WebFrames * 2];
        float tailUntil;
        [System.Runtime.InteropServices.DllImport("__Internal")]
        static extern void PalmSoundInit();
        [System.Runtime.InteropServices.DllImport("__Internal")]
        static extern int PalmSoundRequest(int muted, int frames, int rate);
        [System.Runtime.InteropServices.DllImport("__Internal")]
        static extern void PalmSoundQueue(float[] stereo, int frames, int rate);
        [System.Runtime.InteropServices.DllImport("__Internal")]
        static extern void PalmSoundClose();

        [System.Runtime.InteropServices.DllImport("__Internal")]
        static extern void PalmRadioTune(int preset, float volume);
        [System.Runtime.InteropServices.DllImport("__Internal")]
        static extern float PalmRadioProgress(int preset);

        int webPreset = -1;
        public float SongProgress(int preset) => preset > 0 ? PalmRadioProgress(preset) : -1;
        void UpdateSong(int preset)
        {
            // WAVE uses the procedural mix, so only recorded stations need a stream.
            if (preset == 0) preset = -1;
            if (preset == webPreset) return;
            webPreset = preset;
            PalmRadioTune(preset, preset < 0 ? 0 : RadioStation.Presets[preset].volume);
        }

        void OnEnable()
        {
            dsp = new Dsp(WebRate);
            PalmSoundInit();
        }
        void OnDisable()
        {
            webPreset = -1;
            PalmSoundClose();
            dsp = null;
        }
        void LateUpdate()
        {
            int blocks = PalmSoundRequest(muted ? 1 : 0, WebFrames, WebRate);
            if (muted) { read = write; return; }
            if (running || read != write) tailUntil = Time.unscaledTime + 2;
            if (Time.unscaledTime > tailUntil) return;
            for (int i = 0; i < blocks; ++i)
            {
                Array.Clear(stereoBlock, 0, stereoBlock.Length);
                RenderAudio(stereoBlock, 2);
                PalmSoundQueue(stereoBlock, WebFrames, WebRate);
            }
        }
#else
        // WAVE is synthesized in OnAudioFilterRead. Each recorded preset has its
        // own playback cursor so switching does not need a seek or a reload.
        readonly AudioSource[] songs=new AudioSource[RadioStation.Presets.Length];
        AudioSource active;
        public float SongProgress(int preset)
        {
            var song=songs[preset];
            return song && song.clip ? (float)song.timeSamples/song.clip.samples : -1;
        }

        void Awake()
        {
            for(int i=0;i<songs.Length;i++){
                var preset=RadioStation.Presets[i];
                if(preset.clip==null)continue;
                var stereo=new GameObject(preset.name+" / "+preset.label);
                stereo.transform.SetParent(transform,false);
                var song=stereo.AddComponent<AudioSource>();
                song.playOnAwake=false;
                song.spatialBlend=0;
                song.dopplerLevel=0;
                song.priority=12;
                song.loop=true;
                song.volume=0;
                song.clip=Resources.Load<AudioClip>(preset.clip);
                songs[i]=song;
            }
        }

        void UpdateSong(int preset)
        {
            var next=preset<0?null:songs[preset];
            if(active!=next){
                if(active){active.Pause();active.volume=0;}
                active=next;
                if(active)active.UnPause();
            }
            if(!active||!active.clip)return;
            if(!active.isPlaying&&active.clip.loadState==AudioDataLoadState.Loaded)active.Play();
            active.volume=Mathf.MoveTowards(active.volume,RadioStation.Presets[preset].volume,Time.unscaledDeltaTime*1.6f);
        }

        void OnEnable()
        {
            var source = GetComponent<AudioSource>();
            source.spatialBlend = 0;
            source.dopplerLevel = 0;
            source.priority = 8;
            source.loop = true;
            source.playOnAwake = true;
            SetSampleRate(false);
            AudioSettings.OnAudioConfigurationChanged += SetSampleRate;
        }

        void OnDisable()
        {
            UpdateSong(-1);
            AudioSettings.OnAudioConfigurationChanged -= SetSampleRate;
            dsp = null;
        }

        void SetSampleRate(bool changed)
        {
            int rate = AudioSettings.outputSampleRate;
            if (rate < 8000) rate = 48000;
            if (dsp == null || dsp.rate != rate) dsp = new Dsp(rate);
        }
        void OnAudioFilterRead(float[] data, int channels) => RenderAudio(data, channels);
#endif

        public void SetMix(bool mute, bool radio, bool driving, float speed,
                           float turn, bool drift, bool boost, float x, float coast, float z, int station)
        {
            float v = Math.Min(70f, Math.Abs(speed));
            throttle = driving && running ? Mathf.Clamp01((v - lastSpeed) / Math.Max(.001f, Time.unscaledDeltaTime) / 9f) : 0;
            lastSpeed = v;
            velocity = v;
            steering = Math.Abs(turn);
            positionX = x;
            positionZ = z;
            waterline = coast;
            boostOn = boost;
            drifting = drift;
            muted = mute;
            radioOn = radio && station==0;
            UpdateSong(driving && radio && !mute ? station : -1);
            running = driving;
        }

        public void Cue(string name)
        {
            if (muted) return;
            int id;
            switch (name)
            {
                case "gate": id = 0; break;
                case "pickup": id = 1; break;
                case "win": id = 2; break;
                case "fail": id = 3; break;
                case "select": id = 4; break;
                case "start": id = 5; break;
                case "crash": id = 6; break;
                case "boost": id = 7; break;
                default: return;
            }
            Enqueue(new Request { id = id });
        }

        // 0 bodywork, 1 beach furniture, 2 padded contact, 3 landing on sand,
        // 4 boardwalk bench, 5 metal beach sign, 6 hollow plastic bin.
        const int ImpactKinds = 7;
        public void Impact(int kind, float speed, float pan)
        {
            if (muted || (uint)kind >= ImpactKinds || !(speed > .55f)) return;
            Enqueue(new Request {
                id = 8 + kind, speed = Math.Min(80f, speed),
                pan = float.IsNaN(pan) ? 0 : Math.Max(-1f, Math.Min(1f, pan))
            });
        }

        void Enqueue(Request request)
        {
            // Serialize producers only. Publishing the write index makes all
            // three fields available together to the lock-free DSP consumer.
            lock (queue)
            {
                int next = (write + 1) & QueueMask;
                if (next == read) return;
                queue[write] = request;
                write = next;
            }
        }

        void RenderAudio(float[] data, int channels)
        {
            Dsp engine = dsp;
            if (engine == null || channels < 1) return;
            int end = write;
            while (read != end)
            {
                Request request = queue[read];
                read = (read + 1) & QueueMask;
                if (muted) continue;
                if (request.id < 8) engine.Trigger(request.id);
                else if (running) engine.Impact(request.id - 8, request.speed, request.pan);
            }
            engine.Render(data, channels, muted, radioOn, running, velocity, throttle,
                          steering, drifting, boostOn, positionX, waterline, positionZ);
        }

        // Unity can change sample rate when headphones are connected.
        // Each configuration owns its own immutable tables and delay line.
        sealed class Dsp
        {
            const int TableSize = 2048;
            const double Tau = Math.PI * 2, Tick = 60.0 / 104 / 4;
            public readonly int rate;
            readonly float[] warm, bass, bell, reed, exhaust, sine, triangle;
            readonly float[] echo;
            int echoPos;
            readonly Voice[] notes = new Voice[104];
            readonly long[] impactUntil = new long[ImpactKinds];
            readonly float[] previousImpact = new float[ImpactKinds];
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
            Noise plunge, cascade, brook, sprayL, sprayR;
            long nextBubble, waterUntil;
            double bubbles;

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

            void Hiss(Bus bus, double f, double amp, double length, double q = 1, double delay = 0, double pan = 0)
            {
                Tone(bus, null, f, amp, length, .003, delay: delay, q: q, pan: pan);
            }

            public void Impact(int kind, float speed, float pan)
            {
                // Suppress the chatter of persistent contacts. A much larger
                // hit can still break through a small scrape in the same block.
                if (clock < impactUntil[kind] && speed < previousImpact[kind] * 1.8f) return;
                if (count > notes.Length - 28) return;
                previousImpact[kind] = speed;
                impactUntil[kind] = clock + (long)(rate * (kind == 0 ? .102 : kind >= 4 ? .134 : .061));
                double intensity = Math.Min(1, speed / (kind == 3 ? 13 : 33.0));
                double level = Math.Sqrt(intensity);
                double p = pan * .86, pitchScale = 1 + .095 * White();

                if (kind == 0)
                {
                    // Short crumple, panel modes and a trailing band of friction.
                    Tone(Bus.Road, triangle, 148 * pitchScale, .37 * level, .24 + intensity * .29,
                         .003, 42, pan: p * .54);
                    Hiss(Bus.Road, 390 * pitchScale, .94 * level, .31, .56, pan: p);
                    Tone(Bus.Road, sine, 321 * pitchScale, .145 * level, .19, .002, 189, pan: p);
                    Hiss(Bus.Road, 2830 * pitchScale, .29 * level, .106, .74, .012, p);
                    Hiss(Bus.Road, 1330 * pitchScale, .31 * level, .32 + .29 * intensity, 3.4, .031, p);
                    Hiss(Bus.Road, 690, .36 * level, .27, .79, .059, p);
                    if (speed < 9) return;
                    // Inharmonic glass flecks at higher speeds. Stagger their
                    // arrivals and pitch slightly differently for each contact.
                    Hiss(Bus.Road, 3970, .245 * intensity, .45, .57, .04, p);
                    int flecks = 1 + (int)(intensity * 4);
                    for (int i = 0; i < flecks; i++)
                    {
                        double f = 2310 + 990 * White(), delay = .051 + .037 * i + .015 * White();
                        Tone(Bus.Road, sine, f, .046 * level, .094 + .04 * White(),
                             .001, f * .985, pan: p + .12 * White(), delay: delay);
                    }
                }
                else if (kind == 1)
                {
                    // A hollow plastic shell and two lighter rattles.
                    Tone(Bus.Road, warm, 219 * pitchScale, .28 * level, .205, .003, 108, pan: p);
                    Hiss(Bus.Road, 1140, .57 * level, .18, .82, pan: p);
                    Tone(Bus.Road, sine, 461 * pitchScale, .115 * level, .16, .002, 394, pan: p, delay: .029);
                    Hiss(Bus.Road, 1830 * pitchScale, .24 * level, .147, .7, .062, p);
                    Hiss(Bus.Road, 470 * pitchScale, .31 * level, .24, .6, .12, p);
                }
                else if (kind == 4)
                {
                    // A solid frame takes the first hit. Short, differently
                    // pitched knocks follow as the wood slats flex and settle.
                    Tone(Bus.Road, bass, 154 * pitchScale, .31 * level, .26, .003, 91, pan: p);
                    Hiss(Bus.Road, 824 * pitchScale, .61 * level, .118, .73, pan: p);
                    Tone(Bus.Road, sine, 362 * pitchScale, .164 * level, .146, .002, 318, pan: p, delay: .008);
                    Hiss(Bus.Road, 2430, .28 * level, .079, .97, .012, p);
                    Tone(Bus.Road, warm, 252 * pitchScale, .149 * level, .174, .003, 210, pan: p, delay: .041);
                    Hiss(Bus.Road, 1290, .25 * level, .19, 1.28, .066, p);
                }
                else if (kind == 5)
                {
                    // The pole and the thin sheet resonate at unrelated
                    // frequencies. Its high overtones die away first.
                    Hiss(Bus.Road, 2510, .46 * level, .156, .58, pan: p);
                    Tone(Bus.Road, triangle, 186 * pitchScale, .209 * level, .219, .002, 132, pan: p);
                    Tone(Bus.Road, sine, 504 * pitchScale, .171 * level, .64, .002, 470 * pitchScale, pan: p);
                    Tone(Bus.Road, sine, 1128 * pitchScale, .106 * level, .53, .002, 1105 * pitchScale, pan: p);
                    Tone(Bus.Road, sine, 1807 * pitchScale, .074 * level, .36, .001, pan: p, delay: .003);
                    Hiss(Bus.Road, 1780 * pitchScale, .22 * level, .32, 2.7, .038, p);
                }
                else if (kind == 6)
                {
                    // Hollow drum-like body and lid. Quieter, closer-spaced
                    // rim contacts follow the initial drop as the bin rolls.
                    Tone(Bus.Road, sine, 181 * pitchScale, .32 * level, .41, .005, 99, pan: p);
                    Tone(Bus.Road, triangle, 319 * pitchScale, .147 * level, .238, .003, 248, pan: p);
                    Hiss(Bus.Road, 926, .43 * level, .15, .88, pan: p);
                    Hiss(Bus.Road, 1570, .231 * level, .20, 1.12, .026, p);
                    for (int i = 0; i < 3; i++)
                    {
                        double at = (.098 + .101 * i - .013 * i * i) * pitchScale;
                        double tap = level * (.15 - .047 * i);
                        Tone(Bus.Road, sine, (169 + 13 * White()) * pitchScale, tap, .14, .004, 114, pan: p, delay: at);
                        Hiss(Bus.Road, 598 + 113 * White(), 1.33 * tap, .118, .79, at, p);
                    }
                }
                else
                {
                    // Soft, non-vocal thump and a quieter wash of displaced sand.
                    bool landing = kind == 3;
                    double weight = level * (landing ? .69 : 1);
                    Tone(Bus.Road, sine, (landing ? 105 : 136) * pitchScale, .29 * weight,
                         .30, .009, 52, pan: p * .74);
                    Hiss(Bus.Road, 246 * pitchScale, .72 * weight, .26, .63, pan: p);
                    Hiss(Bus.Road, landing ? 1340 : 710, .22 * weight, .39, .54, .026, p);
                }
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

            // River centre X and bank radius every 20 m from map Z -1100 to -160.
            // Project onto the segments so the level stays smooth at bends.
            static readonly short[] River =
            {
                -807,4, -807,35, -807,43, -807,43, -807,34, -806,13, -791,9, -768,8,
                -757,9, -756,9, -754,14, -747,15, -715,14, -678,12, -655,11, -658,11,
                -671,10, -691,9, -711,8, -728,9, -736,11, -735,12, -732,18, -728,15,
                -724,10, -723,9, -714,10, -693,11, -671,13, -660,14, -668,14, -689,13,
                -718,13, -745,12, -764,11, -767,11, -762,13, -758,15, -755,16, -748,18,
                -743,19, -733,18, -703,16, -667,13, -641,13, -635,14, -628,16, -623,17
            };

            static double Near(double distance, double full, double range)
            {
                double a = Math.Min(1, Math.Max(0, (range - distance) / (range - full)));
                return a * a * (3 - 2 * a);
            }

            static double Distance(double dx, double dz) { return Math.Sqrt(dx * dx + dz * dz); }

            void AimWater(float x, float z, double dt, double t)
            {
                double stream = 0, falls = 0, spring = 0;
                if (x < -460 && x > -1010 && z > -1240 && z < -30)
                {
                    double bank = 120;
                    for (int i = 0; i < River.Length - 2; i += 2)
                    {
                        double dz = z + 1100 - 10 * i;
                        if (dz < -168 || dz > 188) continue;
                        double dx = x - River[i], slope = River[i + 2] - River[i];
                        double f = Math.Min(1, Math.Max(0, (dx * slope + dz * 20) / (slope * slope + 400)));
                        double width = River[i + 1] + f * (River[i + 3] - River[i + 1]);
                        bank = Math.Min(bank, Distance(dx - f * slope, dz - f * 20) - width);
                    }
                    stream = Near(bank, 3, 120);
                    double d = Math.Min(Distance(x + 768, z + 391), Distance(x + 736, z + 668));
                    falls = Math.Max(Near(d, 16, 190), Near(Distance(x + 757, z + 922), 16, 208));
                    spring = Near(Distance(x + 807, z + 1049), 42, 132);
                    falls *= 1 - .88 * spring;
                    stream *= 1 - .55 * falls - .36 * spring;
                }
                if (stream + falls + spring > 0) waterUntil = clock + 2 * rate;
                if (clock >= waterUntil) return;
                // The rumble carries farther than the fine, diffuse spray.
                double swell = 1 + .078 * Math.Sin(t * 1.44) + .051 * Math.Sin(t * .61);
                double ripple = 1 + .12 * Math.Sin(t * 4.33) + .075 * Math.Sin(t * 8.07);
                double foam = (.021 * falls * falls + .012 * stream + .016 * spring) * ripple;
                plunge.Aim(124, .61, .097 * falls * swell, .19, dt, rate);
                cascade.Aim(420 + 235 * falls, .68, .041 * falls * swell, .16, dt, rate);
                brook.Aim(666 * ripple + 445 * spring, 1.24, (.041 * stream + .026 * spring) * ripple, .14, dt, rate);
                sprayL.Aim(1980 + 810 * spring, .81, foam * (.98 + .11 * Math.Sin(t * 3.9)), .12, dt, rate);
                sprayR.Aim(2270 + 720 * spring, .87, foam * (.98 + .11 * Math.Sin(t * 3.1)), .12, dt, rate);
                bubbles = .38 * stream * stream + spring;
            }

            void Ripple()
            {
                // Short rising resonances in the spring and at shallow banks.
                double r = White(), f = 820 + 470 * r + 260 * White();
                nextBubble = clock + (long)(rate * (.079 + .066 * White()));
                if (count > notes.Length - 32) return;
                double pan = .66 * White(), gain = bubbles * (.007 + .003 * White());
                Tone(Bus.Road, sine, f, gain, .032 + .014 * r, .0016, f * 1.38, pan: pan);
                Hiss(Bus.Road, f * 1.75, gain * 5, .068, 2.4, pan: pan);
            }

            public void Render(float[] data, int channels, bool mute, bool radio, bool drive,
                               float v, float push, float turn, bool drift, bool boost, float x, float coast, float z = 0)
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
                AimWater(x, z, dt, t);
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
                    float impactL = 0, impactR = 0;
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
                        else if (a.group == Bus.Road)
                        {
                            impactL += y * a.left;
                            impactR += y * a.right;
                        }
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
                        if (clock < waterUntil)
                        {
                            effects += plunge.Next(White()) + cascade.Next(White()) + brook.Next(White());
                            impactL += sprayL.Next(White());
                            impactR += sprayR.Next(White());
                            if (bubbles > .06 && clock >= nextBubble && drive && !mute) Ripple();
                        }
                    }
                    float center = effects * road + direct + .32f * music * tail;
                    left = master * (center + left * music + road * impactL);
                    right = master * (center + right * music + road * impactR);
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

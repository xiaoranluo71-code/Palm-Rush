using System;
using System.Diagnostics;
using System.Reflection;
using PalmRush;
class Test
{
    delegate void Render(float[] data, int channels, bool mute, bool radio, bool drive, float speed, float push, float turn, bool drift, bool boost, float x, float coast);
    static void Main()
    {
        var dsp = typeof(CoastAudio).GetNestedType("Dsp", BindingFlags.NonPublic);
        foreach (int sr in new[]{44100, 48000, 96000})
        {
            object player = Activator.CreateInstance(dsp, new object[]{sr});
            var trigger = (Action<int>)Delegate.CreateDelegate(typeof(Action<int>), player, dsp.GetMethod("Trigger"));
            var render = (Render)Delegate.CreateDelegate(typeof(Render), player, dsp.GetMethod("Render"));
            var data = new float[1024];
            var clock = Stopwatch.StartNew();
            double maxAbs = 0, rms = 0, diffLR = 0, quiet = 0;
            int n = 0, clipNo = 0;
            long allocationStart = -1;
            for(int sample=0;sample<90*sr;sample+=data.Length/2)
            {
                if (sample >= (clipNo+1)*sr) trigger(clipNo++%8);
                if (allocationStart<0 && sample>sr*20) allocationStart=GC.GetAllocatedBytesForCurrentThread();
                Array.Clear(data);
                float t=(float)sample/sr;
                bool mute=t>=85;
                render(data,2,mute,t<79,t<81 || t>84,(float)Math.Sin(t*.22)*30+32,t%3<1?1:0,.97f,t%7.5<1.3,t%4<.5,t%20<7 ? -90 : t%20<15 ? 55 : 81,81);
                for(int j=0;j<data.Length;j+=2)
                {
                    float l=data[j], r=data[j+1];
                    if (!float.IsFinite(l) || !float.IsFinite(r)) throw new Exception("NaN detected");
                    maxAbs=Math.Max(maxAbs,Math.Max(Math.Abs(l),Math.Abs(r)));
                    rms+=l*l+r*r;
                    diffLR+=Math.Abs(l-r);
                    n+=2;
                    if(t>86) quiet=Math.Max(quiet,Math.Abs(l));
                }
            }
            long alloc=GC.GetAllocatedBytesForCurrentThread()-allocationStart;
            clock.Stop();
            rms=Math.Sqrt(rms/n);
            Console.WriteLine($"{sr} Hz: rendered 90s in {clock.Elapsed.TotalSeconds:F3}s CPU, peak={maxAbs:F4}, RMS={rms:F4}, stereo={diffLR*2/n:F5}, mute residual={quiet:E2}, hot allocations={alloc} bytes.");
            if(maxAbs>.51 || rms<.01 || diffLR<10 || quiet>.0001 || alloc!=0) throw new Exception("DSP test failed.");
        }
    }
}

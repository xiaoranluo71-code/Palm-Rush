#if PALM_PROBE
using UnityEngine;
using System;
using System.IO;
using System.Reflection;
using System.Collections;
using System.Collections.Generic;
namespace PalmRush {
 [DefaultExecutionOrder(-100)] public sealed class Probe:MonoBehaviour {
 [RuntimeInitializeOnLoadMethod(RuntimeInitializeLoadType.AfterSceneLoad)]static void Init(){
   Application.runInBackground=true;AudioListener.volume=.08f;new GameObject("Test station").AddComponent<Probe>();
 }
 const BindingFlags priv=BindingFlags.NonPublic|BindingFlags.Instance;
 PalmGame g;CoastAudio mix; AudioSource song; string root;
 float[] buffer=new float[2048];int errors;
 bool cruising;
 void Update(){
   if(Time.realtimeSinceStartup>155)Application.Quit();
   if(!cruising)return;
   var d=g.drive;var road=g.MountainRoad;
   int idx=0;float best=1e8f;
   for(int i=0;i<200;i++){
     float dist=(new Vector2(d.x,d.z)-road[i]).sqrMagnitude;
     if(dist<best){best=dist;idx=i;}
   }
   Vector2 dest=road[idx+4];
   float heading=Mathf.Atan2(d.x-dest.x,d.z-dest.y);
   float e=Mathf.DeltaAngle(d.yaw*Mathf.Rad2Deg,heading*Mathf.Rad2Deg)*Mathf.Deg2Rad;
   d.yaw+=Mathf.Clamp(e*.24f,-.034f,.034f);
   d.course=d.yaw;d.v=17.5f;d.turn=Mathf.Clamp(e*2,-.55f,.55f);
 }
 IEnumerator Film(){
   g.Act("city");g.Act("mountain");g.drive.truck=false;g.view=0;g.running=true;g.elapsed=10;
   var d=g.drive;
   for(int i=0;i<g.gems.Length;i++)if(g.gems[i].y< -160){g.taken[i]=true;g.level++;break;}
   var road=g.MountainRoad;int start=71;
   var p=road[start];d.x=p.x;d.z=p.y;
   d.ResetMotion(Mathf.Atan2(p.x-road[start+1].x,p.y-road[start+1].y));
   typeof(PalmGame).GetField("camHeading",priv).SetValue(g,d.yaw);
   yield return new WaitForSecondsRealtime(.32f);
   typeof(PalmGame).GetField("toastTime",priv).SetValue(g,0f);
   song.time=14;
   yield return new WaitForSecondsRealtime(.31f);
   Time.captureFramerate=30;
   yield return null;
   bool rendering=AudioRenderer.Start();
   Debug.Log("FILM supported "+rendering+" mode "+AudioSettings.speakerMode);
   if(!rendering)yield break;
   AudioListener.volume=1;cruising=true;
   File.WriteAllText(Path.Combine(root,"rate.txt"),AudioSettings.outputSampleRate.ToString());
   var output=new BinaryWriter(File.Create(Path.Combine(root,"game.pcm")));
   const int frames=339;
   long count=0; double amp=0;
   for(int i=0;i<frames;i++){
     if(i==97){
       g.Act("camera");
       typeof(PalmGame).GetField("toastTime",priv).SetValue(g,0f);
     }
     yield return null;yield return new WaitForEndOfFrame();
     int size=AudioRenderer.GetSampleCountForCaptureFrame();
     if(size>0){
       var samples=new Unity.Collections.NativeArray<float>(size*2,Unity.Collections.Allocator.Temp);
       bool ok=AudioRenderer.Render(samples);
       if(!ok)Debug.Log("FILM render error "+i);
       for(int k=0;k<samples.Length;k++){
          float f=samples[k];
          float pos=i+(float)k/samples.Length;
          float fade=Mathf.Clamp01(Mathf.Min(pos*.09f,(frames-pos)*.054f));
          output.Write((short)(Mathf.Clamp(f*fade*1.6f,-1,1)*32767));
          amp+=f*f;count++;
       }
       samples.Dispose();
     }
     var tex=ScreenCapture.CaptureScreenshotAsTexture();
     File.WriteAllBytes(Path.Combine(root,i.ToString("0000")+".jpg"),tex.EncodeToJPG(94));Destroy(tex);
     if(i%60==0 || i==frames-1)Debug.Log("FILM "+i+" song "+song.time+" car "+d.x+" "+d.z+" view "+g.view);
   }
   output.Close();cruising=false;
   AudioListener.volume=.08f;AudioRenderer.Stop();Time.captureFramerate=0;
   Debug.Log("FILM count "+count+" rms "+Math.Sqrt(amp/Math.Max(1,count)));
 }

 bool Wave=>(bool)typeof(CoastAudio).GetField("radioOn",priv).GetValue(mix);
 void Check(string name,bool pass){
    if(!pass)errors++;
    Debug.Log("CHECK "+name+" "+(pass?"PASS":"FAIL")+" "+g.StationName+" "+g.TrackLabel+" "+song.timeSamples+" progress "+g.TrackProgress+" play "+song.isPlaying+" wave "+Wave+" view "+g.view);
 }
 string ScreenArt(bool truck){
    var world=(CoastWorld)typeof(PalmGame).GetField("world",priv).GetValue(g);
    foreach(var r in world.Get((truck?"Pickup":"Coupe")+"Inside/Cab").GetComponentsInChildren<MeshRenderer>(true)){
       if(r.sharedMaterial.GetFloat("_Role")==5)return r.sharedMaterial.mainTexture.name;
    }
    return "none";
 }
 float Rms(){
  song.GetOutputData(buffer,0);double sum=0;
  for(int i=0;i<buffer.Length;i++)sum+=buffer[i]*buffer[i];return (float)Math.Sqrt(sum/buffer.Length);
 }
 IEnumerator Shot(string name){
   for(int i=0;i<4;i++)yield return null;yield return new WaitForEndOfFrame();
   var t=ScreenCapture.CaptureScreenshotAsTexture();File.WriteAllBytes(Path.Combine(root,name+".jpg"),t.EncodeToJPG(96));Destroy(t);
 }
 IEnumerator Start(){
   yield return new WaitForSecondsRealtime(1.5f);
   root=Environment.GetEnvironmentVariable("PALM_SHOTS");
   g=UnityEngine.Object.FindAnyObjectByType<PalmGame>();mix=UnityEngine.Object.FindAnyObjectByType<CoastAudio>();
   song=(AudioSource)typeof(CoastAudio).GetField("song",priv).GetValue(mix);
   var d=g.drive;
   if(Environment.GetEnvironmentVariable("PALM_MODE")=="movie"){
      yield return Film();Debug.Log("PROBE COMPLETE errors "+errors);Application.Quit();yield break;
   }
   Debug.Log("TRACK "+song.clip.length+"s channels "+song.clip.channels+" samples "+song.clip.samples+" rate "+song.clip.frequency+" load "+song.clip.loadState+" loop "+song.loop);
   Check("Start",g.StationName=="LUSH 105.3"&&g.radio&&!g.muted&&!song.isPlaying&&song.clip.channels==2&&Math.Abs(song.clip.length-203.38f)<.2f&&song.loop);
   yield return Shot("Menu");
   g.Act("mountain");var path=g.MountainRoad;var pt=path[152];d.x=pt.x;d.z=pt.y;
   d.ResetMotion(Mathf.Atan2(pt.x-path[153].x,pt.y-path[153].y));
   typeof(PalmGame).GetField("camHeading",priv).SetValue(g,d.yaw);
   typeof(PalmGame).GetField("toastTime",priv).SetValue(g,0f);
   yield return new WaitForSecondsRealtime(.45f);
   Check("Playing",song.isPlaying&&!Wave&&g.TrackProgress>0);
   song.timeSamples=(int)(song.clip.samples*.52); yield return new WaitForSecondsRealtime(.59f);
   Debug.Log("Initial output sample "+Rms());float rms=0;int live=0;
   for(int j=0;j<22;j++){
      yield return null;float x=Rms();
      if(x>.00001f)live++;
      rms+=x/22;
   }
   Debug.Log("SAMPLES average rms "+rms+" active "+live+"/22");
   Check("Continuous",live>=20);
   Check("RecordedSound",rms>.00001f);
   yield return Shot("Road");
   g.Act("camera");typeof(PalmGame).GetField("toastTime",priv).SetValue(g,0f);
   yield return new WaitForSecondsRealtime(.53f);yield return Shot("Pickup");
   Check("Pickup",ScreenArt(true)=="LushRadio");
   d.truck=false;yield return new WaitForSecondsRealtime(.46f);yield return Shot("Coupe");
   Check("Coupe",ScreenArt(false)=="LushRadio");
   g.Act("station");yield return new WaitForSecondsRealtime(.22f);
   Check("Wave",!song.isPlaying&&Wave&&g.StationName=="WAVE 98.6"&&ScreenArt(false)=="Tex051"&&ScreenArt(true)=="Tex043");
   yield return Shot("Original");
   g.Act("station");yield return new WaitForSecondsRealtime(.26f);
   Check("ResumeStation",song.isPlaying&&!Wave&&g.TrackProgress>.50f);
   g.Act("radio");yield return new WaitForSecondsRealtime(.33f);int sample=song.timeSamples;
   yield return Shot("Off");
   Check("PowerOff",!song.isPlaying&&!Wave&&song.timeSamples==sample);
   g.Act("radio");yield return new WaitForSecondsRealtime(.24f);
   Check("PowerOn",song.isPlaying&&song.timeSamples>sample);
   g.Act("sound");yield return new WaitForSecondsRealtime(.24f);
   Check("Mute",!song.isPlaying&&g.muted);
   g.Act("sound");yield return new WaitForSecondsRealtime(.24f);
   Check("Unmute",song.isPlaying&&!g.muted);
   g.Act("map");yield return new WaitForSecondsRealtime(.24f);sample=song.timeSamples;
   yield return new WaitForSecondsRealtime(.2f);Check("Map",!song.isPlaying&&sample==song.timeSamples);
   g.Act("resume");yield return new WaitForSecondsRealtime(.24f);Check("MapResume",song.isPlaying&&sample<song.timeSamples);
   g.Act("tour");yield return new WaitForSecondsRealtime(.18f);
   Check("Tour",song.isPlaying&&!Wave);g.Act("station");yield return new WaitForSecondsRealtime(.24f);
   Check("TourStation",!song.isPlaying&&Wave);g.Act("station");
   typeof(PalmGame).GetMethod("EndTour",priv).Invoke(g,null);
   yield return new WaitForSecondsRealtime(.31f);
   for(int i=0;i<2;i++){
     song.timeSamples=song.clip.samples-song.clip.frequency;
     yield return new WaitForSecondsRealtime(.2f);int a=song.timeSamples;
     yield return new WaitForSecondsRealtime(1.42f);int b=song.timeSamples;
     Debug.Log("LOOP "+i+" from "+a+" to "+b+" of "+song.clip.samples);
     Check("Loop"+i,song.isPlaying&&a>song.clip.samples*.98&&b>0&&b<song.clip.frequency*2&&g.TrackProgress<.015f);
   }
   yield return new WaitForSecondsRealtime(1.7f);
   Debug.Log("RESTART rms "+Rms());
   Check("AudibleAfterLoop",song.isPlaying&&Rms()>.00001f);
   g.Act("race"); yield return new WaitForSecondsRealtime(.15f);Check("Race",song.isPlaying&&!Wave);
   yield return Shot("Race");
   g.Act("pause");yield return new WaitForSecondsRealtime(.2f);Check("Paused",!song.isPlaying);
   g.Act("resume");yield return new WaitForSecondsRealtime(.22f);Check("Resumed",song.isPlaying);
   if(Environment.GetEnvironmentVariable("PALM_MODE")=="full")yield return Film();
   Debug.Log("PROBE COMPLETE errors "+errors);Application.Quit();
 }
}}
#endif

#if PALM_PROBE
using UnityEngine;
using System.Collections;
using System.IO;
using System.Reflection;
namespace PalmRush {
 [DefaultExecutionOrder(-100)] public sealed class Probe:MonoBehaviour {
 [RuntimeInitializeOnLoadMethod(RuntimeInitializeLoadType.AfterSceneLoad)]static void Init(){Application.runInBackground=true;new GameObject("Test").AddComponent<Probe>();}
 PalmGame g;Drive d;string path;Camera cam;Vector2[] road;
 const BindingFlags priv=BindingFlags.NonPublic|BindingFlags.Instance;
 CoastAudio sound;MethodInfo renderAudio;BinaryWriter pcm;int rate,n;float cruising;
 void Update(){
   if(Time.realtimeSinceStartup>170)Application.Quit();
   if(cruising<=0)return;
   int k=Nearest(d.x,d.z);
   if(k>=road.Length-4)k=g.CountryLoop;
   Vector2 dest=road[k+4];
   float angle=Mathf.Atan2(d.x-dest.x,d.z-dest.y);
   var diff=Mathf.DeltaAngle(d.yaw*Mathf.Rad2Deg,angle*Mathf.Rad2Deg)*Mathf.Deg2Rad;
   d.yaw+=Mathf.Clamp(diff*.24f,-.038f,.038f);d.course=d.yaw;d.v=cruising;
 }
 void Mix(float fade){
    int count=(n+1)*rate/30-n*rate/30;
    var data=new float[count*2];renderAudio.Invoke(sound,new object[]{data,2});
    foreach(float f in data)pcm.Write((short)(Mathf.Clamp(f*fade*1.24f,-1,1)*32765));
 }

 IEnumerator Roll(float x,float z,bool truck,int view,float speed,int frames){
    OnLane(x,z,truck,view,true,speed);
    cruising=speed;
    for(int i=0;i<frames;i++){
      yield return null;yield return new WaitForEndOfFrame();
      var t=ScreenCapture.CaptureScreenshotAsTexture();
      File.WriteAllBytes(Path.Combine(path,n.ToString("0000")+".jpg"),t.EncodeToJPG(95));Destroy(t);
      Mix(Mathf.Min(1,(i+1)*.25f,(frames-i-1)*.14f));
      if(i==0||i==frames-1)Debug.Log("SHOT "+n+" x "+d.x+" z "+d.z+" v "+d.v);
      n++;
    }
    cruising=0;
 }

 void Pose(float x,float z,float v,float angle,bool truck=true,int view=0,bool photo=true){
   g.view=view;g.Act("city");g.photo=photo;g.running=true;d.truck=truck;d.x=x;d.z=z;d.v=v;d.yaw=d.course=angle;
   typeof(PalmGame).GetField("camHeading",priv).SetValue(g,angle);
   typeof(PalmGame).GetField("toastTime",priv).SetValue(g,.001f);
 }
 int Nearest(float x,float z){
   int k=0;float best=1000000;
   for(int i=0;i<road.Length;i++){float q=(new Vector2(x,z)-road[i]).sqrMagnitude;if(q<best){best=q;k=i;}}return k;
 }
 void OnLane(float x,float z,bool truck=true,int view=0,bool photo=true,float v=0){
   int k=Nearest(x,z);
   var p=road[k];Vector2 dir=road[Mathf.Min(k+3,road.Length-1)]-road[Mathf.Max(0,k-1)];
   Pose(p.x,p.y,v,Mathf.Atan2(-dir.x,-dir.y),truck,view,photo);
 }
 void Save(string name){
  var t=ScreenCapture.CaptureScreenshotAsTexture();File.WriteAllBytes(Path.Combine(path,name+".jpg"),t.EncodeToJPG(94));Destroy(t);
  Debug.Log("CHECK "+name+" at "+d.x+" "+d.z+" v "+d.v+" state "+g.state+" view "+g.view);
 }
 IEnumerator Shot(string name,int frames=4){for(int i=0;i<frames;i++)yield return null;yield return new WaitForEndOfFrame();Save(name);}
 IEnumerator Start(){
   yield return new WaitForSecondsRealtime(2.6f);path=System.Environment.GetEnvironmentVariable("PALM_SHOTS");g=Object.FindAnyObjectByType<PalmGame>();
   if(g==null||g.drive==null){Debug.Log("CHECK FAILED");Application.Quit();yield break;}
   d=g.drive;cam=Camera.main;road=g.CountryRoad;Time.captureFramerate=30;
   Debug.Log("CHECK layout "+road.Length+" gems "+g.gems.Length+" city "+g.City.Count);
   if(System.Environment.GetEnvironmentVariable("PALM_MODE")=="full"){
     sound=Object.FindAnyObjectByType<CoastAudio>();
     sound.GetComponent<AudioSource>().enabled=false;g.muted=false;g.radio=true;g.paint=0;
     rate=AudioSettings.outputSampleRate;
     renderAudio=typeof(CoastAudio).GetMethod("OnAudioFilterRead",priv);
     File.WriteAllText(Path.Combine(path,"rate.txt"),rate.ToString());
     pcm=new BinaryWriter(File.Open(Path.Combine(path,"game.pcm"),FileMode.Create));
     yield return Roll(-367,180,true,0,27,76);
     pcm.Close();
   }
   Debug.Log("PROBE COMPLETE");Application.Quit();
 }
}}
#endif

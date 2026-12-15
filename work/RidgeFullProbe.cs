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
   if(Time.realtimeSinceStartup>220)Application.Quit();
   if(cruising<=0)return;
   int k=Nearest(d.x,d.z);
   if(k>=road.Length-4)k=road.Length-5;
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
 bool fly;Vector3 eye,aim;
 void Fly(Vector3 a,Vector3 b){eye=a;aim=b;fly=true;}
 void LateUpdate(){
   if(fly){cam.transform.SetPositionAndRotation(eye,Quaternion.LookRotation(aim-eye));cam.fieldOfView=57;}
 }
 IEnumerator Start(){
   yield return new WaitForSecondsRealtime(2.6f);path=System.Environment.GetEnvironmentVariable("PALM_SHOTS");g=Object.FindAnyObjectByType<PalmGame>();
   if(g==null||g.drive==null){Debug.Log("CHECK FAILED");Application.Quit();yield break;}
   d=g.drive;cam=Camera.main;road=g.MountainRoad;Time.captureFramerate=30;
   Debug.Log("CHECK layout "+road.Length+" gems "+g.gems.Length+" city "+g.City.Count);

   yield return Shot("Menu");
   g.Act("mountain");yield return Shot("Foot",10);
   g.Act("map");yield return Shot("Map");g.Act("mountain");yield return Shot("FootMap");
   Pose(-1029,-73,26,0);yield return Shot("Fork",5);yield return Shot("Approach",101);
   OnLane(-1001,-230,true,0,false);yield return Shot("First");
   OnLane(-888,-265,false,1);yield return Shot("Dash");
   OnLane(-838,-313,true,2);yield return Shot("Fall");
   OnLane(-826,-335,true,0);yield return Shot("Turn");
   OnLane(-1090,-429,false,0);yield return Shot("High");
   OnLane(-1082,-541,true,0);yield return Shot("Valley");
   OnLane(-935,-550,true,1);yield return Shot("Rise");
   OnLane(-823,-587,false,2);yield return Shot("Second");
   OnLane(-976,-700,true,0,false);yield return Shot("Ridge");
   OnLane(-887,-850,false,0);yield return Shot("Third");
   OnLane(-956,-1046,true,2);yield return Shot("Crest");
   OnLane(-902,-1051,true,0);yield return Shot("Spring");
   OnLane(-874,-1051,false,2);yield return Shot("Top");
   Pose(-873,-1051,0,1.57f,true,2);yield return Shot("Back");
   Pose(-681,180,0,0,true,2);yield return Shot("Village");
   Pose(-1090,-76,0,0,false);yield return Shot("Village2");
   Pose(-605,-302,0,0);Fly(new Vector3(-793,194,186),new Vector3(-814,102,567));yield return Shot("River");
   Fly(new Vector3(-818,69,294),new Vector3(-759,35,391));yield return Shot("Waterfall");
   Fly(new Vector3(-835,277,957),new Vector3(-818,224,1050));yield return Shot("Source");
   fly=false;
   OnLane(-1029,-197,false,1);yield return Shot("BeforeTour");
   g.Act("tour");
   var tf=typeof(PalmGame).GetField("tourTime",priv);
   for(int i=0;i<5;i++){
      tf.SetValue(g,i*3.6f+.01f);yield return Shot("Sky"+i+"A",1);
      tf.SetValue(g,i*3.6f+3.45f);yield return Shot("Sky"+i+"B",1);
   }
   yield return Shot("AfterTour",10);
   if(System.Environment.GetEnvironmentVariable("PALM_MODE")=="full"){
     sound=Object.FindAnyObjectByType<CoastAudio>();
     sound.GetComponent<AudioSource>().enabled=false;g.muted=false;g.radio=false;g.paint=0;
     rate=AudioSettings.outputSampleRate;
     renderAudio=typeof(CoastAudio).GetMethod("OnAudioFilterRead",priv);
     File.WriteAllText(Path.Combine(path,"rate.txt"),rate.ToString());
     pcm=new BinaryWriter(File.Open(Path.Combine(path,"game.pcm"),FileMode.Create));
     yield return Roll(-1029,-76,true,0,25,86);
     yield return Roll(-1027,-195,false,1,19,77);
     yield return Roll(-862,-279,true,2,16,101);
     yield return Roll(-980,-960,false,0,19,92);
     yield return Roll(-927,-1049,true,2,17,87);
     d.ResetMotion(-1.57f);
     g.Act("tour");
     for(int k=0;k<5;k++){
       tf.SetValue(g,3.6f*k+.35f);
       for(int i=0;i<80;i++){
          yield return null;yield return new WaitForEndOfFrame();
          var shot=ScreenCapture.CaptureScreenshotAsTexture();
          File.WriteAllBytes(Path.Combine(path,n.ToString("0000")+".jpg"),shot.EncodeToJPG(95));Destroy(shot);
          Mix(Mathf.Min(1,(i+1)*.18f,(79-i)*.13f));n++;
       }
     }
     pcm.Close();
   }
   Debug.Log("PROBE COMPLETE");Application.Quit();
 }
}}
#endif

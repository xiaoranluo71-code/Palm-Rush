#if PALM_PROBE
using UnityEngine;
using System.Collections;
using System.IO;
using System.Reflection;
namespace PalmRush {
 public sealed class Probe:MonoBehaviour {
 [RuntimeInitializeOnLoadMethod(RuntimeInitializeLoadType.AfterSceneLoad)]static void Init(){Application.runInBackground=true;new GameObject("Test").AddComponent<Probe>();}
 PalmGame g;Drive d;string path;int n,segment=-1;Camera cam;CoastWorld world;BeachPhysics sim;
 CoastAudio sound;MethodInfo renderAudio;BinaryWriter pcm;int rate;
 const BindingFlags priv=BindingFlags.NonPublic|BindingFlags.Instance;
 void Update(){if(Time.realtimeSinceStartup>195)Application.Quit();}
 void Pose(float x,float z,float v,bool truck){g.Act("beach");g.photo=true;g.running=true;d.truck=truck;d.x=x;d.z=z;d.v=v;d.yaw=d.course=0;}
 void LateUpdate(){
   if(segment<0)return;
   var car=new Vector3(d.x,Drive.Ground(d.x,d.z),-d.z);
   var eye=car+new Vector3(10.25f,2.41f,-3.25f+g.elapsed*2.31f);
   var target=car+new Vector3(0,1.54f,3.05f-g.elapsed*.84f);
   float fov=43;
   switch(segment){
    case 1:eye=new Vector3(-4.8f,4.4f,-172+g.elapsed*15.45f);target=new Vector3(9.0f,3.99f-g.elapsed*.64f,-160.1f+g.elapsed*9.36f);fov=45;break;
    case 2:eye=car+new Vector3(5.51f,3.13f,-6.8f+g.elapsed);target=car+new Vector3(-.8f,1.64f,3.9f);fov=47;break;
    case 3:eye=new Vector3(41.1f,2.46f,345f+g.elapsed*7.5f);target=new Vector3(52,1.79f,Mathf.Min(366,car.z+4.63f));fov=40;break;
   }
   cam.transform.SetPositionAndRotation(eye,Quaternion.LookRotation(target-eye,Vector3.up));cam.fieldOfView=fov;
 }
 void Mix(float fade){
    int count=(n+1)*rate/30-n*rate/30;
    var data=new float[count*2];renderAudio.Invoke(sound,new object[]{data,2});
    foreach(float f in data)pcm.Write((short)(Mathf.Clamp(f*fade*1.8f,-1,1)*32765));
 }
 IEnumerator Roll(int take,int frames){
    segment=take;
    for(int i=0;i<frames;i++){
      yield return null;yield return new WaitForEndOfFrame();
      var t=ScreenCapture.CaptureScreenshotAsTexture();
      File.WriteAllBytes(Path.Combine(path,n.ToString("0000")+".jpg"),t.EncodeToJPG(95));Destroy(t);
      Mix(Mathf.Min(1,(i+1)*.25f,(frames-i-1)*.14f));
      if(i%14==0||i==frames-1){
        string line="SHOT "+take+" "+n+" x "+d.x+" z "+d.z+" v "+d.v;
        for(int j=0;j<world.data.beachItems.Length;j++){
          var info=world.data.beachItems[j];if(info.kind==2)continue;
          var b=world.Get("Beach/Item"+j).GetComponent<Rigidbody>();if(b.isKinematic)continue;
          line+=" #"+j+" "+b.worldCenterOfMass.ToString("F1");
        }
        Debug.Log(line);
      }
      n++;
    }
    segment=-1;
 }
 void Matrix(){
  d=g.drive;
  int[] pass=new int[10],total=new int[10];int resetErrors=0;
  var all=world.data.beachItems;
  for(int k=0;k<all.Length;k++){
   var o=all[k];
   if(o.kind!=1&&o.kind<5)continue;
   for(int carIndex=0;carIndex<2;carIndex++){
    sim.Reset();d.Reset(true);d.truck=carIndex==0;
    var b=world.Get("Beach/Item"+k).GetComponent<Rigidbody>();
    if(!b.isKinematic||Vector3.Distance(b.position,o.position)>.01f)resetErrors++;
    Vector3 home=o.position+Vector3.up*(o.kind==8?5.03f:o.kind==7?.54f:o.kind==6?(o.size>0?1.92f:1.77f):o.kind==5?.56f:.34f);
    d.x=o.position.x;d.z=-o.position.z;
    if(o.kind==1||o.kind==5||o.kind==7){d.yaw=d.course=Mathf.PI*.5f;d.x+=4.53f;}
    else if(d.z>345){d.yaw=d.course=Mathf.PI;d.z-=4.35f;}
    else d.z+=4.35f;
    d.v=23;float lift=0,spin=0;bool wake=false;
    for(int step=0;step<23;step++){
      d.Tick(.01f,0,false,false,false,false);sim.Tick(d,.01f);
      if(b.isKinematic)continue;
      wake=true;lift=Mathf.Max(lift,b.worldCenterOfMass.y-home.y);spin=Mathf.Max(spin,b.angularVelocity.magnitude);
    }
    total[o.kind]++;
    float moved=Vector3.Distance(b.worldCenterOfMass,home);
    if(wake&&moved>.22f&&spin>.05f)pass[o.kind]++;
    else Debug.Log("MISS "+k+" truck "+d.truck+" kind "+o.kind+" wake "+wake+" moved "+moved+" lift "+lift+" spin "+spin+" x "+d.x+" z "+d.z);
    if((k==260||k==261||k==262||k==265||k==273||k==164)&&carIndex==0)Debug.Log("MOTION "+k+" kind "+o.kind+" distance "+moved+" rise "+lift+" spin "+spin);
   }
  }
  for(int t=0;t<10;t++)if(total[t]>0)Debug.Log("CHECK kind "+t+" passed "+pass[t]+"/"+total[t]);
  sim.Reset();int unclean=0;
  for(int k=0;k<all.Length;k++){
    var o=all[k];if(o.kind==2)continue;
    var b=world.Get("Beach/Item"+k).GetComponent<Rigidbody>();
    if(!b.isKinematic||Vector3.Distance(b.position,o.position)>.01f||b.GetComponent<BeachContact>().live)unclean++;
  }
  Debug.Log("CHECK reset failures "+resetErrors+" after all "+unclean);
  foreach(int check in new[]{0,1,2,3,4}){
    sim.Reset();d.Reset(true);d.truck=true;d.x=14.32f;d.z=200;d.v=22;
    int index=261;
    if(check==0){d.z=213;d.v=31;}
    if(check==1){d.z=195;d.v=-11;}
    if(check==2){d.z=204.28f;d.v=2.4f;d.x=14.55f;index=262;}
    if(check==3){d.z=201.86f;d.x=19f;d.yaw=d.course=Mathf.PI*.5f;}
    if(check==4){d.x=5;d.z=164;index=265;}
    var body=world.Get("Beach/Item"+index).GetComponent<Rigidbody>();
    float height=body.worldCenterOfMass.y,peak=0;
    for(int q=0;q<145;q++){d.Tick(.01f,0,check==1?false:check!=2,check==1,false,false);sim.Tick(d,.01f);peak=Mathf.Max(peak,body.worldCenterOfMass.y-height);}
    Debug.Log("SPECIAL "+check+" awake "+!body.isKinematic+" peak "+peak+" x "+d.x+" z "+d.z+" v "+d.v);
  }
  foreach(int index in new[]{261,262,260,265,273,164}){
    sim.Reset();d.Reset(true);d.truck=true;
    var data=all[index];var rb=world.Get("Beach/Item"+index).GetComponent<Rigidbody>();
    d.x=data.position.x;d.z=-data.position.z+4.85f;d.v=19;
    if(index==164 || index==262 || index==261){d.x+=5;d.z-=4.85f;d.yaw=d.course=Mathf.PI*.5f;}
    for(int step=0;step<35;step++){d.Tick(.01f,0,false,false,false,false);sim.Tick(d,.01f);}
    d.x=67;d.z=0;d.v=0;
    for(int k=0;k<600;k++)sim.Tick(d,.01f);
    Vector3 p=rb.worldCenterOfMass;
    Debug.Log("LANDED "+index+" center "+p+" speed "+rb.linearVelocity.magnitude+" starting "+data.position);
    if(index==262){
      d.x=p.x+4.4f;d.z=-p.z;d.yaw=d.course=Mathf.PI*.5f;d.v=18;
      for(int step=0;step<34;step++){d.Tick(.01f,0,false,false,false,false);sim.Tick(d,.01f);}
      Debug.Log("SECOND HIT bin moved "+Vector3.Distance(p,rb.worldCenterOfMass));
    }
  }
  sim.Reset(); d.Reset(true);
 }
 IEnumerator Start(){
  yield return new WaitForSecondsRealtime(2.4f);path=System.Environment.GetEnvironmentVariable("PALM_SHOTS");g=Object.FindAnyObjectByType<PalmGame>();
  if(g==null||g.drive==null){Debug.Log("CHECK FAILED");Application.Quit();yield break;}
  d=g.drive;cam=Camera.main;
  world=(CoastWorld)typeof(PalmGame).GetField("world",priv).GetValue(g);
  sim=(BeachPhysics)typeof(PalmGame).GetField("beachPhysics",priv).GetValue(g);
  sound=Object.FindAnyObjectByType<CoastAudio>();
  Debug.Log("CHECK items "+world.data.beachItems.Length+" city "+g.City.Count);
  g.Act("beach");g.muted=true;
  if(System.Environment.GetEnvironmentVariable("PALM_MODE")!="shots") Matrix();
  if(System.Environment.GetEnvironmentVariable("PALM_MODE")!="matrix"){
    sound.GetComponent<AudioSource>().enabled=false;g.muted=false;g.radio=false;g.paint=0;
    rate=AudioSettings.outputSampleRate;
    renderAudio=typeof(CoastAudio).GetMethod("OnAudioFilterRead",priv);
    File.WriteAllText(Path.Combine(path,"rate.txt"),rate.ToString());
    pcm=new BinaryWriter(File.Open(Path.Combine(path,"game.pcm"),FileMode.Create));
    Time.captureFramerate=54;
    Pose(14.47f,211.45f,25.6f,true);yield return Roll(0,88);
    Pose(10.45f,167,25,false);yield return Roll(1,81);
    Pose(32.61f,220.15f,25.9f,true);yield return Roll(2,76);
    Pose(52,-347,23,true);yield return Roll(3,71);
    pcm.Close();
  }
  Debug.Log("PROBE COMPLETE "+n);Application.Quit();
 }
}}
#endif

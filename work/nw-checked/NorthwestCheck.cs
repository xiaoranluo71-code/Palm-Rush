using UnityEngine;
using System.Collections;
using System.IO;
using System.Reflection;
namespace PalmRush {
 public class NorthwestCheck:MonoBehaviour {
  const BindingFlags priv=BindingFlags.NonPublic|BindingFlags.Instance;
  PalmGame g;Drive car;Camera cam;string folder;int errors;
  bool custom; Vector3 eye,target;float fov;
  [RuntimeInitializeOnLoadMethod(RuntimeInitializeLoadType.AfterSceneLoad)]
  static void Boot(){Application.runInBackground=true;AudioListener.volume=0;new GameObject("Northwest QA").AddComponent<NorthwestCheck>();}
  void Update(){if(Time.realtimeSinceStartup>68)Application.Quit(3);}
  void LateUpdate(){if(custom){cam.transform.SetPositionAndRotation(eye,Quaternion.LookRotation(target-eye,Vector3.up));cam.fieldOfView=fov;}}
  void Position(float x,float z,float heading=0,int view=0,bool truck=false){
   custom=false;g.paint=2;g.view=view;car.truck=truck;g.Act("city");g.running=true;g.photo=true;
   car.x=x;car.z=z;car.ResetMotion(heading);
   typeof(PalmGame).GetField("camHeading",priv).SetValue(g,heading);
   typeof(PalmGame).GetField("toastTime",priv).SetValue(g,.001f);
  }
  IEnumerator Shot(string name) {
   for(int i=0;i<5;i++)yield return null;
   yield return new WaitForEndOfFrame();
   var t=ScreenCapture.CaptureScreenshotAsTexture();
   File.WriteAllBytes(Path.Combine(folder,name+".jpg"),t.EncodeToJPG(95));Destroy(t);
   Debug.Log("NW shot "+name+" x="+car.x+" z="+car.z+" at "+cam.transform.position);
  }
  void Look(float x,float y,float z,float tx,float ty,float tz,float degrees){
   eye=new Vector3(x,y,-z);target=new Vector3(tx,ty,-tz);custom=true;fov=degrees;
  }
  void Lane(float x,float z,float yaw,float distance,bool truck,string name,WorldData data){
   var d=new Drive(data.obstacles,null,data.city);
   d.traffic.Clear();d.x=x;d.z=z;d.truck=truck;d.ResetMotion(yaw);d.v=19;
   float h=0,progress=0;bool hit=false;
   for(int k=0;k<1800 && progress<distance;k++){
    d.Tick(.01f,0,d.v<19,false,false,false);
    h=Mathf.Max(h,Mathf.Abs(Drive.Ground(d.x,d.z)));
    progress=Mathf.Sqrt((d.x-x)*(d.x-x)+(d.z-z)*(d.z-z));
    if(d.hit){hit=true;break;}
   }
   bool pass=!hit&&progress>=distance&&h<.002f;
   if(!pass)errors++;
   Debug.Log("NW test "+(pass?"PASS ":"FAIL ")+name+" truck="+truck+" distance="+progress+" maxHeight="+h+" hit="+hit);
  }
  IEnumerator Start(){
   yield return new WaitForSecondsRealtime(.9f);
   folder=System.Environment.GetEnvironmentVariable("PALM_SHOTS");
   g=Object.FindAnyObjectByType<PalmGame>();car=g.drive;cam=Camera.main;
   var data=((CoastWorld)typeof(PalmGame).GetField("world",priv).GetValue(g)).data;
   const float west=Mathf.PI*.5f;
   foreach(bool truck in new[]{false,true}){
    Lane(-357,-145,0,221,truck,"west avenue",data);
    Lane(-267,-145,0,221,truck,"inner avenue",data);
    foreach(int z in new[]{-180,-270,-360})Lane(-224,z-3,west,139,truck,"cross "+z,data);
   }
   Position(-356.7f,-202);yield return Shot("WestStart");
   Position(-356.7f,-256);yield return Shot("WestRoad");
   Position(-356.7f,-309);yield return Shot("WestDrive");
   Position(-356.7f,-331,0,1);yield return Shot("Cockpit");
   Position(-356.7f,-351,0,2);yield return Shot("Corner");
   Position(-267.2f,-303,0,0,true);yield return Shot("Parallel");
   Position(-243,-363,west);yield return Shot("NorthStart");
   Position(-298,-363,west);yield return Shot("NorthDrive");
   Position(-329,-363,west);yield return Shot("NorthEnd");
   Position(-315,-273,west);yield return Shot("Cross");
   Position(-314,-183,west);yield return Shot("South");
   Position(-356.7f,-331);
   Look(-286,92,-282,-347,0,-329,53);yield return Shot("Overview");
   Look(-309,49,-363,-367,0,-320,62);yield return Shot("Edge");
   Look(-313,98,-218,-344,0,-298,74);yield return Shot("Top");
   Look(-364,12,-337,-391,7,-355,63);yield return Shot("Seam");
   Position(-803,174,Mathf.PI);yield return Shot("Pollos");
   g.Act("mountain");yield return Shot("Mountain");
   Position(-357,-144);g.photo=false;car.v=14;
   for(int i=0;i<145 && !g.taken[3];i++)yield return null;
   if(!g.taken[3])errors++;
   Debug.Log("NW gem taken="+g.taken[3]+" z="+car.z);
   g.view=0;car.truck=false;g.Act("race");g.running=true;g.level=4;
   car.x=-319;car.z=-272.7f;car.ResetMotion(west);
   typeof(PalmGame).GetField("camHeading",priv).SetValue(g,west);
   typeof(PalmGame).GetField("toastTime",priv).SetValue(g,.001f);
   typeof(PalmGame).GetMethod("UpdateGate",priv).Invoke(g,null);
   yield return Shot("CheckPoint");
   car.v=24;
   for(int i=0;i<200 && g.level==4;i++)yield return null;
   if(g.level!=5)errors++;
   Debug.Log("NW gate="+g.level+" x="+car.x+" z="+car.z);
   yield return Shot("GateClear");
   Debug.Log("NW FINISHED errors="+errors);Application.Quit(errors==0?0:1);
  }
 }
}

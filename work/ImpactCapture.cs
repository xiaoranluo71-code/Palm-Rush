#if PALM_PROBE
using UnityEngine;
using System.Collections;
using System.IO;
namespace PalmRush {
  public sealed class Probe:MonoBehaviour {
   [RuntimeInitializeOnLoadMethod(RuntimeInitializeLoadType.AfterSceneLoad)]
   static void Init(){
    Application.runInBackground=true;
    new GameObject("check").AddComponent<Probe>();
   }
   PalmGame g;
   Drive d;
   int segment=-1,frame;
   Camera cam;
   string path;
   void StartRun(float x,float z,float speed,bool truck){
     g.Act(x>12?"beach":"city");
     g.photo=true;g.running=true;d.truck=truck;d.x=x;d.z=z;d.v=speed;
     d.Tick(.0001f,0,true,false,false,false);
   }
   void LateUpdate(){
     if(segment<0)return;
     var car=new Vector3(d.x,Drive.Ground(d.x,d.z),-d.z);
     if(segment==1){
       var target=car+new Vector3(-.2f,.80f,3.35f);
       var eye=car+new Vector3(9.8f,3.1f,-2.72f+g.elapsed*2.05f);
       cam.transform.SetPositionAndRotation(eye,Quaternion.LookRotation(target-eye,Vector3.up));
       cam.fieldOfView=44;
     }
     if(segment==2){
       var target=car+new Vector3(-.2f,1.03f,3.1f);
       var eye=car+new Vector3(5.3f,3.52f,-6.7f);
       cam.transform.SetPositionAndRotation(eye,Quaternion.LookRotation(target-eye,Vector3.up));
       cam.fieldOfView=49;
     }
   }
   IEnumerator Roll(int take,int count){
     segment=take;
     for(int i=0;i<count;i++){
       yield return null;
       yield return new WaitForEndOfFrame();
       var tex=ScreenCapture.CaptureScreenshotAsTexture();
       File.WriteAllBytes(Path.Combine(path,frame.ToString("0000")+".jpg"),tex.EncodeToJPG(94));
       Destroy(tex);
       if(i%25==0){
        int n=0;float h=0,guest=0,gap=0;
        foreach(var b in Object.FindObjectsByType<Rigidbody>()){
          if(b.isKinematic)continue;
          var p=b.worldCenterOfMass;
          float height=p.y-Drive.Ground(p.x,-p.z);
          h=Mathf.Max(h,height);
          if(b.name=="Trunk")guest=Mathf.Max(guest,height);
          n++;
        }
        foreach(var j in Object.FindObjectsByType<CharacterJoint>()){
          gap=Mathf.Max(gap,Vector3.Distance(j.transform.TransformPoint(j.anchor),j.connectedBody.transform.TransformPoint(j.connectedAnchor)));
        }
        Debug.Log("CLIP "+frame+" position "+d.x+" "+d.z+" t "+g.elapsed+" active "+n+" high "+h+" guest "+guest+" jointGap "+gap);
       }
       frame++;
     }
   }
   IEnumerator Start(){
    yield return new WaitForSecondsRealtime(2.5f);
    path=System.Environment.GetEnvironmentVariable("PALM_SHOTS");
    g=Object.FindAnyObjectByType<PalmGame>();
    if(g==null||g.drive==null){Debug.Log("CHECK startup FAILED");Application.Quit();yield break;}
    cam=Camera.main;
    d=g.drive;
    d.impact+=(a,b,x,z,nx,nz,speed)=>Debug.Log("CONTACT "+frame+" "+a+" "+b+" at "+x+" "+z+" speed "+speed);
    Time.captureFramerate=52;
    StartRun(32.53f,220.15f,29.5f,true);
    yield return Roll(0,93);
    StartRun(-6.55f,228,32.5f,false);
    yield return Roll(1,111);
    StartRun(43.28f,214.05f,21,true);
    yield return Roll(2,114);
    StartRun(3.81f,202,26,true);
    var t=d.traffic[2];t.x=2.65f;t.z=182;t.yaw=Mathf.PI;
    t.VelocityX=0;t.VelocityZ=12;t.displaced=true;t.stop=2;t.active=2;
    yield return Roll(3,96);
    Debug.Log("PROBE COMPLETE "+frame);Application.Quit();
   }
  }
}
#endif

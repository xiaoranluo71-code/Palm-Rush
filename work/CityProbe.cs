#if PALM_PROBE
using UnityEngine;
using System.Collections;
using System.IO;
namespace PalmRush {
 public sealed class Probe:MonoBehaviour {
 [RuntimeInitializeOnLoadMethod(RuntimeInitializeLoadType.AfterSceneLoad)]static void Init(){Application.runInBackground=true;new GameObject("Test").AddComponent<Probe>();}
 PalmGame g;Drive d;string path;int n;
 void Update(){if(Time.realtimeSinceStartup>95)Application.Quit();}
 void Pose(float x,float z,float v,float yaw=0,bool truck=true){g.Act("city");g.photo=true;g.running=true;d.truck=truck;d.x=x;d.z=z;d.v=v;d.yaw=d.course=yaw;}
 void Save(string name){var t=ScreenCapture.CaptureScreenshotAsTexture();File.WriteAllBytes(Path.Combine(path,name+".jpg"),t.EncodeToJPG(94));Destroy(t);if(n%15==0 || !char.IsDigit(name[0]))Debug.Log("CHECK "+name+" pos "+d.x+" "+d.z+" speed "+d.v+" t "+g.elapsed+" state "+g.state+" camera "+Camera.main.transform.position);}
 IEnumerator Roll(int frames){for(int i=0;i<frames;i++){yield return null;yield return new WaitForEndOfFrame();Save(n.ToString("0000"));n++;}}
 IEnumerator Shot(string name,int delay){for(int i=0;i<delay;i++) yield return null;yield return new WaitForEndOfFrame();Save(name);}
 IEnumerator Start(){
  yield return new WaitForSecondsRealtime(2.5f);path=System.Environment.GetEnvironmentVariable("PALM_SHOTS");g=Object.FindAnyObjectByType<PalmGame>(); if(g==null||g.drive==null){Debug.Log("CHECK Failed");Application.Quit();yield break;}d=g.drive;
  Time.captureFramerate=30;
  Debug.Log("CHECK solids "+g.City.Count);
  Pose(-359,45,0,Mathf.PI*.5f);yield return Shot("EdgeWest",35);
  Pose(-180,-380,0);yield return Shot("EdgeNorth",10);
  Pose(-180,380,0,Mathf.PI);yield return Shot("EdgeSouth",35);
  Pose(-360,45,26,Mathf.PI*.5f);yield return Shot("Rail",39);
  Pose(0,120,22,Mathf.PI*.5f);yield return Shot("Solid",28);
  Pose(-45,135,0);g.photo=false;yield return Shot("Passage",8);
  g.Act("race");g.running=true;d.v=40;yield return Shot("Race",100);Debug.Log("CHECK gate "+g.level);
  Debug.Log("PROBE COMPLETE");Application.Quit();
 }
}}
#endif

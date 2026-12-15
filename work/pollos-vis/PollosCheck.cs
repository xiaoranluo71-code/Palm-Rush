using UnityEngine;
using System.Collections;
using System.IO;
using System.Reflection;

namespace PalmRush
{
    public sealed class PollosCheck:MonoBehaviour
    {
        const BindingFlags priv=BindingFlags.Instance|BindingFlags.NonPublic;
        const float South=Mathf.PI;
        PalmGame g; Drive d; Camera cam;
        string folder;
        Vector3 eye,aim; float fov;
        int errors;
        [RuntimeInitializeOnLoadMethod(RuntimeInitializeLoadType.AfterSceneLoad)]
        static void Boot(){
            Application.runInBackground=true;
            AudioListener.volume=0;
            new GameObject("Pollos QA").AddComponent<PollosCheck>();
        }
        void Update(){
            if(Time.realtimeSinceStartup>155){Debug.LogError("CHECK TIMEOUT");Application.Quit(2);}
        }
        void Pose(float x,float z,float yaw=South,int view=0,bool hud=false){
            fov=0;g.paint=2;g.view=view;d.truck=false;g.Act("city");
            g.photo=!hud;g.running=true;
            d.x=x;d.z=z;d.ResetMotion(yaw);
            typeof(PalmGame).GetField("camHeading",priv).SetValue(g,yaw);
            typeof(PalmGame).GetField("toastTime",priv).SetValue(g,.001f);
        }
        void Look(float x,float height,float z,float tx,float th,float tz,float degrees){
            eye=new Vector3(x,height,-z);aim=new Vector3(tx,th,-tz);fov=degrees;
        }
        void LateUpdate(){
            if(fov<=0f||!cam)return;
            cam.transform.SetPositionAndRotation(eye,Quaternion.LookRotation(aim-eye,Vector3.up));cam.fieldOfView=fov;
        }
        IEnumerator Shot(string name){
            for(int i=0;i<5;i++)yield return null;
            yield return new WaitForEndOfFrame();
            var image=ScreenCapture.CaptureScreenshotAsTexture();
            File.WriteAllBytes(Path.Combine(folder,name+".jpg"),image.EncodeToJPG(96));
            Destroy(image);
            Debug.Log($"CHECK {name} x={d.x} z={d.z} state={g.state} camera={cam.transform.position} fov={cam.fieldOfView}");
        }
        void TestLane(WorldData data, float x, bool wall){
            var car=new Drive(data.obstacles,data.parked,data.city);
            car.truck=false;car.x=x;car.z=wall?175f:185f;car.ResetMotion(South);
            car.v=10;
            bool touched=false;float furthest=car.z;
            for(int i=0;i<600;i++){
                car.Tick(.01f,0,car.v<10,false,false,false);
                touched|=car.hit;
                furthest=Mathf.Max(furthest,car.z);
                if(car.z>=211||touched)break;
            }
            bool pass=wall?touched&&furthest>194&&furthest<197&&car.v<.5f:!touched&&furthest>=211;
            Debug.Log($"CHECK {(pass?"PASS":"FAIL")} {(wall?"frontage":"lane")} x={x} z={furthest} v={car.v} collision={touched}");
            if(!pass)errors++;
        }

        IEnumerator Film(){
            g.muted=false; g.radio=true;
            Pose(-793.43f,181.13f,South-.73f);
            Time.captureFramerate=30;
            yield return null;
            if(!AudioRenderer.Start()){ Debug.LogWarning("Audio playback capture unavailable"); yield break; }
            File.WriteAllText(Path.Combine(folder,"rate.txt"),AudioSettings.outputSampleRate.ToString());
            var output=new BinaryWriter(File.Create(Path.Combine(folder,"game.pcm")));
            const int frames=360;
            AudioListener.volume=1;
            for(int i=0;i<frames;i++){
                if(i<90){
                    float t=i/90f;
                    Look(-792f-3.2f*t,4.79f-t*.98f,166.5f+2.22f*t,-788.6f-5.35f*t,1.763f+.28f*t,196.84f,58.1f-.34f*t);
                }else if(i<162){
                    if(i==90) Pose(-796f,179.8f,South*.56f);
                    float t=(i-90)/72f;
                    Look(-786.15f-5.44f*t,3.7f-.46f*t,176.3f+.13f*t,-805f-.9f*t,2.6f,193.5f+2.69f*t,49.5f-5.6f*t);
                }else if(i<279){
                    if(i==162) {Pose(-804.8f,165.69f);cam.fieldOfView=54;}
                    d.v=10.5f*Mathf.Clamp01((267-i)/57f);
                }else{
                    float t=(i-279)/80f;
                    Look(-795.7f-5.61f*t,2.32f+.43f*t,180.3f,-804.7f,2.646f,196.42f,43.8f+1.35f*t);
                }
                yield return null; yield return new WaitForEndOfFrame();
                int size=AudioRenderer.GetSampleCountForCaptureFrame();
                if(size>0){
                    var samples=new Unity.Collections.NativeArray<float>(size*2,Unity.Collections.Allocator.Temp);
                    AudioRenderer.Render(samples);
                    for(int k=0;k<samples.Length;k++){
                        float pos=i+(float)k/samples.Length;
                        float fade=Mathf.Clamp01(Mathf.Min(pos*.095f,(frames-pos)*.078f));
                        output.Write((short)(Mathf.Clamp(samples[k]*fade*1.43f,-1,1)*32767));
                    }
                    samples.Dispose();
                }
                var tex=ScreenCapture.CaptureScreenshotAsTexture();
                File.WriteAllBytes(Path.Combine(folder,i.ToString("0000")+".jpg"),tex.EncodeToJPG(94));
                Destroy(tex);
                if(i%60==0 || i==frames-1)Debug.Log("FILM "+i+" "+d.x+" z="+d.z+" speed="+d.v);
            }
            output.Close();AudioListener.volume=0;AudioRenderer.Stop();Time.captureFramerate=0;
        }
        IEnumerator Start(){
            yield return new WaitForSecondsRealtime(1.2f);
            folder=System.Environment.GetEnvironmentVariable("PALM_SHOTS");
            if(string.IsNullOrEmpty(folder)){Debug.LogError("CHECK missing PALM_SHOTS");Application.Quit(2);yield break;}
            Directory.CreateDirectory(folder);
            g=Object.FindAnyObjectByType<PalmGame>();d=g.drive;cam=Camera.main;
            var world=(CoastWorld)typeof(PalmGame).GetField("world",priv).GetValue(g);
            TestLane(world.data,-804.8f,true);
            TestLane(world.data,-792.5f,false);
            TestLane(world.data,-817.4f,false);
            Pose(-803,174.45f,South,0,true);yield return null;yield return null;
            typeof(PalmGame).GetField("toastTime",priv).SetValue(g,.001f);yield return Shot("JunctionHUD");
            Pose(-804.8f,187.4f);yield return Shot("Front");
            Pose(-803.1f,178.5f,South,1);yield return Shot("Driver");
            Pose(-788,179.1f,South-.17f);yield return Shot("Reference");
            Pose(-791.2f,179,South-.17f,2);yield return Shot("BothChase");
            Pose(-789.5f,180.3f,South-.53f);
            Look(-786.5f,3.73f,171.7f,-790.73f,2.24f,197.8f,66);yield return Shot("Both");
            Look(-788.5f,4.8f,167.55f,-790f,1.89f,197,58.5f);yield return Shot("BothWide");
            Pose(-793.43f,181.13f,South-.73f);
            Look(-793.2f,4.68f,169.7f,-790.07f,1.884f,196.74f,61);yield return Shot("Pair");
            Look(-793.3f,4.2f,166.8f,-789.87f,1.72f,197,57.4f);yield return Shot("WidePair");
            Look(-794f,4.29f,164.8f,-792.43f,1.34f,196.64f,59.65f);yield return Shot("All");
            Pose(-800.8f,185.5f,South-.44f);
            Look(-793.2f,3.16f,178.6f,-804.1f,2.57f,197.1f,40.5f);yield return Shot("Hero");
            Look(-805.1f,1.78f,181.8f,-804.8f,2.96f,198,42);yield return Shot("Entrance");
            Look(-805.1f,2.05f,186.3f,-804.8f,3.08f,198,58.5f);yield return Shot("Facade");
            Pose(-796f,179.8f,South*.56f);
            Look(-786.15f,3.7f,176.3f,-805f,2.6f,193.5f,49.5f);yield return Shot("Approach");
            Pose(-817.4f,190.7f);
            Look(-827.5f,4.45f,178.55f,-806.55f,2.12f,198.75f,47);yield return Shot("RoadSign");
            Look(-824.5f,3.1f,191.9f,-813.8f,1.94f,202.71f,51);yield return Shot("Window");
            Look(-810.9f,37,172.4f,-802.5f,.4f,198.7f,47);yield return Shot("Lot");
            yield return Film();
            Debug.Log("CHECK POLLOS FINISHED errors="+errors);Application.Quit(errors==0?0:1);
        }
    }
}

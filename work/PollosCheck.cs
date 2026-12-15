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
            if(Time.realtimeSinceStartup>60){Debug.LogError("CHECK TIMEOUT");Application.Quit(2);}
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
            Pose(-803,174.45f,South,0,true);yield return Shot("JunctionHUD");
            Pose(-804.8f,187.4f);yield return Shot("Front");
            Pose(-803.1f,178.5f,South,1);yield return Shot("Driver");
            Pose(-788,179.1f,South-.17f);yield return Shot("Reference");
            Pose(-791.2f,179,South-.17f,2);yield return Shot("BothChase");
            Pose(-789.5f,180.3f,South-.53f);
            Look(-786.5f,3.73f,171.7f,-790.73f,2.24f,197.8f,66);yield return Shot("Both");
            Look(-788.5f,4.8f,167.55f,-790f,1.89f,197,58.5f);yield return Shot("BothWide");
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
            Debug.Log("CHECK POLLOS FINISHED errors="+errors);Application.Quit(errors==0?0:1);
        }
    }
}

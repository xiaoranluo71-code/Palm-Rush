using UnityEngine;
using UnityEngine.Rendering;
using System.Collections.Generic;

namespace PalmRush
{
    // One continuous simulation serves both free-roam spawns and the time trial.
    public sealed class PalmGame : MonoBehaviour
    {
        public Drive drive {get;private set;}
        public string state {get;private set;}="menu";
        public string mode {get;private set;}="menu";
        public string toast {get;private set;}="";
        public bool beach=true,muted,radio=true,photo,running;
        public int StationIndex {get;private set;}
        RadioStation Station => RadioStation.Presets[StationIndex];
        public string StationName => Station.name;
        public string TrackTitle => Station.title;
        public string TrackArtist => Station.artist;
        public string TrackLabel => Station.label;
        public float TrackProgress => sound.SongProgress(StationIndex);
        public int paint,view,level,maxSpeed;
        public float elapsed,best,flash;
        public Vector2[] gates,gems;
        public bool[] taken;
        public readonly Color[] palette={RGB(0xf3f3ef),RGB(0x254257),RGB(0xe3ab3f),RGB(0xc73630),RGB(0x537668)};
        static Color RGB(int c)=>new Color32((byte)(c>>16),(byte)(c>>8),(byte)c,255);
        const float Rad=Mathf.Rad2Deg;
        const string Pref="PalmRush.Unity.";
        Camera cam,rear;
        CoastWorld world;
        CityRail perimeter;
        public List<Obstacle> City => world.data.city;
        public Vector2[] CountryRoad => world.data.countryRoad;
        public int CountryLoop => world.data.countryLoop;
        public Vector2[] MountainRoad => world.data.mountainRoad;
        public Vector3[] MountainRiver => world.data.mountainRiver;
        public int MountainFork => world.data.mountainFork;
        bool enteredVillage,enteredPass,reachedSpring;
        internal static bool Tablet => Application.platform==RuntimePlatform.WebGLPlayer || Application.platform==RuntimePlatform.IPhonePlayer;
        internal readonly PalmTouch touch=new PalmTouch();
        CoastHud hud;
        BeachFX effects;
        CoastAudio sound;
        BeachPhysics beachPhysics;
        ImpactFX impacts;
        CarDamage pickupDamage,coupeDamage;
        CarDamage[] damage;
        bool contactSound;
        float shockPitch,shockRoll;
        Vector3 recoil;
        Transform[] ai,stones,crystals;
        Transform gate,badge;
        Material badgeArt;
        string beforeGuide;
        float clock,toastTime,camHeading,angle,vertical,wheelSpin,lean,tilt,lastMirror;
        bool dragging;
        Vector2 dragFrom,dragInitial;
        readonly string[] wheels={"FrontLeft","FrontRight","RearLeft","RearRight"};
        static float Ease(float current,float target,float amount)=>Mathf.Lerp(current,target,1-Mathf.Exp(-amount));
        static float Diff(float a,float b)=>Mathf.Atan2(Mathf.Sin(a-b),Mathf.Cos(a-b));
        static float Distance(float x,float z,Vector2 b)=>Mathf.Sqrt((x-b.x)*(x-b.x)+(z-b.y)*(z-b.y));
        void Awake()
        {
            if(Tablet){
                Input.multiTouchEnabled=true;
                Input.simulateMouseWithTouches=false;
            }
            Application.targetFrameRate=Application.platform==RuntimePlatform.IPhonePlayer?30:60;
            QualitySettings.vSyncCount=Tablet?0:1;
            QualitySettings.antiAliasing=Tablet?0:4;
            QualitySettings.shadows=Tablet?ShadowQuality.Disable:ShadowQuality.All;
            QualitySettings.shadowResolution=ShadowResolution.High;
            QualitySettings.shadowDistance=89;
            QualitySettings.shadowCascades=2;
            QualitySettings.anisotropicFiltering=AnisotropicFiltering.Enable;
            cam=CoastWorld.Child(transform,"Driver camera").gameObject.AddComponent<Camera>();
            cam.tag="MainCamera";cam.gameObject.AddComponent<AudioListener>();
            cam.nearClipPlane=.18f;cam.farClipPlane=1920;cam.clearFlags=CameraClearFlags.Skybox;
            cam.allowHDR=false;cam.renderingPath=RenderingPath.Forward;
            sound=CoastWorld.Child(cam.transform,"Engine and radio").gameObject.AddComponent<CoastAudio>();
            var sun=CoastWorld.Child(transform,"Sun").gameObject.AddComponent<Light>();
            sun.type=LightType.Directional;
            sun.transform.rotation=Quaternion.LookRotation(new Vector3(-55,-67,42));
            sun.color=RGB(0xfff2dd);sun.intensity=1.12f;
            sun.shadows=Tablet?LightShadows.None:LightShadows.Soft;sun.shadowBias=.045f;sun.shadowNormalBias=.25f;
            RenderSettings.sun=sun;
#if UNITY_WEBGL && !UNITY_EDITOR
            float[] distances=new float[32];
            distances[CoastWorld.BeachLayer]=125;
            distances[CoastWorld.DetailLayer]=285;
            cam.layerCullDistances=distances;
            cam.layerCullSpherical=true;
            distances[CoastWorld.BeachLayer]=43;
            distances[CoastWorld.DetailLayer]=70;
            sun.layerShadowCullDistances=distances;
            SetTabletQuality(PalmHighQuality());
#endif
            RenderSettings.ambientMode=AmbientMode.Flat;
            RenderSettings.ambientLight=new Color(.65f,.69f,.75f);
            world=new CoastWorld(transform);
            var xs=System.Array.ConvertAll(CountryRoad,p=>p.x);
            var zs=System.Array.ConvertAll(CountryRoad,p=>p.y);
            Drive.SetCountryRoad(xs,zs,CountryLoop);
            var highland=Resources.Load<TextAsset>("Highland");
            Drive.SetMountainRoad(System.Array.ConvertAll(MountainRoad,p=>p.x),System.Array.ConvertAll(MountainRoad,p=>p.y),
                world.data.mountainAltitudes,highland.bytes);
            Resources.UnloadAsset(highland);
            rear=CoastWorld.Child(transform,"Rear-view camera").gameObject.AddComponent<Camera>();
            rear.enabled=false;rear.cullingMask=~((1<<8)|(1<<9));rear.allowHDR=false;
            rear.targetTexture=world.mirrors;rear.aspect=4;rear.fieldOfView=30;rear.farClipPlane=1200;
            rear.nearClipPlane=.26f;rear.clearFlags=CameraClearFlags.Skybox;
#if UNITY_WEBGL && !UNITY_EDITOR
            rear.farClipPlane=210;
            rear.cullingMask &= ~(1<<CoastWorld.BeachLayer);
#endif
            perimeter=new CityRail(transform,world);
            drive=new Drive(world.data.obstacles,world.data.parked,City);
            gems=world.data.gems;gates=world.data.gates;taken=new bool[gems.Length];
            paint=Mathf.Clamp(PlayerPrefs.GetInt(Pref+"paint"),0,palette.Length-1);
            best=PlayerPrefs.GetFloat(Pref+"best");radio=PlayerPrefs.GetInt(Pref+"radio",1)==1;muted=PlayerPrefs.GetInt(Pref+"mute")==1;
            StationIndex=0; // Start each session on WAVE, even if a previous build saved another preset.
            world.TuneDisplay(StationIndex);
            drive.truck=PlayerPrefs.GetInt(Pref+"truck",1)==1;
            effects=new BeachFX(transform);hud=new CoastHud();
            var pool=CoastWorld.Child(transform,"Boulevard traffic");
            ai=new Transform[drive.traffic.Count];
            damage=new CarDamage[ai.Length];
            int parkedIndex=0;
            for(int i=0;i<ai.Length;i++)
            {
                if(drive.traffic[i].parked){
                    int source=world.data.parkingModels[parkedIndex];
                    var parked=world.Get("Parked"+source);
                    ai[i]=source==parkedIndex?parked:Instantiate(parked,pool);
                    parkedIndex++;
                }else ai[i]=Instantiate(world.Get("Traffic"+i%9),pool);
                damage[i]=new CarDamage(ai[i]);
            }
            pickupDamage=new CarDamage(world.Get("Pickup"));coupeDamage=new CarDamage(world.Get("Coupe"));
            impacts=new ImpactFX(transform);
            beachPhysics=new BeachPhysics(world,BeachImpact);
            drive.impact=VehicleImpact;
            var gemsRoot=CoastWorld.Child(transform,"Collectibles");
            stones=new Transform[gems.Length];crystals=new Transform[gems.Length];
            for(int j=0;j<gems.Length;j++)
            {
                var p=gems[j];stones[j]=Instantiate(world.Get("Gem"),gemsRoot);
                stones[j].localPosition=new Vector3(p.x,Drive.Ground(p.x,p.y),-p.y);
                crystals[j]=stones[j].Find("Stone");
            }
            gate=world.Get("Gate");
            badge=GameObject.CreatePrimitive(PrimitiveType.Quad).transform;
            badge.SetParent(gate,false);badge.name="Next turn";badge.gameObject.layer=9;
            Destroy(badge.GetComponent<Collider>());
            var r=badge.GetComponent<MeshRenderer>();
            r.shadowCastingMode=ShadowCastingMode.Off;
            badgeArt=world.Create("Coast");CoastWorld.Transparent(badgeArt);
            badgeArt.SetFloat("_Unlit",1);r.sharedMaterial=badgeArt;
            Begin("menu",true);
        }
        void OnDestroy()
        {
            if(rear)rear.targetTexture=null;
            if(drive!=null)drive.impact=null;
            pickupDamage?.Dispose();coupeDamage?.Dispose();
            if(damage!=null)foreach(var part in damage)part?.Dispose();
            impacts?.Dispose();beachPhysics?.Dispose();
            perimeter?.Dispose();hud?.Dispose();effects?.Dispose();world?.Dispose();
        }
#if UNITY_WEBGL && !UNITY_EDITOR
        [System.Runtime.InteropServices.DllImport("__Internal")]
        static extern void PalmFirstFrame();
        [System.Runtime.InteropServices.DllImport("__Internal")]
        static extern int PalmHighQuality();
        [System.Runtime.InteropServices.DllImport("__Internal")]
        static extern void PalmOverlay(int layout);
        [System.Runtime.InteropServices.DllImport("__Internal")]
        static extern void PalmFrameRate(float fps);
        float sampleTime;
        int sampleFrames;
        int lastLayout=-1;
        bool sentFrame;
        [UnityEngine.Scripting.Preserve]
        public void SetTabletQuality(int enabledHD)
        {
            bool hd=enabledHD!=0;
            var sun=RenderSettings.sun;
            // A single near shadow map keeps contact detail without drawing
            // distant city blocks for a second cascade on a tablet.
            QualitySettings.shadowCascades=1;
            QualitySettings.shadowDistance=40f;
            QualitySettings.shadowResolution=ShadowResolution.Medium;
            QualitySettings.shadows=hd?ShadowQuality.HardOnly:ShadowQuality.Disable;
            sun.shadowCustomResolution=1024;
            sun.shadowStrength=.78f;
            sun.shadows=hd?LightShadows.Hard:LightShadows.None;
        }
        // Browser or multitasking viewports can cover the canvas without losing focus.
        [UnityEngine.Scripting.Preserve]
        public void SuspendTablet()
        {
            touch.Reset();
            if(state=="tour") EndTour();
            if(state=="drive") Act("pause");
        }
#endif
        void OnGUI()
        {
            if(state!="tour")hud?.Draw(this);
#if UNITY_WEBGL && !UNITY_EDITOR
            int layout=(state=="menu" || state=="pause") ? 2 :
                (state=="tour" || (state=="drive" && photo)) ? 0 : 1;
            if(lastLayout!=layout) { lastLayout=layout; PalmOverlay(layout); }
            if(!sentFrame && hud!=null && Event.current.type==EventType.Repaint){
                sentFrame=true;
                PalmFirstFrame();
            }
#endif
        }
        void OnApplicationFocus(bool focus){if(!focus)touch.Reset();if(!focus&&state=="tour")EndTour();if(!focus&&state=="drive")Act("pause");}
        void Save()
        {
            PlayerPrefs.SetFloat(Pref+"best",best);
            PlayerPrefs.SetInt(Pref+"truck",drive.truck?1:0);
            PlayerPrefs.SetInt(Pref+"mute",muted?1:0);
            PlayerPrefs.SetInt(Pref+"radio",radio?1:0);
            PlayerPrefs.SetInt(Pref+"paint",paint);
            PlayerPrefs.Save();
        }
        void Notify(string text,float duration=1.4f){toast=text;toastTime=duration;}
        void Center(){dragging=false;angle=vertical=0;lastMirror=-2;}
        void Begin(string gameMode,bool bySea)
        {
            mode=gameMode;state=mode=="menu"?"menu":"drive";
            beach=bySea;level=maxSpeed=0;elapsed=flash=camHeading=lean=tilt=wheelSpin=0;
            toast="";running=photo=enteredVillage=enteredPass=reachedSpring=false;Center();effects.Reset();
            drive.Reset(mode=="free"&&beach);
            pickupDamage.Reset();coupeDamage.Reset();
            foreach(var part in damage)part.Reset();
            recoil=Vector3.zero;shockPitch=shockRoll=0;
            beachPhysics.Reset();impacts.Reset();
            System.Array.Clear(taken,0,taken.Length);
            world.Paint(palette[paint]);
            if(state=="drive"){
                if(Tablet)Notify(mode=="race"?"按加速出发  ·  150 秒限时挑战":beach?"按加速沿海岸驾驶  ·  向左可进城":"第一个路口左转直行去棕榈村  ·  右转去海滩",4);
                else Notify(mode=="race"?"按 W 出发  ·  150 秒限时挑战":beach?"按 W 沿海岸驾驶  ·  向左可进城":"第一个路口左转直行去棕榈村  ·  右转去海滩",4);
                sound.Cue("start");
            }
            cam.fieldOfView=view==1?63:view==2?62:54;
            UpdateGate();Present(0);
        }
        void UpdateGate()
        {
            bool show=mode=="race"&&level<gates.Length&&state=="drive"&&!photo;
            gate.gameObject.SetActive(show);
            if(!show)return;
            var p=gates[level];gate.position=new Vector3(p.x,0,-p.y);
            var dir=CoastHud.NextTurn(this);
            badgeArt.mainTexture=world.ArtTexture("Sign"+(dir=="back"?"straight":dir));
        }
        public void Act(string action)
        {
            if(action.StartsWith("paint") && int.TryParse(action.Substring(5),out int color)){
                paint=Mathf.Clamp(color,0,palette.Length-1);world.Paint(palette[paint]);sound.Cue("select");Save();return;
            }
            switch(action)
            {
                case "tour":
                    if(mode=="free"&&state=="pause")state="drive";
                    StartTour();return;
                case "recover":
                    if(state!="drive")return;
                    if(mode=="race")drive.Recover(float.NaN);
                    drive.Recover(CoastHud.RouteYaw(this));camHeading=drive.yaw;Center();Notify("已回到道路");return;
                case "mountain":
                    if(state=="menu")Begin("free",false);
                    if(mode!="free")return;
                    var foot=MountainRoad[7];
                    state="drive";beach=photo=false;enteredVillage=true;enteredPass=reachedSpring=false;
                    drive.x=foot.x; drive.z=foot.y;drive.ResetMotion(0);
                    camHeading=lean=tilt=shockPitch=shockRoll=0;recoil=Vector3.zero;
                    Center();UpdateGate();Present(0);
                    Notify(Tablet?"翡翠岭  ·  沿山路前往翡翠泉":"翡翠岭  ·  沿山路前往翡翠泉  ·  G 俯瞰河谷",3.7f);break;
                case "menu": Begin("menu",true);return;
                case "race": Begin("race",false);return;
                case "beach":case "city":Begin("free",action=="beach");return;
                case "restart":Begin(mode,beach);return;
                case "model":
                    drive.truck=!drive.truck;Center();Save();
                    if(state=="drive")Notify(drive.truck?"越野皮卡":"双门跑车");break;
                case "camera":
                    view=(view+1)%3;Center();cam.fieldOfView=view==1?63:view==2?62:54;
                    Notify(view==1?"第一视角 · 驾驶座":view==2?"远景视角":"追车视角",1);break;
                case "pause":state="pause";photo=false;Center();break;
                case "map":state=state=="map"?"drive":"map";photo=false;Center();break;
                case "guide":beforeGuide=state=="drive"?"pause":state;state="guide";photo=false;Center();break;
                case "back":
                    if(state=="guide")state=beforeGuide;
                    else if(state=="fail"||state=="win"){Begin("menu",true);return;}
                    else state="drive";break;
                case "resume":state="drive";break;
                case "station": Tune((StationIndex+1)%RadioStation.Presets.Length);return;
                case "radio":
                    radio=!radio;Save();Notify(radio?StationName+"   ·   "+TrackLabel:"电台已关闭");break;
                case "sound":muted=!muted;Save();break;
                case "fullscreen":Screen.fullScreen=!Screen.fullScreen;break;
                default:return;
            }
            sound.Cue("select");UpdateGate();
        }
        static bool Press(KeyCode k)=>Input.GetKeyDown(k);
        static bool Held(KeyCode k)=>Input.GetKey(k);
        void Tune(int index)
        {
            if((uint)index>=RadioStation.Presets.Length)return;
            StationIndex=index;
            bool wasOff=!radio;
            radio=true;
            world.TuneDisplay(index);
            if(wasOff)Save();
            Notify(StationName+"   ·   "+TrackLabel,2);
            sound.Cue("select");
        }
        void RadioKeys()
        {
            if(Press(KeyCode.N))Act("sound");
            if(Press(KeyCode.V))Act("radio");
            if(Press(KeyCode.Alpha1)||Press(KeyCode.Keypad1))Tune(0);
            else if(Press(KeyCode.Alpha2)||Press(KeyCode.Keypad2))Tune(1);
            else if(Press(KeyCode.Alpha3)||Press(KeyCode.Keypad3))Tune(2);
            else if(Press(KeyCode.X))Act("station");
        }
        void Keys()
        {
            if(Application.platform!=RuntimePlatform.WebGLPlayer && Press(KeyCode.F))Act("fullscreen");
            if(Press(KeyCode.Escape)||Press(KeyCode.P)){
                if(state=="drive")Act("pause");
                else if(state!="menu")Act("back");
                else if(Press(KeyCode.Escape))Application.Quit();
                return;
            }
            if(Press(KeyCode.H)&&state!="win"&&state!="fail") {Act(state=="guide"?"back":"guide");return;}
            if(Press(KeyCode.M)&&(state=="drive"||state=="map")){Act("map");return;}
            if(Press(KeyCode.B)&&(state=="menu"||((state=="drive"||state=="map")&&mode=="free"))){Act("mountain");return;}
            if(Press(KeyCode.T)&&(state=="menu"||state=="drive"))Act("model");
            if(state=="menu")
            {
                if(Press(KeyCode.Return)||Press(KeyCode.Space))Act("beach");
                else if(Press(KeyCode.LeftArrow))Act("paint"+(paint+4)%5);
                else if(Press(KeyCode.RightArrow))Act("paint"+(paint+1)%5);
            }
            else if(state=="drive"){
                if(Press(KeyCode.C))Act("camera");
                if(Press(KeyCode.J)){photo=!photo;UpdateGate();}
                if(Press(KeyCode.R))Act("recover");
            }else if(Press(KeyCode.Return))Act(state=="win"||state=="fail"?"race":"back");
        }
        void Finish(bool win){
            state=win?"win":"fail";photo=false;Center();UpdateGate();
            if(win&&(best==0||elapsed<best)){best=elapsed;Save();}
            sound.Cue(win?"win":"fail");
        }
        void EmitImpact(int kind,Vector3 point,Vector3 direction,float speed)
        {
            float distance=Vector3.Distance(point,cam.transform.position);
            if(distance>95)return;
            impacts.Burst(kind,point,direction,speed);
            float pan=Vector3.Dot((point-cam.transform.position).normalized,cam.transform.right);
            sound.Impact(kind,speed*Mathf.Clamp01(17f/Mathf.Max(1,distance)),pan);
        }
        void BeachImpact(int kind,Vector3 point,Vector3 direction,float speed)
        {
            if(speed>1.1f)EmitImpact(kind,point,direction,speed);
        }
        void Strike(int id,Vector3 point,Vector3 normal,float speed)
        {
            var body=id<0?world.Get(drive.truck?"Pickup":"Coupe"):ai[id];
            var t=id<0?null:drive.traffic[id];
            var position=Place(t==null?drive.x:t.x,t==null?drive.z:t.z,t==null?drive.yaw:t.yaw,out Quaternion q);
            body.SetPositionAndRotation(position,q);
            var panels=id<0?(drive.truck?pickupDamage:coupeDamage):damage[id];
            panels.Strike(point,normal,speed);
        }
        void VehicleImpact(int a,int b,float x,float z,float nx,float nz,float speed)
        {
            var p=new Vector3(x,Drive.Ground(x,z)+.64f,-z);
            var n=new Vector3(nx,0,-nz);
            Strike(a,p,n,speed);Strike(b,p,-n,speed);
            EmitImpact(0,p,n,speed);
            if(a>=0)return;
            contactSound=true;
            float intensity=Mathf.Clamp01((speed-1.2f)/28);
            var local=Quaternion.Euler(0,Rad*drive.yaw,0)*n;
            recoil=local*.109f*intensity;
            shockRoll=3.7f*intensity*local.x;shockPitch=3.15f*intensity*local.z;
            flash=Mathf.Max(flash,.28f*intensity);
        }
        void Step(float dt)
        {
            bool gas=Held(KeyCode.W)||Held(KeyCode.UpArrow),reverse=Held(KeyCode.S)||Held(KeyCode.DownArrow);
            float steer=(Held(KeyCode.A)||Held(KeyCode.LeftArrow)?1:0)-(Held(KeyCode.D)||Held(KeyCode.RightArrow)?1:0);
            bool hand=Held(KeyCode.Space),nitro=Held(KeyCode.LeftShift)||Held(KeyCode.RightShift);
            if(Tablet){
                if(touch.Steering!=0)steer=touch.Steering;
                gas|=touch.Gas; reverse|=touch.Brake; hand|=touch.Drift; nitro|=touch.Nitro;
            }
            if(!running&&(gas||reverse)){running=true;toast="";}
            int steps=Mathf.Max(1,Mathf.CeilToInt(dt*100));
            for(int k=0;k<steps&&state=="drive";k++)
            {
                float h=dt/steps;
                if(running)elapsed+=h;
                bool wasBoost=drive.boost;
                contactSound=false;
                drive.Tick(h,steer,gas,reverse,hand,nitro);
                beachPhysics.Tick(drive,h);
                if(drive.edge)Notify("已到海滩尽头，请掉头");
                if(drive.hit&&!contactSound){sound.Cue("crash");flash=.63f;}
                if(!wasBoost&&drive.boost){sound.Cue("boost");flash=.39f;}
                maxSpeed=Mathf.Max(maxSpeed,Mathf.RoundToInt(Mathf.Abs(drive.v)*3.6f));
                if(mode=="race"){
                    if(Distance(drive.x,drive.z,gates[level])<10.74f){
                        level++;drive.fuel=Mathf.Min(1,drive.fuel+.23f);
                        if(level==gates.Length){Finish(true);break;}
                        sound.Cue("gate");flash=.45f;Notify("检查点  "+level.ToString("00")+" / 12  ·  氮气补充",1.15f);UpdateGate();
                    }
                    if(elapsed>=150)Finish(false);
                }else for(int i=0;i<gems.Length;i++){
                    if(taken[i]||Distance(drive.x,drive.z,gems[i])>=4.9f)continue;
                    taken[i]=true;level++;drive.fuel=1;flash=.53f;
                    sound.Cue(level==gems.Length?"win":"pickup");
                    Notify(level==gems.Length?"钻石已全部收集！继续自由驾驶":"钻石  "+level.ToString("00")+" / "+gems.Length+"  ·  氮气已充满",2);
                }
            }
            if(mode=="free"&&!enteredVillage&&drive.x< -773){
                enteredVillage=true;
                Notify("棕榈村  ·  沿环路探索果园与农舍",2.5f);
            }
            if(mode=="free"&&drive.x< -383){
                if(!enteredPass&&drive.z< -163){
                    enteredPass=true;Notify("翡翠岭  ·  连续急弯，注意减速",2.4f);
                }
                if(!reachedSpring&&Distance(drive.x,drive.z,MountainRoad[MountainRoad.Length-1])<18){
                    reachedSpring=true;Notify(Tablet?"翡翠泉  ·  海拔 228 米":"翡翠泉  ·  海拔 228 米  ·  G 俯瞰河谷",4);
                }
            }
            beachPhysics.Shadows();
            effects.Step(drive,dt);
            impacts.Step(dt,cam);
        }
        // All views use the playable terrain and animated river. Keep the simulation
        // still during the flyover, then restore the exact driving camera and speed.
        float tourTime,tourFov;
        int tourMask;
        const float ShotDuration=3.6f;
        void StartTour()
        {
            if(mode!="free"||state!="drive")return;
            tourTime=0;tourMask=cam.cullingMask;tourFov=cam.fieldOfView;
            state="tour";cam.cullingMask=tourMask&~((1<<8)|(1<<9));
            RiverView();
        }
        void EndTour()
        {
            state="drive";cam.cullingMask=tourMask;cam.fieldOfView=tourFov;
            toast="";toastTime=0;Present(0);
        }
        void RiverView()
        {
            float progress=tourTime/ShotDuration;
            float s=progress-Mathf.Floor(progress);
            Vector3 a,b,target;
            float fov=54;
            switch((int)progress){
                case 0:
                    a=new Vector3(-850,245,1073);b=new Vector3(-831,272,1106);
                    target=new Vector3(-795,227,1036);break;
                case 1:
                    a=new Vector3(-814,242,851);b=new Vector3(-766,225,839);
                    target=new Vector3(-772,198,932);break;
                case 2:
                    a=new Vector3(-864,184,559);b=new Vector3(-788,164,538);
                    target=new Vector3(-744,111,665);break;
                case 3:
                    a=new Vector3(-812,69,292);b=new Vector3(-773,49,316);
                    target=new Vector3(-765,31,391);fov=48;break;
                default:
                    a=new Vector3(-562,78,-342);b=new Vector3(-624,60,-288);
                    target=new Vector3(-694,15,-54);fov=52;break;
            }
            Vector3 eye=Vector3.Lerp(a,b,s);
            world.StreamGrove(eye.x,-eye.z);
            cam.transform.SetPositionAndRotation(eye,Quaternion.LookRotation(target-eye,Vector3.up));
            cam.fieldOfView=fov;
            sound.SetMix(muted,radio,true,0,0,false,false,target.x,Drive.Coast(-target.z),-target.z,StationIndex);
        }
        void Update()
        {
            if(hud==null)return;
            float dt=Mathf.Min(.1f,Time.deltaTime);
#if UNITY_WEBGL && !UNITY_EDITOR
            // Measure sustained driving only. Ignore suspension and loading stalls.
            if(state!="drive" || Time.unscaledDeltaTime>.25f){
                sampleFrames=0;sampleTime=0;
            }else{
                sampleTime+=Time.unscaledDeltaTime;
                sampleFrames++;
                if(sampleTime>=2f){
                    PalmFrameRate(sampleFrames/sampleTime);
                    sampleTime=0;sampleFrames=0;
                }
            }
#endif
            RadioKeys();
            if(state=="tour"){
                tourTime+=dt;
                if(tourTime>=ShotDuration*5||(Tablet&&(Input.touchCount>0||Input.GetMouseButtonDown(0)))||Press(KeyCode.G)||Press(KeyCode.Escape)||Press(KeyCode.Space))EndTour();
                else RiverView();
                return;
            }
            if(state=="drive"&&mode=="free"&&Press(KeyCode.G)){StartTour();return;}
            if(Tablet){
                var action=touch.Poll(state);
                if(action!=null)Act(action);
                if(state=="tour"){touch.Reset();return;}
            }
            Keys();
            if(state=="drive"||state=="menu"){
                clock+=dt;
                if((toastTime-=dt)<=0)toast="";
                flash=Mathf.Max(0,flash-dt*1.87f);
                if(state=="drive"){Look(dt);Step(dt);}
                Present(dt);
            }
            sound.SetMix(muted,radio,state=="drive",drive.v,drive.turn,drive.drift,drive.boost,drive.x,Drive.Coast(drive.z),drive.z,StationIndex);
        }
        void Look(float dt)
        {
            Vector2 mouse=Tablet?touch.LookPoint:(Vector2)Input.mousePosition;
            if(Tablet?touch.BeginLook:Input.GetMouseButtonDown(0)&&!hud.PointerOverHud){dragging=true;dragFrom=mouse;dragInitial=new Vector2(angle,vertical);}
            if(Tablet?!touch.Looking:!Input.GetMouseButton(0))dragging=false;
            if(dragging)
            {
                var d=mouse-dragFrom;
                angle=dragInitial.x+d.x*(view==1?3.8f:Mathf.PI*2)/Mathf.Max(1,Screen.width);
                if(view==1)angle=Mathf.Clamp(angle,-1.41f,1.41f);
                vertical=view==1?Mathf.Clamp(dragInitial.y-d.y*1.25f/Screen.height,-.36f,.35f):Mathf.Clamp(dragInitial.y-d.y*.013f,-1.51f,4f);
            }
            else {angle=Ease(Diff(angle,0),0,dt*6.7f);vertical=Ease(vertical,0,dt*6.7f);}
        }
        static Vector3 Place(float x,float z,float yaw,out Quaternion q)
        {
            float s=Mathf.Sin(yaw),c=Mathf.Cos(yaw);
            float front=Drive.Ground(x-1.59f*s,z-1.59f*c),back=Drive.Ground(x+1.59f*s,z+1.59f*c);
            float right=Drive.Ground(x+c,z-s),left=Drive.Ground(x-c,z+s);
            q=Quaternion.Euler(-Rad*Mathf.Atan((front-back)/3.18f),-Rad*yaw,Rad*Mathf.Atan((right-left)*.5f));
            return new Vector3(x,(front+back)*.5f+.006f,-z);
        }
        void Present(float dt)
        {
            bool menu=mode=="menu",inside=!menu&&view==1,truck=drive.truck;
            float x=menu?68:drive.x,z=menu?195:drive.z,a=menu?.94f:drive.yaw;
            world.StreamGrove(x,z);
            var pos=Place(x,z,a,out Quaternion q);
            float speed=Mathf.Clamp01(Mathf.Abs(drive.v)/50f),force=Mathf.Clamp01(Mathf.Abs(drive.v)/13f);
            Shader.SetGlobalVector("_Vehicle",new Vector4(x,z,a,drive.v));
            Shader.SetGlobalFloat("_RadioOn",radio&&!muted?1:0);
            world.Get("Pickup").gameObject.SetActive(!inside&&truck);
            world.Get("Coupe").gameObject.SetActive(!inside&&!truck);
            world.Get("PickupInside").gameObject.SetActive(inside&&truck);
            world.Get("CoupeInside").gameObject.SetActive(inside&&!truck);
            var model=truck?"Pickup":"Coupe";
            var body=world.Get(model);
            body.SetPositionAndRotation(pos,q);
            float sideSpeed=drive.VelocityX*Mathf.Cos(a)-drive.VelocityZ*Mathf.Sin(a);
            float sideslip=Mathf.Clamp(sideSpeed/9,-1,1);
            lean=Ease(lean,-drive.turn*force*(truck?2.92f:1.89f)+sideslip*2.15f,dt*9);
            tilt=Ease(tilt,drive.brake?force*1.67f:drive.boost?-1.28f:-.14f*force,dt*9);
            world.Get(model+"/Body").localRotation=Quaternion.Euler(tilt+.64f*shockPitch,0,lean-.71f*shockRoll);
            world.Get(model+"/Boost").gameObject.SetActive(drive.boost);
            wheelSpin=(wheelSpin+dt*drive.v*Rad/(truck?.403f:.353f))%360;
            for(int j=0;j<4;j++)world.Get(model+"/"+wheels[j]).localRotation=Quaternion.Euler(wheelSpin,j<2?-drive.turn*(24-11*force):0,0);
            world.Instruments(drive,inside);
            for(int i=0;i<ai.Length;i++){
                var t=drive.traffic[i];bool visible=!menu&&Mathf.Abs(t.x-x)<220&&Mathf.Abs(t.z-z)<220;
                ai[i].gameObject.SetActive(visible);
                if(visible)
                {
                    var center=Place(t.x,t.z,t.yaw,out Quaternion facing);
                    ai[i].SetPositionAndRotation(center,facing);
                }
            }
            for(int j=0;j<gems.Length;j++){
                bool visible=mode=="free"&&!taken[j]&&!photo;
                stones[j].gameObject.SetActive(visible);
                if(visible){
                    crystals[j].localRotation=Quaternion.Euler(0,-clock*97,0);
                    crystals[j].localPosition=Vector3.up*(Mathf.Sin(clock*2.7f+gems[j].x)*.28f);
                }
            }
            cam.nearClipPlane=inside?.054f:.18f;
            camHeading+=Diff(a,camHeading)*(1-Mathf.Exp(-dt*(drive.drift?5.05f:8.35f)));
            if(menu){
                cam.fieldOfView=Mathf.Max(46,2*Rad*Mathf.Atan(.728f/cam.aspect));
                cam.transform.SetPositionAndRotation(new Vector3(x+.32f*Mathf.Sin(clock*.19f),Drive.Ground(x,z)+2.08f,-z-(truck?8.47f:7.5f)),Quaternion.Euler(5.44f,-12.147f,0));
            }else if(inside){
                var cab=world.Get(model+"Inside");
                var rot=q*Quaternion.Euler(.76f*tilt,0,.72f*lean);
                Vector3 origin=truck?new Vector3(-.402f,1.613f,.365f):new Vector3(-.368f,1.097f,-.047f);
                cab.SetPositionAndRotation(pos+rot*origin,rot);
                var wheel=cab.Find("Steering");
                wheel.localPosition=new Vector3(0,truck?-.345f:-.349f,.446f);
                wheel.localRotation=Quaternion.AngleAxis(.305f*Rad,Vector3.right)*Quaternion.AngleAxis(Rad*drive.turn*(drive.drift?1.55f:1.34f-.47f*speed),Vector3.forward);
                float fov=Mathf.Clamp((truck?62:64)+12*(1.72f-cam.aspect),57,77);
                cam.fieldOfView=Ease(cam.fieldOfView,fov+1.7f*speed+(drive.boost?3.5f:0),dt*7);
                float scale=Mathf.Clamp(1.005f*cam.aspect*Mathf.Tan(fov*.5f/Rad),.28f,1);
                var refl=cab.Find("Reflector");refl.localScale=Vector3.one*scale;
                refl.localPosition=(1-scale)*new Vector3(0,.195f,.551f);
                float bump=(Mathf.Sin(clock*22)+.51f*Mathf.Sin(clock*31))*.0021f*speed*(x>17?1.55f:.5f);
                var vibration=new Vector3(.01f*drive.turn*speed+drive.shake*.034f*Mathf.Sin(clock*53),bump+drive.shake*.037f*Mathf.Cos(clock*77),drive.brake?.012f*speed:0);
                cam.transform.SetPositionAndRotation(cab.position+rot*vibration,rot*Quaternion.Euler(Rad*((truck?.152f:.164f)-vertical)-.29f*tilt,-angle*Rad,-.41f*lean));
                if(clock-lastMirror>(Tablet?.15f:.07f)){
                    lastMirror=clock;
                    rear.transform.SetPositionAndRotation(pos+q*(truck?new Vector3(0,1.56f,-2.14f):new Vector3(0,1.19f,-1.91f)),q*Quaternion.Euler(5.67f,180,0));
                    rear.Render();
                }
            }else{
                bool far=view==2;
                float heading=camHeading+angle,h=(far?5.88f:truck?3.89f:3.15f)+vertical,d=(far?11.82f:truck?8.72f:7.44f)+speed*.72f;
                float distance=drive.ChaseDistance(d,heading);
                h+=2.4f*(1-distance/d);
                float pitch=Mathf.Atan2(h-(truck?.94f:.73f),distance)-(far?.184f:.142f);
                var cp=new Vector3(x+Mathf.Sin(heading)*distance,Drive.Ground(x,z)+h,-z-Mathf.Cos(heading)*distance);
                if(z< -130&&x< -383){
                    // Track the grade through the switchbacks. Keep the sightline above the uphill bank.
                    float floor=Drive.Ground(x,z),lift=(Drive.Ground(cp.x,-cp.z)-floor);
                    float sy=Mathf.Sin(heading),cy=Mathf.Cos(heading);
                    float slope=(Drive.Ground(x+sy*2,z+cy*2)-Drive.Ground(x-sy*2,z-cy*2))*.25f;
                    float adjust=Mathf.Clamp(slope*distance,-1.9f,2.8f);
                    adjust=Mathf.Max(adjust,lift+1.18f-h);
                    cp.y+=adjust;
                    pitch+=Mathf.Atan2(adjust,distance);
                }
                cp+=new Vector3(Mathf.Sin(clock*63),Mathf.Cos(clock*78),0)*(.5f*drive.shake);
                cam.transform.SetPositionAndRotation(cp,Quaternion.Euler(Rad*pitch,-Rad*heading,-drive.turn*(drive.drift?2:.55f)*speed));
                cam.fieldOfView=Ease(cam.fieldOfView,(far?62:54)+speed*5+(drive.boost?5:0)+Mathf.Clamp((1.28f-cam.aspect)*21,0,25),dt*6);
            }
            if(recoil.sqrMagnitude>1e-8f)
            {
                float damp=Mathf.Exp(-12*dt);
                cam.transform.position+=cam.transform.rotation*recoil;
                cam.transform.rotation*=Quaternion.Euler(shockPitch,0,-shockRoll);
                recoil*=damp;shockPitch*=damp;shockRoll*=damp;
            }
            if(gate.gameObject.activeSelf)
            {
                float dist=Distance(x,z,gates[level]);
                badge.localPosition=Vector3.up*(5.1f+.28f*Mathf.Sin(clock*2.72f)+Mathf.Clamp((dist-50)*.034f,0,4));
                badge.rotation=cam.transform.rotation;
                badge.localScale=Vector3.one*5.1f*Mathf.Clamp(dist/63,.57f,2.17f);
            }
        }
    }
}

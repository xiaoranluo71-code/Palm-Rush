using System;
using System.Collections.Generic;
using UnityEngine;

namespace PalmRush
{
    /// <summary>Game overlay. Map and direction logic use the driving simulation's X/Z coordinates.</summary>
    public sealed class CoastHud
    {
        public bool PointerOverHud { get; private set; }
        const string North = "straight", Left = "left", Right = "right", Back = "back", Finish = "finish";
        static readonly Color White = Color.white, Mint = Rgb(0x78ffdf), Pink = Rgb(0xff79ad), Sun = Rgb(0xffe280);
        static readonly Color Ink = Rgb(0x091a27, .83f), Dark = Rgb(0x0c2030, .92f), Edge = Rgb(0xffffff, .22f);
        static readonly string[] Controls = {
            "W","加速", "S","刹车 / 倒车", "A  D","左右转向", "空格","手刹漂移",
            "Shift","氮气加速", "R","回到道路", "C","切换视角", "M","全域地图",
            "V  /  X","开关电台 / 切台", "Esc","暂停 / 返回", "T","切换车型", "J","隐藏 / 显示界面",
            "拖动","转动视线", "N","声音开关", "H","驾驶指南", "F","全屏"
        };
        static readonly string[] TabletControls = {
            "左 / 右","左右转向", "加速","向前驾驶", "刹车","刹车 / 倒车", "漂移","手刹漂移",
            "氮气","氮气加速", "回正","回到道路", "视角","切换视角", "地图","全域地图",
            "WAVE","开关电台", "暂停","驾驶指南 / 返回", "车型","切换车型", "山脚","地图直达山脚",
            "拖动","转动视线", "声音","声音开关", "钻石","补充氮气", "河谷","暂停 / 俯瞰河谷"
        };
        PalmTouch touch;
        static readonly string[] PaintNames = { "珍珠白", "深海蓝", "沙漠黄", "珊瑚红", "松柏绿" };
        static readonly string[] PaintCmds = { "paint0", "paint1", "paint2", "paint3", "paint4" };
        const float CityEdge=-382.8f;
        readonly List<Vector2> path = new List<Vector2>(512);
        readonly Dictionary<string, Texture2D> icons = new Dictionary<string, Texture2D>();
        readonly MapView map = new MapView();
        Texture2D logo, shade;
        GUIStyle letters, digits;
        float w, h, pad;
        Vector2 mouse;
        string pressed, command;
        bool paintNow, hovering;
        bool loaded;
        const TextAnchor Mid = TextAnchor.MiddleCenter, Start = TextAnchor.MiddleLeft, End = TextAnchor.MiddleRight;

        static Color Rgb(int hex, float alpha = 1f)
        {
            return new Color32((byte)(hex >> 16), (byte)(hex >> 8), (byte)hex, (byte)(alpha * 255f));
        }
        static Rect Box(float x,float y,float width,float height) { return new Rect(x,y,width,height); }
        static Rect Expand(Rect r, float v) { return Box(r.x-v,r.y-v,r.width+v*2,r.height+v*2); }
        static string TimeLabel(float value, bool decimalPart = false)
        {
            int s=Mathf.FloorToInt(Mathf.Max(value,0));
            return (s/60).ToString("00")+":"+(s%60).ToString("00")+(decimalPart?"."+((int)(value*100)%100).ToString("00"):"");
        }
        static float Yaw(Vector2 a, Vector2 b) { return Mathf.Atan2(a.x-b.x,a.y-b.y); }
        static float Diff(float b,float a) { return Mathf.Atan2(Mathf.Sin(b-a),Mathf.Cos(b-a)); }
        static string Turn(float a,float b)
        {
            float d=Diff(b,a);
            return Mathf.Abs(d)>2.47f ? Back : d>.69f ? Left : d<-.69f ? Right : North;
        }
        static string Direction(string name)
        {
            switch(name){case Left:return "左转";case Right:return "右转";case Back:return "掉头";case Finish:return "终点";default:return "直行";}
        }

        public static string NextTurn(PalmGame g)
        {
            int k=g.level;
            if(k<0 || k>=g.gates.Length-1)return Finish;
            var from=k>0 ? g.gates[k-1] : new Vector2(3.63f,219);
            return Turn(Yaw(from,g.gates[k]),Yaw(g.gates[k],g.gates[k+1]));
        }
        public static float RouteYaw(PalmGame g)
        {
            if(g.mode!="race")return float.NaN;
            var route=new List<Vector2>(5);
            BuildRoute(g,route);
            return route.Count>1 ? Yaw(route[0],route[LookAhead(route)]) : float.NaN;
        }

        // Follow the road beyond the nearest sample, even if the car is in the other lane.
        static int LookAhead(List<Vector2> route)
        {
            int i=1;
            if(route[0].x<CityEdge)
                while(i<route.Count-1 && (route[i]-route[0]).sqrMagnitude<14*14)i++;
            return i;
        }

        static int RoadIndex(Vector2[] road,Vector2 p)
        {
            if(p.x>=CityEdge)return 0;
            float best=float.PositiveInfinity;
            int index=0;
            for(int i=1;i<road.Length;i++)
            {
                var q=road[i];
                // Off-road cars must rejoin on their own side of the fence and canal.
                if(q.x>CityEdge || (p.x< -641 && q.x> -641) || (p.x> -605 && q.x< -605))continue;
                float d=(q-p).sqrMagnitude;
                if(d<best){best=d;index=i;}
            }
            return index;
        }

        static bool OnMountain(PalmGame g,Vector2 p,bool driving=false)
        {
            var road=g.MountainRoad;
            if(p.x>=CityEdge || road==null || road.Length<2)return false;
            if(p.y< -155)return true;
            // The first stretch of the climb lies inside the orchard boundary.
            var d=p-road[0];
            return Mathf.Abs(d.x)<12 && (d.y< -6 ||
                (driving && d.y<4 && Mathf.Cos(g.drive.yaw)>.78f));
        }
        static int MountainIndex(Vector2[] road,Vector2 p)
        {
            int index=0;
            float best=float.PositiveInfinity;
            for(int i=0;i<road.Length;i++)
            {
                float d=(p-road[i]).sqrMagnitude;
                if(d<best){best=d;index=i;}
            }
            return index;
        }
        static float MountainLeg(Vector2[] road,int from,int to)
        {
            float length=0;
            for(int i=Math.Min(from,to)+1,stop=Math.Max(from,to);i<=stop;i++)
                length+=Vector2.Distance(road[i-1],road[i]);
            return length;
        }

        static void TraceRoad(List<Vector2> route,Vector2[] road,int from,int to)
        {
            int step=to>=from?3:-3;
            for(int i=from;step>0?i<to:i>to;i+=step)route.Add(road[i]);
            route.Add(road[to]);
        }

        // The first part of the road is a two-way spur. Only the section after
        // CountryLoop is cyclic. Compare its two arcs by length, not sample count.
        static float CountryLeg(PalmGame g,int from,int to,List<Vector2> route)
        {
            var road=g.CountryRoad;
            int lo=Math.Min(from,to),hi=Math.Max(from,to),junction=g.CountryLoop;
            float direct=0,arc=0,circuit=0;
            for(int i=Math.Min(lo,junction)+1;i<road.Length;i++)
            {
                float d=Vector2.Distance(road[i-1],road[i]);
                if(i>lo && i<=hi){direct+=d;if(i>junction)arc+=d;}
                if(i>junction)circuit+=d;
            }
            bool wrap=arc*2>circuit;
            if(route!=null)
            {
                int start=route.Count;
                if(wrap)
                {
                    TraceRoad(route,road,lo,junction);
                    TraceRoad(route,road,road.Length-1,hi);
                }
                else TraceRoad(route,road,lo,hi);
                if(from>to)route.Reverse(start,route.Count-start);
            }
            return wrap?direct+circuit-2*arc:direct;
        }

        // A mid-block alley opens onto either of two streets. Find the actual
        // centre of the gap between the two building rows, not the lot centre.
        static float AlleyCenter(List<Obstacle> city,float x,float z,bool vertical)
        {
            float mid=vertical?x:z, low=mid-10,high=mid+10;
            if(city==null)return mid;
            for(int i=0;i<Math.Min(128,city.Count);i++)
            {
                var b=city[i];
                if(b.w<20||b.d<20||Mathf.Abs(b.x-x)>35||Mathf.Abs(b.z-z)>35)continue;
                float c=vertical?b.x:b.z,half=(vertical?b.w:b.d)*.5f;
                if(c<mid)low=Mathf.Max(low,c+half);
                else high=Mathf.Min(high,c-half);
            }
            return (low+high)*.5f;
        }

        static Vector2 StreetExit(PalmGame g, Vector2 a, Vector2 b)
        {
            if(a.x< -360 || Mathf.Abs(a.y)>360)
                return new Vector2(Mathf.Clamp(a.x,-360,0),Mathf.Clamp(a.y,-360,360));
            float x=90*Mathf.Floor(a.x/90)+45,z=90*Mathf.Floor(a.y/90)+45;
            float laneX=AlleyCenter(g.City,x,z,true),laneZ=AlleyCenter(g.City,x,z,false);
            bool vertical=Mathf.Abs(a.x-laneX)<Mathf.Abs(a.y-laneZ);
            float along=vertical?a.y:a.x, goal=vertical?b.y:b.x;
            float lo=(vertical?z:x)-45,hi=lo+90;
            float travel=vertical?-Mathf.Cos(g.drive.yaw):-Mathf.Sin(g.drive.yaw);
            float toLow=along-lo+Mathf.Abs(goal-lo)+Mathf.Max(0,travel)*16;
            float toHigh=hi-along+Mathf.Abs(goal-hi)+Mathf.Max(0,-travel)*16;
            float exit=toLow<toHigh?lo:hi;
            return vertical?new Vector2(laneX,exit):new Vector2(exit,laneZ);
        }

        static void BuildRoute(PalmGame g, List<Vector2> route)
        {
            route.Clear();
            var a=new Vector2(g.drive.x,g.drive.z);
            route.Add(a);
            var road=g.CountryRoad;
            bool connected=road!=null && g.CountryLoop>0 && g.CountryLoop<road.Length-1;
            bool rural=connected && a.x<CityEdge;
            bool spur=connected && g.MountainFork>0 && g.MountainFork<road.Length;
            bool climbing=spur && OnMountain(g,a,true);
            var mountain=g.MountainRoad;
            int ascent=climbing?MountainIndex(mountain,a):0,descent=-1;
            int from=climbing?g.MountainFork:rural?RoadIndex(road,a):0,to=0;
            Vector2 b;
            if(g.mode=="race")
            {
                if(g.level<0||g.level>=g.gates.Length)return;
                b=g.gates[g.level];
            }
            else
            {
                float best=float.PositiveInfinity,returnCost=-1;
                int nearest=-1,priority=3,area=climbing?2:rural?1:0;
                for(int i=0;i<g.gems.Length;i++)
                {
                    if(g.taken[i]) continue;
                    var gem=g.gems[i];
                    // Prefer local diamonds. The mountain is a single spur off
                    // the country loop, so switchbacks must be measured by road.
                    bool summit=spur && OnMountain(g,gem);
                    int rank=Math.Abs(area-(summit?2:connected && gem.x<CityEdge?1:0));
                    if(rank>priority)continue;
                    if(rank<priority){priority=rank;best=float.PositiveInfinity;}
                    int target=summit?g.MountainFork:connected?RoadIndex(road,gem):0;
                    int stop=summit?MountainIndex(mountain,gem):-1;
                    float d=Vector2.Distance(a,gem);
                    if(summit)d=MountainLeg(mountain,ascent,stop)+Vector2.Distance(mountain[stop],gem);
                    else if(rural && target==0)
                    {
                        if(returnCost<0)returnCost=Vector2.Distance(a,road[from])+CountryLeg(g,from,0,null);
                        d=returnCost+Vector2.Distance(road[0],gem);
                    }
                    else if(target!=0)
                        d=Vector2.Distance(a,road[from])+CountryLeg(g,from,target,null)+Vector2.Distance(road[target],gem);
                    if(d<best){nearest=i;best=d;to=target;descent=stop;}
                }
                // The last diamond is before the spring. Keep an uphill driver
                // on course to the turning circle instead of asking for a U-turn.
                int end=climbing?mountain.Length-1:0;
                if(climbing && descent<0 && ascent<end && (a-mountain[end]).sqrMagnitude>18*18 &&
                    MountainLeg(mountain,ascent,end)<120 &&
                    Mathf.Cos(Diff(Yaw(mountain[ascent],mountain[Math.Min(ascent+3,end)]),g.drive.yaw))>.25f)
                {
                    b=mountain[end];descent=end;to=g.MountainFork;
                }
                else
                {
                    if(nearest<0)return;
                    b=g.gems[nearest];
                }
                if(!rural && to==0){route.Add(b);return;}
            }
            bool entering=to!=0 && !rural && a.x<=road[0].x && Mathf.Abs(a.y-road[0].y)<8;
            if(!rural && !entering)CityRoute(g,route,a,to==0?b:road[0]);
            if(rural || to!=0)
            {
                // Route across the western boundary only at the actual opening.
                if(entering)while(from<g.CountryLoop && road[from].x>a.x)from++;
                if(climbing && descent>=0)TraceRoad(route,mountain,ascent,descent);
                else
                {
                    if(climbing)TraceRoad(route,mountain,ascent,0);
                    CountryLeg(g,from,to,route);
                    if(descent>=0)TraceRoad(route,mountain,0,descent);
                }
                if(to!=0)route.Add(b);
                else if(g.mode=="race")CityRoute(g,route,road[0],b);
                else
                {
                    var corner=new Vector2(Mathf.Clamp(90*Mathf.Round(b.x/90),-360,0),Mathf.Clamp(90*Mathf.Round(b.y/90),-360,360));
                    CityRoute(g,route,road[0],corner);
                    route.Add(b);
                }
            }
            for(int j=route.Count-2;j>0;j--)
                if((route[j+1]-route[j]).sqrMagnitude<.09f || (route[j]-route[0]).sqrMagnitude<22.1f)route.RemoveAt(j);
        }

        // Guide the driver back to the numbered gate if a turn was missed.
        static void CityRoute(PalmGame g,List<Vector2> route,Vector2 a,Vector2 b)
        {
            float x=Mathf.Clamp(90f*Mathf.Round(a.x/90f),-360,0);
            float z=Mathf.Clamp(90f*Mathf.Round(a.y/90f),-360,360);
            if(a.x< -15 && Mathf.Abs(a.x-x)>15 && Mathf.Abs(a.y-z)>15)
            {
                a=StreetExit(g,a,b);
                route.Add(a);
                x=Mathf.Clamp(90f*Mathf.Round(a.x/90f),-360,0);
                z=Mathf.Clamp(90f*Mathf.Round(a.y/90f),-360,360);
            }
            bool vertical=Mathf.Abs(a.x-x)<Mathf.Abs(a.y-z);
            if(a.x>12)
            {
                route.Add(new Vector2(0,z));
                x=0; vertical=false;
            }
            // Two gates lie between intersections on the seafront. Stay on roads when approaching from inland.
            if(Mathf.Abs(a.x-b.x)>15 && (Mathf.Abs(a.y-b.y)>15 || Mathf.Abs(b.x)==2))
            {
                if(Mathf.Abs(b.x)==2)b.x=0;
                if(a.x<=12)
                {
                    float dx=Mathf.Sign(b.x-a.x), dz=Mathf.Sign(b.y-a.y);
                    if(vertical && (z-a.y)*dz < -7) z=Mathf.Clamp(z+90*dz,-360,360);
                    if(!vertical && (x-a.x)*dx < -7) x=Mathf.Clamp(x+90*dx,-360,0);
                    route.Add(new Vector2(x,z));
                }
                route.Add(vertical||b.x==0 ? new Vector2(b.x,z) : new Vector2(x,b.y));
            }
            route.Add(b);
        }

        void EnsureAssets()
        {
            if(loaded)return;
            var chinese=Resources.Load<Font>("Chinese");
            var dash=Resources.Load<Font>("Dash");
            if(!chinese)chinese=Font.CreateDynamicFontFromOSFont(new[]{"PingFang SC","Microsoft YaHei","Noto Sans CJK SC","Arial"},24);
            letters=new GUIStyle {font=chinese, fontStyle=FontStyle.Bold, clipping=TextClipping.Clip, richText=false};
            digits=new GUIStyle(letters){font=dash?dash:chinese, fontStyle=dash?FontStyle.Normal:FontStyle.BoldAndItalic};
            letters.normal.textColor=digits.normal.textColor=White;
            logo=Resources.Load<Texture2D>("Logo");
            shade=new Texture2D(128,1,TextureFormat.RGBA32,false);
            for(int x=0;x<128;x++)shade.SetPixel(x,0,Rgb(0x051421,.66f*Mathf.Pow(1f-x/127f,1.31f)));
            shade.wrapMode=TextureWrapMode.Clamp;shade.Apply(false,true);
            BuildIcons();
            loaded=true;
        }
        public void Dispose()
        {
            if(shade)UnityEngine.Object.Destroy(shade);
            foreach(var tex in icons.Values)if(tex)UnityEngine.Object.Destroy(tex);
            icons.Clear();
            map.Dispose();
            loaded=false;
        }
        public void Draw(PalmGame g)
        {
            if(g==null||g.drive==null)return;
            Event e=Event.current;
            paintNow=e.type==EventType.Repaint;
            if(PalmGame.Tablet && !paintNow)return;
            if(!paintNow && e.type!=EventType.MouseDown && e.type!=EventType.MouseUp)return;
            if(g.state=="drive" && g.photo){PointerOverHud=false;pressed=null;return;}
            EnsureAssets();
            float scale=Mathf.Max(.01f,Mathf.Min(Screen.width/1240f,Screen.height/860f));
            if(PalmGame.Tablet){
                touch=g.touch;
                touch.BeginLayout(g.state,scale);
                pressed=touch.Pressed;
            }
            w=Screen.width/scale; h=Screen.height/scale;
            pad=Mathf.Clamp(w*.032f,34f,58f);
            mouse=e.mousePosition/scale;hovering=false;command=null;
            var oldMatrix=GUI.matrix;
            var oldColor=GUI.color;
            GUI.matrix=Matrix4x4.Scale(new Vector3(scale,scale,1));GUI.color=White;
            bool release=e.type==EventType.MouseUp&&e.button==0;
            try
            {
                if(g.state=="menu")Menu(g);
                else if(g.state=="drive")Driving(g);
                else Sheet(g);
            }
            finally {GUI.color=oldColor;GUI.matrix=oldMatrix;}
            if(release)pressed=null;
            PointerOverHud=hovering;
            if(command!=null)g.Act(command);
        }
        bool Button(Rect r,string cmd)
        {
            if(touch!=null)return touch.Register(r,cmd);
            bool over=r.Contains(mouse);
            if(!over)return false;
            hovering=true;
            Event e=Event.current;
            if(e.button!=0)return true;
            if(e.type==EventType.MouseDown){pressed=cmd;e.Use();}
            else if(e.type==EventType.MouseUp && pressed==cmd){command=cmd;e.Use();}
            return true;
        }
        void Panel(Rect r,Color color,float radius=0)
        {
            if(!paintNow)return;
            GUI.DrawTexture(r,Texture2D.whiteTexture,ScaleMode.StretchToFill,true,0f,color,0f,radius);
        }
        void Label(Rect r,string text,int size,Color tint,TextAnchor align=Mid,bool number=false)
        {
            if(!paintNow)return;
            GUIStyle style=number?digits:letters;
            style.fontSize=size;style.alignment=align;
            GUI.color=tint;GUI.Label(r,text,style);GUI.color=White;
        }
        void Icon(string name,float x,float y,float size,Color tint)
        {
            if(!paintNow)return;
            GUI.color=tint;
            GUI.DrawTexture(Box(x-size*.5f,y-size*.5f,size,size),icons[name]);
            GUI.color=White;
        }
        void Option(float x,float y,float width,float height,string text,string cmd,bool primary=false,string symbol=null)
        {
            Rect r=Box(x,y,width,height);
            bool over=Button(r,cmd);
            if(!paintNow)return;
            if(over)r.x+=pressed==cmd?1:5;
            var before=GUI.matrix;
            var skew=Matrix4x4.identity;
            skew.m01=-.155f;skew.m03=r.center.y*.155f;
            GUI.matrix=before*skew;
            var tint=primary?(over?Rgb(0x00ad93):Rgb(0x008b7d)):(over?Rgb(0x21495d):Dark);
            Panel(Box(r.x,r.y+4,r.width,r.height),Rgb(0x02111c,.19f),5);
            Panel(Expand(r,1.3f),Edge,5);Panel(r,tint,5);
            GUI.matrix=before;
            if(symbol!=null)
            {
                Icon(symbol,r.x+37,r.center.y,28,primary?White:Mint);
                Label(Box(r.x+68,r.y,r.width-110,r.height),text,22,White,Start);
                Icon("next",r.xMax-35,r.center.y,23,White);
            }
            else Label(r,text,19,White);
        }
        float Tool(float right,string cmd,string icon,bool active=false)
        {
            if(touch!=null){
                Rect disk=Box(right-60,pad,60,60);
                bool down=Button(disk,cmd);
                Panel(Expand(disk,1.5f),active||down?Mint:Edge,32);
                Panel(disk,active||down?Rgb(0x09625c,.95f):Ink,30);
                Icon(icon,disk.center.x,disk.center.y,29,down||active?Mint:White);
                return right-74;
            }
            Rect r=Box(right-44,pad,44,44);
            bool over=Button(r,cmd);
            Panel(Expand(r,1),Edge,23);
            Panel(r,over?Dark:active?Rgb(0x09625c,.95f):Ink,22);
            Icon(icon,r.center.x,r.center.y,23,over||active?Mint:White);
            return right-55;
        }
        void Tools(PalmGame g,bool driving)
        {
            float right=w-pad;
            // Leave the outermost disk to the HTML button. Fullscreen must be
            // requested inside the original browser gesture, not a later Unity frame.
            if(Application.platform==RuntimePlatform.WebGLPlayer)right-=74;
            if(driving)right=Tool(right,"pause","pause");
            if(touch==null)right=Tool(right,"fullscreen","expand");
            right=Tool(right,"sound",g.muted?"mute":"sound");
            if(driving)right=Tool(right,"camera","camera",g.view==1);
            if(touch!=null && RadioStation.Presets.Length==1){
                Rect wave=Box(right-162,pad,162,60);
                bool over=Button(wave,"radio");
                Panel(wave,over?Dark:Ink,10);
                Color status=g.radio&&!g.muted?Mint:Edge;
                for(int i=0;i<5;i++){
                    float length=g.radio&&!g.muted?14+7*Mathf.Sin(Time.unscaledTime*9+i*2)+4*(i%2):5;
                    Panel(Box(wave.x+15+i*6,wave.center.y-length/2,3.5f,length),status,2);
                }
                Label(Box(wave.x+54,wave.y+5,102,24),g.StationName,19,status,Start,true);
                Label(Box(wave.x+54,wave.y+27,102,26),g.radio?g.TrackTitle:"OFF",17,White,Start);
            }
            else Radio(g,Box(right-228,pad-8,228,g.StationIndex==2?86:60));
        }
        void Radio(PalmGame g,Rect r)
        {
            // The equalizer controls power. All text, including the keycap,
            // is a separate tuning button, even when the radio is off.
            bool power=Button(Box(r.x,r.y,50,r.height),"radio");
            bool tune=Button(Box(r.x+50,r.y,r.width-50,r.height),"station");
            if(!paintNow)return;
            bool playing=g.radio && !g.muted;
            float progress=g.TrackProgress;
            Color accent=g.StationIndex==2?Rgb(0xffb95f):g.StationIndex==1?Pink:Mint;
            Color status=playing?accent:g.radio?Sun:Rgb(0xc0ccda);
            Panel(Expand(r,1),power||tune?accent:Edge,10);
            Panel(r,Dark,9);
            if(power)Panel(Box(r.x+3,r.y+3,44,r.height-6),Rgb(0x35556b),7);
            if(tune)Panel(Box(r.x+53,r.y+3,172,r.height-6),Rgb(0x254257),7);
            Panel(Box(r.x+49,r.y+10,1,r.height-20),Edge);
            for(int j=0;j<5;j++)
            {
                float amp=playing?11+6*Mathf.Sin(j*1.6f+Time.unscaledTime*11f)+6*(j%2):4;
                Panel(Box(r.x+11+6*j,r.center.y-9-amp*.5f,3.5f,amp),status,1.8f);
            }
            Label(Box(r.x+3,r.center.y+2,44,22),playing?"ON":g.radio?"MUTE":"OFF",15,status,Mid,true);
            Label(Box(r.x+62,r.y+3,99,23),(g.StationIndex+1)+"   "+g.StationName,18,playing?accent:status,Start,true);
            Rect key=Box(r.xMax-61,r.y+6,50,19);
            Panel(key,tune?accent:Rgb(0x3b5064),4);
            Label(key,touch==null?"X 切台":"切台",12,tune?Dark:White);
            Color title=playing?White:Rgb(0xc9d2df);
            if(g.StationIndex==2)
            {
                Label(Box(r.x+61,r.y+25,159,28),g.TrackTitle,19,title,Start);
                Label(Box(r.x+61,r.y+52,159,24),g.TrackArtist,16,playing?accent:title,Start);
            }
            else Label(Box(r.x+61,r.y+25,159,27),g.TrackLabel,17,title,Start);
            if(progress>=0)
            {
                var bar=Box(r.x+62,r.yMax-7,154,2.5f);
                Panel(bar,Edge,1);
                bar.width*=Mathf.Clamp01(progress);
                if(bar.width>0)Panel(bar,status,1);
            }
        }
        void Menu(PalmGame g)
        {
            if(paintNow)GUI.DrawTexture(Box(0,0,w*.59f,h),shade);
            float x=Mathf.Min(w*.069f,144f),y=h*.47f-266;
            if(logo && paintNow)GUI.DrawTexture(Box(x,y,455,315),logo,ScaleMode.ScaleToFit,true);
            if(!logo)Label(Box(x,y,455,315),"PALM RUSH",94,Sun,Mid,true);
            Option(x+20,y+328,376,58,"海 滩 漫 游","beach",true,"palm");
            Option(x+20,y+399,376,58,"城 市 驾 驶","city",false,"drive");
            Option(x+20,y+470,376,58,"限 时 挑 战","race",false,Finish);
            MountainButton(Box(x+20,y+548,190,42));
            Tools(g,false);
            float cy=h-pad-23;
            bool over=Button(Box(pad-8,cy-23,134,46),"guide");
            Panel(Box(pad,cy-14,28,28),White,5);
            Panel(Box(pad+1,cy-13,26,26),Ink,4);
            if(touch==null)Label(Box(pad,cy-14,28,28),"H",18,White,Mid,true);
            else Icon("drive",pad+14,cy,20,White);
            Label(Box(pad+41,cy-24,116,48),"驾驶指南",17,over?Mint:White,Start);
            float ax=w-pad-(touch==null?14:22);
            int count=Mathf.Min(g.palette.Length,PaintNames.Length);
            for(int i=count-1;i>=0;i--,ax-=touch==null?35:56)
            {
                Rect dot=touch==null?Box(ax-12,cy-12,24,24):Box(ax-18,cy-18,36,36);
                bool chosen=g.paint==i;
                over=Button(Expand(dot,5),PaintCmds[i]);
                Panel(Expand(dot,chosen?5:2),chosen||over?White:Rgb(0x06131d,.45f),20);
                if(chosen)Panel(Expand(dot,3),Dark,18);
                Panel(dot,g.palette[i],18);
                if(over)
                {
                    Panel(Box(ax-45,cy-62,90,35),Ink,5);
                    Label(Box(ax-45,cy-62,90,35),PaintNames[i],15,White);
                }
            }
            Rect model=Box(ax-150,cy-22,148,44);
            over=Button(model,"model");
            Panel(model,over?Dark:Ink,22);
            Icon("prev",model.x+21,cy,18,White);
            Icon("next",model.xMax-21,cy,18,White);
            Label(model,g.drive.truck?"越野皮卡":"双门跑车",17,over?Mint:White);
        }

        void Driving(PalmGame g)
        {
            var c=g.drive;
            bool race=g.mode=="race", inside=g.view==1;
            if(g.flash>.01f)Panel(Box(0,0,w,h),Rgb(c.boost?0x2dddff:0xffcee2,.14f*Mathf.Clamp01(g.flash)));
            Rect progress=Box(pad,pad,148,64);
            Panel(progress,Ink,9);
            Panel(Box(pad,pad+2,4,60),Mint,2);
            Icon(race?Finish:"diamond",pad+32,pad+32,31,Mint);
            Label(Box(pad+59,pad+5,86,21),race?"检查点":"钻石",14,White,Start);
            Label(Box(pad+59,pad+20,41,39),g.level.ToString("00"),30,White,Start,true);
            Label(Box(pad+94,pad+26,46,34),"/ "+(race?g.gates.Length:g.gems.Length),21,Rgb(0xd3dde7),Start,true);
            if(race)
            {
                Rect timer=Box(pad+162,pad,122,64);
                Panel(timer,Ink,8);
                Label(timer,TimeLabel(Mathf.Ceil(150-g.elapsed)),39,g.elapsed>=130?Rgb(0xff6582):Sun,Mid,true);
            }
            Tools(g,true);
            BuildRoute(g,path);
            Navigation(g,race);
            if(!string.IsNullOrEmpty(g.toast))
            {
                float width=Mathf.Clamp(31+g.toast.Length*20,175,w*.73f);
                Rect notice=Box((w-width)/2,h*.185f,width,48);
                Panel(notice,Ink,8);Label(notice,g.toast,19,Sun);
            }
            if(c.combo>1)Label(Box(w*.5f-170,h*.251f,340,43),"漂移   +"+(int)c.combo,22,Sun);
            if(touch!=null){TabletDriving(g);return;}
            float mapSize=inside?145:190;
            Rect r=Box(pad,h-pad-mapSize,mapSize,mapSize);
            bool over=Button(r,"map");
            if(paintNow)
            {
                Panel(Expand(r,3),over?Mint:Rgb(0xf1f9ff,.7f),5);
                map.Draw(r,g,path,false,this);
            }
            if(inside)return;
            float right=w-pad, bottom=h-pad;
            string area=Area(g);
            Rect zone=Box(right-176,bottom-158,176,35);
            Label(Box(zone.x+2,zone.y+2,176,35),area,19,Ink,End);
            Label(zone,area,19,White,End);
            string speed=Mathf.RoundToInt(Mathf.Abs(c.v)*3.6f).ToString("000");
            Label(Box(right-226,bottom-125,175,108),speed,94,Ink,End,true);
            Label(Box(right-228,bottom-129,175,108),speed,94,White,End,true);
            Label(Box(right-40,bottom-97,40,32),c.v<-.1f?"R":c.v>.2f?"D":"N",25,Mint,Mid,true);
            Label(Box(right-51,bottom-70,51,35),"KM/H",22,White,End,true);
            Icon("bolt",right-209,bottom-10,25,Mint);
            for(int i=0;i<10;i++)
            {
                Rect segment=Box(right-193+i*19.5f,bottom-14,17.2f,10);
                Panel(segment,Ink,1);
                segment.width*=Mathf.Clamp01(c.fuel*10-i);
                if(segment.width>0)Panel(segment,c.boost?Sun:Mint,1);
            }
            if(g.elapsed<9)
            {
                Rect tips=Box(w*.5f-326,bottom-44,652,44);
                Panel(tips,Ink,8);
                Label(tips,"W A S D   驾驶     C   视角     空格   漂移     Shift   氮气     R   回正     M   地图",15,White);
            }
        }
        void Pedal(Rect r,string action,string label,Color accent,bool down,bool gas=false)
        {
            Button(Expand(r,6),action);
            Panel(Expand(r,2),down?White:accent,20);
            Panel(r,down?accent:Ink,18);
            Color ink=down?Dark:accent;
            if(gas){
                Icon(North,r.center.x,r.center.y-26,37,ink);
                Label(Box(r.x,r.center.y+1,r.width,40),label,24,ink);
            }
            else Label(r,label,21,ink);
        }
        void TabletDriving(PalmGame g)
        {
            var c=g.drive;
            float bottom=h-pad-22,right=w-pad;
            Rect mini=Box(pad,bottom-312,158,158);
            bool over=Button(mini,"map");
            Panel(Expand(mini,3),over?Mint:Edge,6);
            map.Draw(mini,g,path,false,this);
            Rect zone=Box(pad,bottom-358,158,38);
            Panel(zone,Ink,8);Label(zone,Area(g),18,White);

            // Absolute steering track keeps small corrections possible at speed.
            Rect track=Box(pad,bottom-122,306,122);
            Button(Expand(track,12),"steer");
            Panel(Expand(track,2),Edge,62);Panel(track,Ink,61);
            float y=track.center.y;
            for(int j=-4;j<=4;j++){
                float length=j==0?27:14;
                Panel(Box(track.center.x+19*j-1,y-length/2,2,length),Edge,1);
            }
            float knob=track.center.x-touch.Steering*102;
            Panel(Box(knob-40,y-40,80,80),touch.Steering==0?Rgb(0x2c505c):Mint,40);
            Icon("drive",knob,y,46,touch.Steering==0?Mint:Dark);
            if(touch.Steering<.6f)Icon("prev",pad+43,y,32,White);
            if(touch.Steering>-.6f)Icon("next",track.xMax-43,y,32,White);

            Pedal(Box(right-124,bottom-166,124,166),"gas","加速",Mint,touch.Gas,true);
            Pedal(Box(right-262,bottom-99,124,99),"brake","刹车",Pink,touch.Brake);
            Pedal(Box(right-262,bottom-180,124,67),"drift","漂移",White,touch.Drift);
            Pedal(Box(right-124,bottom-247,124,67),"nitro","氮气",Sun,touch.Nitro);
            Rect recover=Box(right-262,bottom-247,124,53);
            bool reset=Button(recover,"recover");
            Panel(recover,reset?Mint:Ink,15);Label(recover,"回正",19,reset?Dark:White);
            Rect model=Box(right-122,pad+77,122,52);
            bool swap=Button(model,"model");
            Panel(model,swap?Mint:Ink,13); Label(model,"切换车型",18,swap?Dark:White);

            Rect meter=Box(right-182,bottom-365,182,94);
            Panel(meter,Ink,13);
            Label(Box(meter.x+9,meter.y,101,74),Mathf.RoundToInt(Mathf.Abs(c.v)*3.6f).ToString("000"),60,White,Mid,true);
            Label(Box(right-64,meter.y+5,50,39),c.v<-.1f?"R":c.v>.2f?"D":"N",26,Mint,Mid,true);
            Label(Box(right-64,meter.y+36,50,30),"KM/H",19,White,Mid,true);
            Icon("bolt",meter.x+21,meter.y+76,20,Sun);
            for(int i=0;i<10;i++){
                Rect tick=Box(meter.x+36+i*13,meter.y+73,11,7);
                Panel(tick,Edge,1);tick.width*=Mathf.Clamp01(c.fuel*10-i);
                if(tick.width>0)Panel(tick,c.boost?Sun:Mint,1);
            }
        }
        static string Area(PalmGame g)
        {
            float x=g.drive.x,z=g.drive.z;
            if(OnMountain(g,new Vector2(x,z),true))
                return (x+807)*(x+807)+(z+1049)*(z+1049)<98*98?"翡翠泉":"翡翠岭";
            if(x<CityEdge)return x< -773 && x> -1150 && z>110 && z<260?"棕榈村":"棕榈乡道";
            return x>Drive.Coast(z)-2?"浅水区":x>Drive.Coast(z)-11?"潮间带":x>17?"白沙海滩":
                x>-45?"滨海大道":z>225?"南港码头":z< -202?"北湾大道":x<-224?"西城街区":"棕榈市中心";
        }
        void Navigation(PalmGame g,bool race)
        {
            if(path.Count<2)return;
            var c=g.drive;
            bool rural=c.x<CityEdge, village=path[path.Count-1].x<CityEdge;
            float distance=0;
            for(int i=1;i<path.Count;i++)
            {
                distance+=Vector2.Distance(path[i-1],path[i]);
                if((race && !rural) || (rural && !village && path[i].x>=CityEdge))break;
            }
            float bearing=Yaw(path[0],path[LookAhead(path)]);
            bool now=race && !rural && Mathf.Abs(Diff(bearing,c.yaw))>.85f && distance>15;
            string turn=!race||now?Turn(c.yaw,bearing):path.Count>2?Turn(bearing,Yaw(path[1],path[2])):NextTurn(g);
            string text=Direction(turn);
            bool climbing=OnMountain(g,path[0],true),uphill=OnMountain(g,path[path.Count-1]);
            if(climbing && !uphill){text="沿路下山";turn=Turn(c.yaw,bearing);}
            else if(uphill && (path[path.Count-1]-g.MountainRoad[g.MountainRoad.Length-1]).sqrMagnitude<1)text="翡翠泉";
            else if(uphill && !climbing)text="前往山路";
            else if(rural && !village){text="返回城区";turn=Turn(c.yaw,bearing);}
            else if(!race)text=village && !rural?"前往乡道":"最近钻石";
            else if(now)text="请"+text;
            else if(turn==Left||turn==Right)text=(distance<50&&Mathf.Abs(c.v)>24?"减速":"路口")+text;
            // Warn before either T-junction, while there is room to brake.
            if(rural && g.CountryRoad!=null)
            for(int branchIndex=0;branchIndex<2;branchIndex++)
            {
                int index=branchIndex==0?g.CountryLoop:g.MountainFork;
                if(index<=0 || index>=g.CountryRoad.Length)continue;
                var junction=g.CountryRoad[index];
                float approach=Vector2.Distance(path[0],junction);
                if(approach<50 && approach>5 && Mathf.Abs(Diff(Yaw(path[0],junction),c.yaw))<.85f)
                {
                    for(int i=1;i+1<path.Count;i++)
                    {
                        if((path[i]-junction).sqrMagnitude>1)continue;
                        string branch=Turn(Yaw(path[0],junction),Yaw(junction,path[i+1]));
                        if(branch==Left || branch==Right)
                        {
                            distance=approach;turn=branch;
                            text=(Mathf.Abs(c.v)>24?"减速":"路口")+Direction(turn);
                        }
                        break;
                    }
                }
            }
            var tint=!race?Pink:(distance<50||now)&&turn!=North?Sun:Mint;
            float width=now?132f:226f;
            Rect box=Box((w-width)/2,pad,width,52);
            Panel(box,Ink,9);
            Icon(turn,box.x+33,box.center.y,35,tint);
            if(!now)Label(Box(box.x+51,pad,82,52),distance>=1000?(distance*.001f).ToString("0.0")+" KM":Mathf.RoundToInt(distance)+" M",27,White,Mid,true);
            Label(Box(box.x+(now?50:135),pad,now?72:82,52),text,17,tint);
        }

        void MountainButton(Rect r)
        {
            bool over=Button(r,"mountain");
            Panel(r,over?Rgb(0x166355):Dark,7);
            Panel(Box(r.x+11,r.center.y-13,27,26),Mint,4);
            if(touch==null)Label(Box(r.x+11,r.center.y-13,27,26),"B",19,Dark,Mid,true);
            else Icon("next",r.x+24,r.center.y,20,Dark);
            Label(Box(r.x+49,r.y,r.width-94,r.height),"直达山脚",17,White,Start);
            Icon("ridge",r.xMax-24,r.center.y,24,Mint);
        }
        void MapRegion(float x,float y,string icon,string title,string subtitle,Color tint)
        {
            Panel(Box(x,y,46,46),Rgb(0x071526,.9f),12);
            Icon(icon,x+23,y+23,26,tint);
            Label(Box(x+62,y,116,46),title,19,White,Start);
            Label(Box(x+172,y,140,46),subtitle,19,tint,End,true);
        }
        void MapSheet(PalmGame g)
        {
            bool race=g.mode=="race";
            float x=w*.5f-500,y=h*.5f-380;
            Rect r=Box(x+352,y,684,760);
            Panel(Box(x-36,y,388,760),Rgb(0x0c1c2d,.98f),9);
            Label(Box(x,y+26,310,28),"P A L M   R U S H",20,Mint,Start,true);
            Label(Box(x-2,y+51,316,65),"全域地图",43,White,Start);
            Panel(Box(x,y+133,313,82),Rgb(0x213548),9);
            Icon("drive",x+26,y+157,21,White);
            Label(Box(x+47,y+139,248,35),Area(g),18,White,Start);
            Icon(race?Finish:"diamond",x+26,y+192,22,race?Sun:Pink);
            Label(Box(x+47,y+174,156,35),race?"下一检查点":"剩余钻石",17,race?Sun:Pink,Start);
            string progress=race?(g.level+1)+" / "+g.gates.Length:(g.gems.Length-g.level)+" / "+g.gems.Length;
            Label(Box(x+179,y+172,116,37),progress,24,White,End,true);
            MapRegion(x,y+247,"spring","翡翠泉","JADE SPRING",Rgb(0x73def3));
            MapRegion(x,y+309,"ridge","翡翠岭","JADE RIDGE",Sun);
            MapRegion(x,y+371,"palm","棕榈村","PALM GROVE",Mint);
            MapRegion(x,y+433,"drive","棕榈湾","PALM BAY",Rgb(0xcbbae6));
            Panel(Box(x,y+505,312,1),Edge);
            Label(Box(x,y+525,324,31),"从城西过桥前往棕榈村。",17,White,Start);
            Label(Box(x,y+555,324,31),"在果园北侧上山，沿山路可到翡翠泉。",16,White,Start);
            if(!race)MountainButton(Box(x,y+608,312,48));
            Option(x,y+676,312,52,"继续驾驶","resume",true);
            if(!paintNow)return;
            BuildRoute(g,path);
            Panel(Expand(r,1),Edge,3);
            map.Draw(r,g,path,true,this);
        }
        void Sheet(PalmGame g)
        {
            Panel(Box(0,0,w,h),Rgb(0x041a2b,.76f));
            float x=w/2,mid=h/2;
            if(g.state=="map")MapSheet(g);
            else if(g.state=="guide")
            {
                Heading("C O N T R O L S","驾驶指南",mid-368);
                float top=mid-258;
                Panel(Box(x-320,top,640,516),Dark,15);
                var controls=touch==null?Controls:TabletControls;
                for(int i=0;i<controls.Length;i+=2)
                {
                    float sx=x-291+(i/2%2)*310,sy=top+20+i/4*39;
                    Panel(Box(sx,sy,82,30),Rgb(0x34546a,.77f),5);
                    Label(Box(sx,sy,82,30),controls[i],15,White);
                    Label(Box(sx+96,sy,173,30),controls[i+1],16,White,Start);
                }
                Panel(Box(x-291,top+344,582,1),Edge);
                GuideRow(top+358,"第一视角",touch!=null?"按视角切换追车、驾驶座和远景。拖动转动视线。":"按 C 依次切换追车、驾驶座和远景。松开鼠标让视线回正。");
                GuideRow(top+394,"限时挑战","在 150 秒内依次通过 "+g.gates.Length+" 个检查点。漂移和过点可补充氮气。");
                GuideRow(top+430,"自由驾驶",(touch!=null?"从地图直达山脚。全域共 ":"B 直达山脚，G 俯瞰河谷。全域共 ")+g.gems.Length+" 枚钻石。");
                GuideRow(top+466,"电台",touch!=null?"按 WAVE 开关电台。":"按 1 / 2 / 3 直达 WAVE、LUSH、SOUL，按 X 切台。");
                Option(x-165,mid+292,330,50,"返回","back",true);
            }
            else if(g.state=="pause")
            {
                Heading(g.mode=="race"?"T I M E   T R I A L":"F R E E   D R I V E","游戏暂停",mid-185);
                Option(x-163,mid-75,326,51,"继续驾驶","resume",true);
                Option(x-163,mid-10,326,51,"重新开始","restart");
                Option(x-163,mid+55,326,51,"驾驶指南","guide");
                Option(x-163,mid+120,326,51,"返回主菜单","menu");
                if(touch!=null && g.mode=="free")Option(x-163,mid+185,326,51,"俯瞰河谷","tour");
            }
            else
            {
                bool won=g.state=="win";
                Heading(won?(g.best==g.elapsed?"N E W   R E C O R D":"F I N I S H"):"T I M E   U P",won?"冲线成功！":"时间到",mid-214);
                Panel(Box(x-264,mid-96,528,104),Dark,10);
                Stat(x-172,mid-84,won?"用时":"检查点",won?TimeLabel(g.elapsed,true):g.level+" / "+g.gates.Length);
                Stat(x,mid-84,won?"最佳纪录":"漂移得分",won?TimeLabel(g.best,true):Mathf.Max(0,g.drive.points).ToString());
                Stat(x+172,mid-84,"最高时速",g.maxSpeed+" KM/H");
                Option(x-165,mid+40,330,50,"再跑一次","race",true);
                Option(x-165,mid+104,330,50,"自由驾驶",g.beach?"beach":"city");
                Option(x-165,mid+168,330,50,"返回主菜单","menu");
            }
        }
        void Heading(string eyebrow,string title,float top)
        {
            Label(Box(w*.5f-280,top,560,34),eyebrow,20,Mint,Mid,true);
            Label(Box(w*.5f-280,top+30,560,61),title,44,White);
        }
        void GuideRow(float y,string title,string body)
        {
            Label(Box(w*.5f-291,y,92,30),title,16,Mint,Start);
            Label(Box(w*.5f-203,y,498,30),body,15,White,Start);
        }
        void Stat(float x,float y,string label,string number)
        {
            Label(Box(x-79,y,158,32),label,16,Mint);
            Label(Box(x-79,y+28,158,46),number,32,White,Mid,true);
        }

        // A small software rasterizer keeps text-independent icons sharp at Retina scale.
        sealed class Raster
        {
            public readonly int width,height;
            public readonly Color32[] data;
            public readonly Texture2D image;
            public Raster(int n,bool mip=false,int rows=0)
            {
                width=n;height=rows>0?rows:n;
                data=new Color32[width*height];
                image=new Texture2D(width,height,TextureFormat.RGBA32,mip);
                image.wrapMode=TextureWrapMode.Clamp;
                image.filterMode=mip?FilterMode.Trilinear:FilterMode.Bilinear;
            }
            public void Disc(float x,float y,float radius,Color32 color,bool diamond=false)
            {
                int left=Math.Max(0,(int)(x-radius)),right=Math.Min(width-1,(int)(x+radius));
                int top=Math.Max(0,(int)(y-radius)),bottom=Math.Min(height-1,(int)(y+radius));
                for(int j=top;j<=bottom;j++)
                {
                    float dy=j-y;
                    int row=(height-1-j)*width;
                    for(int i=left;i<=right;i++)
                    {
                        float dx=i-x;
                        if(diamond?Math.Abs(dx)+Math.Abs(dy)<radius:dx*dx+dy*dy<=radius*radius)data[row+i]=color;
                    }
                }
            }
            public void Line(Vector2 a,Vector2 b,float radius,Color32 color)
            {
                if((a.x<-radius&&b.x<-radius)||(a.y<-radius&&b.y<-radius)||
                    (a.x>width+radius&&b.x>width+radius)||(a.y>height+radius&&b.y>height+radius))return;
                float distance=Vector2.Distance(a,b);
                int steps=Math.Max(1,(int)(distance/Mathf.Max(1,radius*.55f)));
                float dx=(b.x-a.x)/steps,dy=(b.y-a.y)/steps;
                for(int i=0;i<=steps;i++)Disc(a.x+i*dx,a.y+i*dy,radius,color);
            }
            public void Upload(bool final=false)
            {
                image.SetPixels32(data);image.Apply(final,final);
            }
        }
        void BuildIcons()
        {
            var r=new Raster(96,true);
            void Trace(params float[] points)
            {
                for(int i=2;i<points.Length;i+=2)
                    r.Line(new Vector2(points[i-2],points[i-1])*4,new Vector2(points[i],points[i+1])*4,4.5f,White);
            }
            void Ring(float x,float y,float radius)
            {
                for(int i=0;i<64;i++)
                {
                    float a=i*2*Mathf.PI/64;
                    r.Disc((x+radius*Mathf.Cos(a))*4,(y+radius*Mathf.Sin(a))*4,4,White);
                }
            }
            void Save(string key)
            {
                r.Upload(true);icons.Add(key,r.image);r=new Raster(96,true);
            }
            Trace(12,21,12,3,4,11);Trace(12,3,20,11);Save(North);
            Trace(20,21,20,13,19,10,17,9,3,9,9,3);Trace(3,9,9,15);Save(Left);
            Trace(4,21,4,13,5,10,7,9,21,9,15,3);Trace(21,9,15,15);Save(Right);
            Trace(19,21,19,8,17,5,14,3,9,3,6,5,5,8,5,17,1.5f,13);Trace(5,17,10,13);Save(Back);
            Trace(4,22,4,3,9,2,16,5,21,4,21,15,16,16,9,13,4,14);
            Trace(9,3,9,13);Trace(16,5,16,15);Trace(4,9,9,8,16,10,21,9);Save(Finish);
            Trace(3,12,21,12,14,5);Trace(21,12,14,19);Save("next");
            Trace(21,12,3,12,10,5);Trace(3,12,10,19);Save("prev");
            Trace(3,10,7,4,17,4,21,10,12,21,3,10,21,10);Trace(8,10,12,21,16,10);Save("diamond");
            Trace(7,21,10,14,12,7,6,8,3,12,4,7,8,5,12,7,10,3,6,2);
            Trace(12,7,15,3,20,2,16,5,12,7,18,7,22,11,17,9,12,7,16,10,17,15,12,7);
            Trace(2,22,21,22);Save("palm");
            Trace(2,20,10,4,15,14,18,9,23,20,2,20);Trace(7,11,10,13,13,10);Save("ridge");
            Trace(12,2,5,12,5,16,8,20,12,21,16,20,19,16,19,12,12,2);
            Trace(8,14,9,16,11,17);Save("spring");
            Ring(12,12,10);Ring(12,12,2);Trace(3,9,8,8,16,8,21,9);Trace(3,11,8,14,10,21);Trace(21,11,16,14,14,21);Save("drive");
            Trace(3,7,7,7,9,4,15,4,17,7,21,7,22,8,22,19,21,20,3,20,2,19,2,8,3,7);Ring(12,13,4);Save("camera");
            Trace(9,4,4,4,4,9);Trace(15,4,20,4,20,9);Trace(4,15,4,20,9,20);Trace(20,15,20,20,15,20);Save("expand");
            Trace(8,5,8,19,9,19,9,5);Trace(15,5,15,19,16,19,16,5);Save("pause");
            foreach(bool sound in new[]{true,false})
            {
                Trace(10,4,5,9,2,9,2,15,5,15,10,20,10,4);
                if(sound){Trace(14,8,16,12,14,16);Trace(18,5,20,8,21,12,20,16,18,19);}
                else {Trace(15,9,21,15);Trace(21,9,15,15);}
                Save(sound?"sound":"mute");
            }
            Trace(10,2,5,13,11,13,9,22,19,9,13,9,17,2,10,2);Save("bolt");
            UnityEngine.Object.Destroy(r.image);
        }

        sealed class MapView
        {
            // A 248 m map rotated 45 degrees can reach another 176 m beyond the outer road.
            const int Width=1856, Height=1920, OriginX=1472, OriginZ=1344;
            Color32[] background;
            Raster mini,full;
            float updated=-1;
            bool previousFull;
            Vector2 focus,mid;
            float scale,cos,sin;
            static readonly Color32 Water=Rgb(0x347e95), Sand=Rgb(0xceb993), Road=Rgb(0x79748c), Building=Rgb(0x38334e),
                Stripe=Rgb(0xaaa6bf), Coast=Rgb(0x61abac), Ramp=Rgb(0xebdfc2), Walk=Rgb(0xa4b18a), Lot=Rgb(0x716982),
                Wall=Rgb(0x241f39), Verge=Rgb(0x586878), Kerb=Rgb(0x998fa8), Rim=Rgb(0x88a6ad),
                Land=Rgb(0x19203a), Gem=Rgb(0xff237b), Pin=Rgb(0xffd453), Black=Rgb(0x190d33), Hut=Rgb(0x337874),
                Field=Rgb(0x3f6a63), Grass=Rgb(0x477769), Grove=Rgb(0x507d67), Bank=Rgb(0x76a794),
                Canal=Rgb(0x2b98b6), Lane=Rgb(0xc2bcaa), Shoulder=Rgb(0x334f50), Bridge=Rgb(0xffedbb),
                River=Rgb(0x3dafd5), Rapids=Rgb(0xadf4fb), Summit=Rgb(0xeaddc0);
            static readonly Vector2[] waterways={new Vector2(-807,-1049),new Vector2(-757,-922),
                new Vector2(-736,-668),new Vector2(-768,-391)};
            static readonly string[] fallNames={"翡翠泉","上游瀑布","中游瀑布","下游瀑布"};
            static Vector2 Callout(int i)
            {
                return new Vector2(-355,i==3?-475:waterways[i].y);
            }
            static Color32 Tile(int x,int z,float surf)
            {
                if(x>surf+5)return Water;
                int az=Math.Abs(z);
                if(x< -383)
                {
                    if(x< -1275 || z< -155 || z>352)return Land;
                    if(x<= -1274 || z>=351)return Rim;
                    if(x>= -637 && x<= -609)return Canal;
                    if(x>= -640 && x<= -606)return Bank;
                    int parcel=(x+1275)/79+((z+155)/63)*7;
                    return parcel%5==1?Grove:parcel%3==0?Field:Grass;
                }
                if(x<= -370 && Math.Abs(z-180)<=8)return Verge;
                if(az>386||(x>=17&&az>371))return Land;
                if(az>=385||x<=-382)return Rim;
                int u=(x+450)%90, v=(z+450)%90;
                if(x>=9)
                {
                    if(x<38&&(v<7||v>=84))return Ramp;
                    if(x<17)return Walk;
                    if(x>surf-5)return Coast;
                    if(x>36&&x<46&&(Math.Abs(z+303)<4||Math.Abs(z+116)<4||Math.Abs(z-148)<4||Math.Abs(z-304)<4))return Hut;
                    return Sand;
                }
                if(az>370||x< -370)return Verge;
                if(u==0||v==0)return Stripe;
                if(u<9||u>81||v<9||v>81)return Road;
                if(u==9||u==81||v==9||v==81)return Kerb;
                return Lot;
            }
            void PaintRelief(Vector3[] river)
            {
                // Sample a 20 m grid once. Interpolate the heights and apply
                // slope shading and contour lines without querying every pixel.
                const int step=20,nx=46,nz=51;
                var height=new float[nx*nz];
                for(int j=0;j<nz;j++)for(int i=0;i<nx;i++)
                    height[j*nx+i]=Drive.Ground(Mathf.Min(-383,-1275+i*step),-1150+j*step);
                // Compute illumination at shared vertices, so transitions
                // between adjacent cells have no visible seams.
                var light=new float[height.Length];
                for(int j=0;j<nz;j++)for(int i=0;i<nx;i++)
                {
                    int k=j*nx+i;
                    float dx=height[i==nx-1?k:k+1]-height[i==0?k:k-1];
                    float dz=height[j==nz-1?k:k+nx]-height[j==0?k:k-nx];
                    light[k]=Mathf.Clamp(1.25f*dx+dz,-26,30);
                }
                for(int j=0;j<nz-1;j++)for(int i=0;i<nx-1;i++)
                {
                    int k=j*nx+i;
                    float a=height[k],b=height[k+1],c=height[k+nx],d=height[k+nx+1];
                    for(int v=0;v<step;v++)
                    {
                        int z=-1150+j*step+v;
                        if(z>=-155)break;
                        float t=v/(float)step;
                        float level=a+(c-a)*t;
                        float slope=(b+(d-b)*t-level)/step;
                        float left=light[k]+(light[k+nx]-light[k])*t;
                        float right=light[k+1]+(light[k+nx+1]-light[k+1])*t;
                        int row=(z+OriginZ)*Width+OriginX;
                        for(int u=0;u<step;u++)
                        {
                            int x=-1275+i*step+u;
                            if(x> -383)break;
                            if(x<= -1274 || x>= -384 || z<= -1149){background[row+x]=Rim;continue;}
                            float h=level+slope*u;
                            float tone=Mathf.Clamp01(h/228);
                            float shade=left+(right-left)*u/step;
                            if(h>12 && Mathf.Abs(h-18*Mathf.Round(h/18))<.7f)shade-=13;
                            background[row+x]=new Color32((byte)(56+108*tone+shade),
                                (byte)(107+51*tone+shade),(byte)(86+45*tone+shade),255);
                        }
                    }
                }
                if(river==null || river.Length<2)return;
                int segment=0;
                for(int z=Mathf.Max(-1150,Mathf.CeilToInt(river[0].y));z<=-155;z++)
                {
                    while(segment<river.Length-2 && river[segment+1].y<z)segment++;
                    Vector3 a=river[segment],b=river[segment+1];
                    var p=Vector3.Lerp(a,b,Mathf.InverseLerp(a.y,b.y,z));
                    bool falls=Math.Abs(z+391)<4 || Math.Abs(z+668)<4 || Math.Abs(z+922)<4;
                    int xmin=Mathf.Max(-1275,Mathf.FloorToInt(p.x-p.z)-2);
                    int xmax=Mathf.Min(-383,Mathf.CeilToInt(p.x+p.z)+2);
                    for(int x=xmin;x<=xmax;x++)
                    {
                        float edge=p.z-Mathf.Abs(x-p.x);
                        background[(z+OriginZ)*Width+x+OriginX]=edge<1?Bank:falls?Rapids:z< -185?River:Canal;
                    }
                }
            }
            void PaintTurnaround(Vector2 end)
            {
                int cx=Mathf.RoundToInt(end.x),cz=Mathf.RoundToInt(end.y);
                for(int z=cz-18;z<=cz+18;z++)for(int x=cx-18;x<=cx+18;x++)
                {
                    float d=(x-end.x)*(x-end.x)+(z-end.y)*(z-end.y);
                    if(d>18*18 || (uint)(x+OriginX)>=Width || (uint)(z+OriginZ)>=Height)continue;
                    background[(z+OriginZ)*Width+x+OriginX]=d<15.5f*15.5f?Summit:Shoulder;
                }
            }
            // Draw each road segment into the world atlas, with a dark shoulder
            // and a warm bridge deck visible above the blue canal.
            void PaintRoad(Vector2[] road,float halfWidth=4f)
            {
                if(road==null)return;
                for(int layer=0;layer<2;layer++)
                for(int i=1;i<road.Length;i++)
                {
                    var a=road[i-1];var b=road[i];var segment=b-a;
                    float radius=halfWidth+(layer==0?2.2f:0),inverse=1f/Mathf.Max(.001f,segment.sqrMagnitude);
                    int x0=Mathf.Max(-OriginX,Mathf.CeilToInt(Mathf.Min(a.x,b.x)-radius));
                    int x1=Mathf.Min(Width-OriginX-1,Mathf.FloorToInt(Mathf.Max(a.x,b.x)+radius));
                    int z0=Mathf.Max(-OriginZ,Mathf.CeilToInt(Mathf.Min(a.y,b.y)-radius));
                    int z1=Mathf.Min(Height-OriginZ-1,Mathf.FloorToInt(Mathf.Max(a.y,b.y)+radius));
                    for(int z=z0;z<=z1;z++)for(int x=x0;x<=x1;x++)
                    {
                        Vector2 p=new Vector2(x,z)-a;
                        p-=segment*Mathf.Clamp01(Vector2.Dot(p,segment)*inverse);
                        if(p.sqrMagnitude<=radius*radius)
                            background[(z+OriginZ)*Width+x+OriginX]=layer==0?Shoulder:Math.Abs(x+623)<=40?Bridge:Lane;
                    }
                }
            }
            void EnsureTiles(PalmGame g)
            {
                if(background!=null)return;
                background=new Color32[Width*Height];
                for(int y=0;y<Height;y++)
                {
                    int z=y-OriginZ;
                    float surf=Drive.Coast(z);
                    for(int x=0;x<Width;x++)background[y*Width+x]=Tile(x-OriginX,z,surf);
                }
                PaintRelief(g.MountainRiver);
                PaintRoad(g.CountryRoad);
                PaintRoad(g.MountainRoad,5.3f);
                if(g.MountainRoad!=null && g.MountainRoad.Length>0)
                    PaintTurnaround(g.MountainRoad[g.MountainRoad.Length-1]);
                // Rasterize the collision footprints only once. The remaining spaces,
                // including the narrow lanes between neighbouring buildings, stay open.
                var city=g.City;
                if(city==null)return;
                foreach(var b in city)
                {
                    float min=b.x<CityEdge?3:20;
                    if(b.w<min || b.d<min)continue;
                    float hx=b.w*.5f,hz=b.d*.5f,r=Mathf.Clamp(b.r,0,Mathf.Min(hx,hz));
                    int x0=Mathf.CeilToInt(b.x-hx),x1=Mathf.FloorToInt(b.x+hx);
                    int z0=Mathf.CeilToInt(b.z-hz),z1=Mathf.FloorToInt(b.z+hz);
                    for(int z=z0;z<=z1;z++)for(int x=x0;x<=x1;x++)
                    {
                        float dx=Mathf.Abs(x-b.x)-hx+r,dz=Mathf.Abs(z-b.z)-hz+r;
                        float distance=Mathf.Min(Mathf.Max(dx,dz),0)-r+
                            Mathf.Sqrt(Mathf.Max(0,dx)*Mathf.Max(0,dx)+Mathf.Max(0,dz)*Mathf.Max(0,dz));
                        if(distance>0)continue;
                        if((uint)(x+OriginX)<Width && (uint)(z+OriginZ)<Height)
                            background[(z+OriginZ)*Width+x+OriginX]=distance> -1.45f?Wall:Building;
                    }
                }
            }
            Vector2 Project(Vector2 p)
            {
                p-=focus;
                return mid+new Vector2(scale*(p.x*cos-p.y*sin),scale*(p.x*sin+p.y*cos));
            }
            void Refresh(Raster r,PalmGame g,List<Vector2> route,bool big)
            {
                EnsureTiles(g);
                var c=g.drive;
                mid=new Vector2(r.width*.5f,r.height*.5f);
                scale=big?r.width/1476f:r.width/248f;
                focus=big?new Vector2(-590,-380):new Vector2(c.x,c.z);
                float heading=big?0:c.yaw;
                cos=Mathf.Cos(heading);sin=Mathf.Sin(heading);
                // Rotate only the visible map patch. Source north is -Z.
                float stepX=cos/scale,stepZ=-sin/scale;
                for(int j=0;j<r.height;j++)
                {
                    float x=focus.x+OriginX+.5f+(-mid.x*cos+(j-mid.y)*sin)/scale;
                    float z=focus.y+OriginZ+.5f+(mid.x*sin+(j-mid.y)*cos)/scale;
                    int row=(r.height-1-j)*r.width;
                    for(int i=0;i<r.width;i++,x+=stepX,z+=stepZ)
                        r.data[row+i]=(uint)(int)x<Width && (uint)(int)z<Height?background[(int)z*Width+(int)x]:Land;
                }
                for(int i=0;i<waterways.Length;i++)
                {
                    var p=Project(waterways[i]);
                    if(big)
                    {
                        var end=Project(Callout(i));
                        r.Line(p,end,1.45f,Rgb(0x84c6cb));
                        r.Disc(end.x,end.y,4,Rapids);
                    }
                    float radius=big?(i==0?11:8):6;
                    r.Disc(p.x,p.y,radius+2,Shoulder);
                    r.Disc(p.x,p.y,radius,Rapids);
                    r.Disc(p.x,p.y,radius*.56f,Canal);
                }
                bool race=g.mode=="race";
                if(race&&g.level<g.gates.Length)
                {
                    int startCount=route.Count;
                    for(int i=g.level+1;i<g.gates.Length;i++)route.Add(g.gates[i]);
                    for(int layer=0;layer<2;layer++)
                    {
                        Color32 color=layer==0?Rgb(0x176365):Rgb(0x5affe1);
                        for(int i=1;i<route.Count;i++) r.Line(Project(route[i-1]),Project(route[i]),layer==0?(big?5:3):(big?3:1.65f),color);
                    }
                    route.RemoveRange(startCount,route.Count-startCount);
                    for(int i=g.level;i<g.gates.Length;i++)
                    {
                        Vector2 p=Project(g.gates[i]);
                        bool next=i==g.level;
                        float radius=(big?1:.72f)*(next?14:7);
                        r.Disc(p.x,p.y,radius+2,Black);
                        r.Disc(p.x,p.y,radius,next?Pin:i==g.gates.Length-1?Gem:(Color32)Rgb(0x5affe1));
                        if(next)r.Disc(p.x,p.y,radius*.48f,Black);
                    }
                }
                else if(!race)
                {
                    if(route.Count>1 && (c.x<CityEdge || route[route.Count-1].x<CityEdge))
                    {
                        for(int i=1;i<route.Count;i++)
                            r.Line(Project(route[i-1]),Project(route[i]),big?2.6f:2.1f,Rgb(0xff6b9f));
                    }
                    for(int i=0;i<g.gems.Length;i++)
                    {
                        if(g.taken[i])continue;
                        Vector2 p=Project(g.gems[i]);
                        r.Disc(p.x,p.y,big?18:8,White,true);
                        r.Disc(p.x,p.y,big?14:6,Gem,true);
                    }
                }
                if(!big)
                {
                    foreach(var vehicle in c.traffic)
                    {
                        var p=Project(new Vector2(vehicle.x,vehicle.z));
                        r.Disc(p.x,p.y,3.3f,Black);r.Disc(p.x,p.y,2.3f,Rgb(0xe7ccef));
                    }
                    // Mark where this road leaves the mini-map, even around a bend.
                    for(int i=1;i<route.Count;i++)
                    {
                        var d=route[i]-focus;
                        if(d.sqrMagnitude<=102*102)continue;
                        var start=route[i-1]-focus;
                        var dir=(d-start).normalized;
                        float t=Vector2.Dot(start,dir);
                        float along=Mathf.Sqrt(Mathf.Max(0,t*t+102*102-start.sqrMagnitude))-t;
                        var p=Project(focus+start+dir*along);
                        r.Disc(p.x,p.y,7,White);r.Disc(p.x,p.y,5,race?Pin:Gem);
                        break;
                    }
                }
                var center=Project(new Vector2(c.x,c.z));
                float a=big?c.yaw:0;
                var forward=new Vector2(-Mathf.Sin(a),-Mathf.Cos(a));
                var side=new Vector2(-forward.y,forward.x);
                for(int layer=0;layer<2;layer++)
                {
                    float radius=(big?26:13)*(layer==0?1.25f:1);
                    Color shade=layer==0?(Color)Black:White;
                    for(float t=0;t<=1;t+=.022f)
                    {
                        Vector2 tip=center+forward*radius;
                        Vector2 rear=center-forward*radius*(.52f+.23f*t);
                        r.Line(tip,rear+side*(radius*t*.68f),1f,shade);
                        r.Line(tip,rear-side*(radius*t*.68f),1f,shade);
                    }
                }
                r.Upload();
            }
            public void Draw(Rect rect,PalmGame g,List<Vector2> route,bool big,CoastHud hud)
            {
                if(big && full==null)full=new Raster(1476,false,1640);
                if(!big && mini==null)mini=new Raster(320);
                var r=big?full:mini;
                if(updated<0 || previousFull!=big || (!big&&Time.unscaledTime-updated>(PalmGame.Tablet?.12f:.05f)))
                {
                    Refresh(r,g,route,big);
                    updated=Time.unscaledTime;previousFull=big;
                }
                GUI.DrawTexture(rect,r.image);
                if(big)
                {
                    float metres=rect.width/1476f;
                    for(int i=0;i<waterways.Length;i++)
                    {
                        Vector2 p=rect.position+Project(Callout(i))*metres;
                        hud.Label(Box(p.x+12,p.y-17,148,34),fallNames[i],i==0?21:16,i==0?White:(Color)Rapids,Start);
                        if(i==0)hud.Label(Box(p.x+87,p.y-17,72,34),"228 M",22,Mint,Start,true);
                    }
                    hud.Panel(Box(rect.xMax-52,rect.y+24,35,58),Ink,15);
                    hud.Icon(North,rect.xMax-35,rect.y+42,20,White);
                    hud.Label(Box(rect.xMax-52,rect.y+51,35,28),"北",15,White);
                    // Scale corresponds to the same 1 m / pixel source as the roads.
                    float x=rect.x+30,y=rect.yMax-18;
                    hud.Panel(Box(x,y,200*metres,2),White);
                    for(int k=0;k<3;k++)hud.Panel(Box(x+100*metres*k,y-5,2,7),White);
                    hud.Label(Box(x+200*metres+10,y-14,62,25),"200 M",17,White,Start,true);
                }
                else
                {
                    var p=rect.center+new Vector2(sin,-cos)*(rect.width*.425f);
                    Rect compass=Box(p.x-10,p.y-10,20,20);
                    hud.Panel(compass,Ink,10);hud.Label(compass,"N",14,White,Mid,true);
                    if(!PalmGame.Tablet && g.drive.x<CityEdge && g.view==1)
                    {
                        Rect zone=Box(rect.x,rect.y-34,rect.width,27);
                        hud.Panel(zone,Ink,5);hud.Label(zone,Area(g),15,White);
                    }
                }
            }
            public void Dispose()
            {
                if(full!=null)UnityEngine.Object.Destroy(full.image);
                if(mini!=null)UnityEngine.Object.Destroy(mini.image);
                full=mini=null;background=null;
            }
        }
    }
}

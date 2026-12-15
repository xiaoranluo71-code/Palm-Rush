using System.Collections.Generic;
using UnityEngine;

namespace PalmRush
{
    // Hit rectangles come from the HUD's most recent repaint. Coordinates are
    // in HUD points, with the origin at top left. Camera motion uses pixels.
    internal sealed class PalmTouch
    {
        struct Target
        {
            internal Rect box;
            internal string name;
        }
        readonly List<Target> targets = new List<Target>(24);
        readonly Dictionary<int,string> fingers = new Dictionary<int,string>(8);
        float scale;
        int height;
        string state;
        const int Mouse = int.MinValue;
        public bool Gas, Brake, Drift, Nitro, Looking, BeginLook;
        public float Steering;
        public Vector2 LookPoint;
        public string Pressed;

        public void BeginLayout(string screen,float factor)
        {
            // Keep held pedals and steering through render-resolution changes.
            if(screen!=state)Reset();
            state=screen;
            scale=factor;
            height=Screen.height;
            targets.Clear();
        }
        public bool Register(Rect r,string name)
        {
            targets.Add(new Target{box=r,name=name});
            return name==Pressed;
        }
        public void Reset()
        {
            fingers.Clear();
            Release();
        }
        void Release()
        {
            Gas=Brake=Drift=Nitro=Looking=BeginLook=false;
            Steering=0;
            Pressed=null;
        }
        Target Hit(Vector2 p)
        {
            for(int i=targets.Count-1;i>=0;i--)
                if(targets[i].box.Contains(p))return targets[i];
            return default;
        }
        static bool Pedal(string key)
        {
            return key=="gas"||key=="brake"||key=="drift"||key=="nitro";
        }
        string Sample(int id,Vector2 screen,bool start,bool end,bool cancelled)
        {
            Vector2 p=new Vector2(screen.x,height-screen.y)/scale;
            Target hit=Hit(p);
            if(start)fingers[id]=hit.name??(state=="drive"?"look":"");
            if(!fingers.TryGetValue(id,out string held))return null;
            if(end || cancelled)
            {
                fingers.Remove(id);
                if(!cancelled && held==hit.name && held!="steer" && !Pedal(held))return held;
                return null;
            }
            if(held=="steer")
            {
                foreach(var target in targets)
                {
                    if(target.name!="steer")continue;
                    float offset=target.box.center.x-p.x;
                    Steering=Mathf.Sign(offset)*Mathf.InverseLerp(11,target.box.width*.34f,Mathf.Abs(offset));
                    break;
                }
            }
            else if(Pedal(held))
            {
                // Slide across adjacent pedals without ever firing a menu action.
                switch(hit.name){
                    case "gas": Gas=true;break;
                    case "brake": Brake=true;break;
                    case "nitro": Nitro=Gas=true;break;
                    case "drift": Drift=true;break;
                }
            }
            else if(held=="look" && !Looking)
            {
                Looking=true;BeginLook=start;LookPoint=screen;
            }
            else if(held==hit.name)Pressed=held;
            return null;
        }
        public string Poll(string activeState)
        {
            Release();
            if(state!=activeState || scale<=0){Reset();return null;}
            string command=null;
            int count=Input.touchCount;
            if(count>0)
            {
                fingers.Remove(Mouse);
                for(int i=0;i<count;i++)
                {
                    Touch t=Input.GetTouch(i);
                    string action=Sample(t.fingerId,t.position,t.phase==TouchPhase.Began,
                        t.phase==TouchPhase.Ended,t.phase==TouchPhase.Canceled);
                    if(action!=null)command=action;
                }
            }
            else if(Input.GetMouseButton(0)||Input.GetMouseButtonUp(0))
                command=Sample(Mouse,Input.mousePosition,Input.GetMouseButtonDown(0),Input.GetMouseButtonUp(0),false);
            else fingers.Clear();
            return command;
        }
    }
}

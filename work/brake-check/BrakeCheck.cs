using UnityEngine;
using System.Collections;
using System.IO;
using System.Reflection;
namespace PalmRush {
public sealed class BrakeCheck : MonoBehaviour {
    const BindingFlags priv=BindingFlags.NonPublic | BindingFlags.Instance;
    const int W=1440,H=900;
    PalmGame g; Camera cam; CoastWorld world; Material body;
    RenderTexture target; Texture2D tex;
    int failures; string output;
    [RuntimeInitializeOnLoadMethod(RuntimeInitializeLoadType.AfterSceneLoad)]
    static void Boot(){
        Application.runInBackground=true;AudioListener.volume=0;
        new GameObject("Brake light test").AddComponent<BrakeCheck>();
    }
    void Update(){if(Time.realtimeSinceStartup>55)Application.Quit(3);}
    void Check(bool pass,string what){
        if(!pass)failures++;
        Debug.Log("PAINT "+(pass?"PASS ":"FAIL ")+what);
    }
    Color32[] Render(bool hand,string name=null) {
        var d=g.drive;
        d.Tick(1f/120f,0,false,false,hand,false);
        world.Instruments(d,false);
        if(d.brake!=hand)throw new System.Exception("brake input");
        if(!d.truck&&Mathf.Abs(body.GetFloat("_Glow")-(hand?2.2f:0))>.001f)throw new System.Exception("brake material");
        RenderTexture prev=RenderTexture.active;
        cam.targetTexture=target;
        cam.Render();
        RenderTexture.active=target;
        tex.ReadPixels(new Rect(0,0,W,H),0,0,false);
        tex.Apply(false);
        RenderTexture.active=prev;
        cam.targetTexture=null;
        if(name!=null)File.WriteAllBytes(Path.Combine(output,name+".png"),tex.EncodeToPNG());
        return tex.GetPixels32();
    }
    static int Delta(Color32 a,Color32 b) {return Mathf.Max(Mathf.Abs(a.r-b.r),Mathf.Max(Mathf.Abs(a.g-b.g),Mathf.Abs(a.b-b.b)));}
    void Compare(string label,bool old,bool keep){
        var start=Render(false,keep?label+"-coast":null);
        var stop=Render(true,keep?label+"-brake":null);
        var end=Render(false,keep?label+"-release":null);
        int diff=0,lamp=0,white=0,unstable=0,paint=0,paintChanged=0,other=0;
        for(int y=0;y<500;y++)for(int x=450;x<990;x++){
            int j=y*W+x;var a=start[j];var b=stop[j];
            if(Delta(a,end[j])>3)unstable++;
            bool yellow=a.r>128 && a.r>a.b+47 && a.g>a.b+26 && a.g>a.r*.61f && a.r>a.g+10;
            if(yellow)paint++;
            if(Delta(a,b)<=3)continue;
            diff++;
            if(yellow)paintChanged++;
            if(b.r>246&&b.b>246&&b.g>246&&a.b<200)white++;
            if((a.r>a.g+15 && a.r>a.b+12 || b.r>b.g+15 && b.r>b.b+12) && b.r>=a.r && b.g>=a.g && b.b>=a.b)lamp++;
            else other++;
        }
        Debug.Log("PAINT "+label+" changed="+diff+" toWhite="+white+" brightRed="+lamp+" other="+other+" yellow="+paint+" yellowChanged="+paintChanged+" releaseDiff="+unstable);
        if(old)Check(white>3000&&paintChanged>3000,"reproduced white flash");
        else Check(white==0&&lamp>30&&other<25&&unstable<10&&(label!="After"||paintChanged<10&&paint>3000),label+" body stable and lights respond");
    }
    IEnumerator Start(){
        yield return new WaitForSecondsRealtime(.8f);
        output=System.Environment.GetEnvironmentVariable("BRAKE_TEST");
        g=Object.FindAnyObjectByType<PalmGame>();
        g.paint=2;g.drive.truck=false;g.view=0;g.Act("city");
        yield return new WaitForSecondsRealtime(.55f);
        yield return new WaitForEndOfFrame();
        g.enabled=false;
        cam=Camera.main;
        world=(CoastWorld)typeof(PalmGame).GetField("world",priv).GetValue(g);
        foreach(var r in world.Get("Coupe/Body").GetComponentsInChildren<MeshRenderer>())if(r.sharedMaterial.GetFloat("_Kinds")>.5f)body=r.sharedMaterial;
        target=new RenderTexture(W,H,24,RenderTextureFormat.ARGB32){antiAliasing=4};
        target.Create();
        tex=new Texture2D(W,H,TextureFormat.RGB24,false);
        var fixedShader=body.shader;
        body.shader=Resources.Load<Shader>("OldCoast");
        Compare("Before",true,true);
        body.shader=fixedShader;
        Compare("After",false,true);
        for(int i=0;i<g.palette.Length;i++){
            if(i==2)continue;
            world.Paint(g.palette[i]); Compare("CoupePaint"+i,false,false);
        }
        world.Paint(g.palette[2]);
        var car=world.Get("Coupe");
        var damage=(CarDamage)typeof(PalmGame).GetField("coupeDamage",priv).GetValue(g);
        damage.Strike(car.TransformPoint(.76f,.75f,-2.29f),-car.forward,21f);
        Compare("Dented",false,false);
        g.drive.truck=true; g.Act("city");
        Compare("Pickup",false,false);
        Debug.Log("PAINT FINISHED failures="+failures);
        target.Release();Destroy(tex);
        Application.Quit(failures>0?1:0);
    }
}
}

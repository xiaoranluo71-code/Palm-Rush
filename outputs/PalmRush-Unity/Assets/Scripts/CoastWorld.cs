using System;
using System.Collections.Generic;
using System.IO;
using System.IO.Compression;
using UnityEngine;
using UnityEngine.Rendering;

namespace PalmRush
{
    // Geometry is stored once per unique vehicle; the traffic pool shares the meshes.
    // Each block has 12 little-endian floats per vertex followed by 32-bit indices.
    [Serializable] public sealed class WorldData
    {
        public MeshBlock[] parts;
        public Art[] art;
        public List<Obstacle> obstacles,parked,city;
        public BeachItem[] beachItems;
        public Vector2[] gates,gems;
        public Vector2[] countryRoad;
        public int countryLoop;
        public Vector2[] mountainRoad;
        public float[] mountainAltitudes;
        public Vector3[] mountainRiver;
        public int mountainFork;
        public int[] parkingModels;
    }
    [Serializable] public sealed class MeshBlock
    {
        public string model,part,role,map;
        public float alpha,cut,metal,rough;
        public bool shadow,add,unlit,kind,lines;
        public int n,k;
    }
    [Serializable] public sealed class Art {public string name;public bool repeat;}
    public sealed class CoastWorld:IDisposable
    {
        readonly Transform root;
        public readonly WorldData data;
        public readonly RenderTexture mirrors;
        public Mesh sand {get;private set;}
        public Mesh breakwater {get;private set;}
        // Furniture, the resort atlas and each set of enamel signs use
        // different surfaces. Share each finish across its moving pieces.
        readonly Dictionary<string,Material> beachSurfaces=new Dictionary<string,Material>();
        readonly Dictionary<string,Material> groveSurfaces=new Dictionary<string,Material>();
        readonly List<(Renderer renderer, Bounds box)> groveTiles=new List<(Renderer,Bounds)>();
        readonly List<(Renderer renderer, Bounds box, float distance)> ridgeTiles=new List<(Renderer,Bounds,float)>();
        Vector2 lastEye=new Vector2(9000,9000);
        public void StreamGrove(float x, float z)
        {
            var pos=new Vector2(x,z);
            if((pos-lastEye).sqrMagnitude<225)return;
            lastEye=pos;
            var p=new Vector3(x,1,-z);
            foreach(var tile in groveTiles)
                tile.renderer.enabled=tile.box.SqrDistance(p)<590*590;
            foreach(var tile in ridgeTiles)
                tile.renderer.enabled=tile.box.SqrDistance(p)<tile.distance*tile.distance;
        }
        readonly Dictionary<string,Transform> nodes=new Dictionary<string,Transform>();
        readonly List<UnityEngine.Object> assets=new List<UnityEngine.Object>();
        readonly Dictionary<string,Texture2D> textures=new Dictionary<string,Texture2D>();
        readonly List<Material> paints=new List<Material>(),dials=new List<Material>();
        readonly List<(Material screen, Texture wave)> tuners=new List<(Material,Texture)>();
        readonly List<GameObject> radios=new List<GameObject>(),rearScreens=new List<GameObject>();
        Material brake,reverse,tail;
        public Transform Get(string key){return nodes[key];}
        public static Transform Child(Transform parent,string name)
        {
            var t=new GameObject(name).transform;
            t.SetParent(parent,false);
            return t;
        }
        Transform GetGroup(string model,string part)
        {
            if(!nodes.TryGetValue(model,out var m)) nodes[model]=m=Child(root,model);
            var key=model+"/"+part;
            if(!nodes.TryGetValue(key,out var p))nodes[key]=p=Child(m,part);
            return p;
        }
        T Keep<T>(T x) where T:UnityEngine.Object {assets.Add(x);return x;}
        public Texture2D ArtTexture(string name)
        {
            if(string.IsNullOrEmpty(name))return Texture2D.whiteTexture;
            if(!textures.TryGetValue(name,out var t))
            {
                t=Resources.Load<Texture2D>("Art/"+name);
                if(!t)throw new InvalidDataException("Missing texture: "+name);
                textures.Add(name,t);
            }
            return t;
        }
        public Material Create(string name)
        {
            var shader=Resources.Load<Shader>(name);
            if(!shader||!shader.isSupported)throw new InvalidOperationException("Missing or unsupported shader: "+name);
            return Keep(new Material(shader){name=name});
        }
        public CoastWorld(Transform parent)
        {
            root=parent;
            data=JsonUtility.FromJson<WorldData>(Resources.Load<TextAsset>("SceneData").text);
            mirrors=Keep(new RenderTexture(576,144,24,RenderTextureFormat.ARGB32){name="Rear camera",filterMode=FilterMode.Bilinear,wrapMode=TextureWrapMode.Clamp});
            mirrors.Create();
            var horizon=Create("Horizon");
            horizon.mainTexture=ArtTexture("Sky");
            RenderSettings.skybox=horizon;
            foreach(var art in data.art)ArtTexture(art.name).wrapMode=art.repeat?TextureWrapMode.Repeat:TextureWrapMode.Clamp;
            var pack=Resources.Load<TextAsset>("World");
            using(var packed=new MemoryStream(pack.bytes,false))
            using(var reader=new BinaryReader(new GZipStream(packed,CompressionMode.Decompress)))
            {
                foreach(var b in data.parts)
                {
                    var parentNode=GetGroup(b.model,b.part);
                    var holder=Child(parentNode,string.IsNullOrEmpty(b.role)?b.part+" surface":b.role);
                    if(b.model.EndsWith("Inside",StringComparison.Ordinal))holder.gameObject.layer=8;
                    if(b.model=="Gate"||b.model=="Gem")holder.gameObject.layer=9;
                    var mesh=Keep(ReadMesh(reader,b));
                    if(b.role=="sand")sand=mesh;
                    if(b.role=="breakwater")breakwater=mesh;
                    holder.gameObject.AddComponent<MeshFilter>().sharedMesh=mesh;
                    var r=holder.gameObject.AddComponent<MeshRenderer>();
                    if(b.model=="Beach"){
                        string finish=b.map??"";
                        if(!beachSurfaces.TryGetValue(finish,out Material shared))
                            beachSurfaces[finish]=shared=MaterialFor(b);
                        r.sharedMaterial=shared;
                    }else if(b.model=="Grove"||b.model=="Ridge"){
                        var finish=b.role+"|"+b.map;
                        if(!groveSurfaces.TryGetValue(finish,out Material shared))
                            groveSurfaces[finish]=shared=MaterialFor(b);
                        r.sharedMaterial=shared;
                        if(b.model=="Ridge"){
                            float distance=b.role=="terrain"||b.role=="stream"?1660:b.role=="pine"?862:630;
                            ridgeTiles.Add((r,r.bounds,distance));
                        }else groveTiles.Add((r,r.bounds));
                    }else r.sharedMaterial=MaterialFor(b);
                    r.shadowCastingMode=b.shadow?ShadowCastingMode.TwoSided:ShadowCastingMode.Off;
                    r.receiveShadows=true;
                    r.lightProbeUsage=LightProbeUsage.Off;
                    r.reflectionProbeUsage=ReflectionProbeUsage.Off;
                    if(b.role=="radio"){
                        radios.Add(holder.gameObject);
                        tuners.Add((r.sharedMaterial,r.sharedMaterial.mainTexture));
                    }
                    if(b.role=="reverseCam")rearScreens.Add(holder.gameObject);
                }
                if(reader.BaseStream.ReadByte()!=-1)throw new InvalidDataException("Unexpected trailing mesh data");
            }
            Resources.UnloadAsset(pack);
            for(int i=0;i<9;i++)Get("Traffic"+i).gameObject.SetActive(false);
            Get("Gem").gameObject.SetActive(false);
            Get("Gate").gameObject.SetActive(false);
            SetWheels("Pickup",.88f,.403f,1.66f,1.58f);
            SetWheels("Coupe",.882f,.353f,1.426f,1.407f);
            Shader.SetGlobalVector("_Vehicle",new Vector4(0,0,0,0));
        }
        void SetWheels(string model,float track,float height,float front,float back)
        {
            foreach(var side in new[]{"Left","Right"})
            {
                float s=side=="Left"?-1:1;
                Get(model+"/Front"+side).localPosition=new Vector3(s*track,height,front);
                Get(model+"/Rear"+side).localPosition=new Vector3(s*(model=="Coupe"?.925f:track),height,-back);
            }
        }
        static Mesh ReadMesh(BinaryReader r,MeshBlock b)
        {
            if(b.n<=0||b.n>800000||b.k<1||b.k>4000000)throw new InvalidDataException(b.model);
            var m=new Mesh{name=b.model+" "+b.part,indexFormat=b.n>65534?IndexFormat.UInt32:IndexFormat.UInt16};
            float[] stream=new float[b.n*12];
            int len=stream.Length*4;
            Buffer.BlockCopy(r.ReadBytes(len),0,stream,0,len);
            var p=new Vector3[b.n];var n=new Vector3[b.n];var uv=new Vector2[b.n];var c=new Color[b.n];
            for(int i=0,j=0;i<b.n;i++,j+=12)
            {
                p[i]=new Vector3(stream[j],stream[j+1],stream[j+2]);
                n[i]=new Vector3(stream[j+3],stream[j+4],stream[j+5]);
                uv[i]=new Vector2(stream[j+6],stream[j+7]);
                c[i]=new Color(stream[j+8],stream[j+9],stream[j+10],b.kind?stream[j+11]:1);
            }
            var idx=new int[b.k];Buffer.BlockCopy(r.ReadBytes(4*b.k),0,idx,0,4*b.k);
            m.vertices=p;m.normals=n;m.uv=uv;m.colors=c;
            m.SetIndices(idx,b.lines?MeshTopology.Lines:MeshTopology.Triangles,0,true);
            // The sand is also the PhysX surface. Damaged cars clone their mesh on first contact.
            bool editable=b.role=="sand"||b.role=="breakwater"||b.model=="Pickup"||b.model=="Coupe"
                ||b.model.StartsWith("Traffic")||b.model.StartsWith("Parked");
            m.UploadMeshData(!editable);
            return m;
        }
        public static void Transparent(Material m,bool additive=false)
        {
            m.SetInt("_SrcBlend",(int)BlendMode.SrcAlpha);
            m.SetInt("_DstBlend",(int)(additive?BlendMode.One:BlendMode.OneMinusSrcAlpha));
            m.SetInt("_ZWrite",0);
            m.renderQueue=3010;
        }
        Material MaterialFor(MeshBlock b)
        {
            if(b.role=="water"||b.role=="wet")
            {
                var tide=Create("Tide");
                tide.SetFloat("_Wet",b.role=="wet"?1:0);
                tide.SetTexture("_SkyTex",ArtTexture("Sky"));tide.mainTexture=ArtTexture("sand-n");
                tide.renderQueue=b.role=="wet"?2990:2991;return tide;
            }
            if(b.role=="dials")
            {
                var lcd=Create("Cluster");lcd.SetFloat("_Truck",b.model=="PickupInside"?1:0);
                lcd.mainTexture=ArtTexture(b.map);lcd.SetTexture("_Digits",ArtTexture("Digits"));
                dials.Add(lcd);return lcd;
            }
            var mat=Create("Coast");
            if(b.map=="mirror")mat.mainTexture=mirrors;
            else mat.mainTexture=ArtTexture(b.map);
            mat.SetTexture("_SkyTex",ArtTexture("Sky"));
            mat.SetFloat("_Unlit",b.unlit?1:0);mat.SetFloat("_Metal",b.metal);mat.SetFloat("_Rough",b.rough);
            mat.SetFloat("_Kinds",b.kind?1:0);
            mat.SetFloat("_Cut",b.cut);
            if(b.role=="sand")
            {
                mat.SetTexture("_Grain",ArtTexture("grain"));mat.SetTexture("_Bumps",ArtTexture("sand-n"));
                mat.SetFloat("_Role",1);
            }
            if(b.role=="terrain"||b.role=="stone"||b.role=="stream"||b.role=="pine"||b.role=="alpine"){
                mat.SetTexture("_Grain",ArtTexture("grain"));
                mat.SetTexture("_Bumps",ArtTexture("sand-n"));
                if(b.role=="terrain"||b.role=="stone")mat.SetTexture("_Bumps",ArtTexture("RidgeRock"));
                mat.SetFloat("_Role",b.role=="terrain"?11:b.role=="stone"?12:b.role=="stream"?13:b.role=="pine"?14:15);
            }
            if(b.role=="asphalt")mat.SetFloat("_Role",2);
            if(b.role=="foliage")mat.SetFloat("_Role",9);
            if(b.role=="gravel")mat.SetFloat("_Role",10);
            if(b.role=="country"||b.role=="pasture"||b.role=="canal"){
                mat.SetTexture("_Grain",ArtTexture("grain"));
                mat.SetTexture("_Bumps",ArtTexture("sand-n"));
                mat.SetFloat("_Role",b.role=="country"?6:b.role=="pasture"?7:8);
            }
            if(b.role=="bonnet"||b.role=="lacquer"){mat.SetFloat("_Role",3);paints.Add(mat);}
            if(b.role=="gate")mat.SetFloat("_Role",4);
            if(b.role=="radio")mat.SetFloat("_Role",5);
            if(b.role=="bonnet")mat.SetColor("_Tint",new Color(.85f,.85f,.85f,1));
            if(b.role=="brake")brake=mat;
            if(b.role=="reverse")reverse=mat;
            if(b.model=="Coupe"&&b.part=="Body"&&b.kind){paints.Add(mat);tail=mat;}
            if(b.model=="Gem"&&b.part=="Stone")mat.SetFloat("_Glow",.65f);
            if(b.alpha>=0)
            {
                Transparent(mat,b.add);mat.SetColor("_Tint",new Color(1,1,1,b.alpha));
                if(b.cut<=0)mat.SetFloat("_Cut",.003f);
                if(b.part=="Ground"||b.map=="Tex031"||b.map=="Tex030")mat.SetFloat("_Offset",-1);
            }
            return mat;
        }
        public void TuneDisplay(int preset)
        {
            var name=RadioStation.Presets[preset].screen;
            var screen=name==null?null:ArtTexture(name);
            foreach(var tuner in tuners)tuner.screen.mainTexture=screen?screen:tuner.wave;
        }
        public void Paint(Color c){foreach(var m in paints)m.SetColor("_Paint",c);}
        public void Instruments(Drive d,bool inside)
        {
            brake.SetFloat("_Glow",d.brake?2f:.075f);tail.SetFloat("_Glow",d.brake?2.2f:0);
            reverse.SetFloat("_Glow",d.v<-.1f?.95f:0);
            if(!inside)return;
            foreach(var m in dials)
            {
                m.SetFloat("_Speed",d.v);m.SetFloat("_Turn",d.turn);m.SetFloat("_Brake",d.brake?1:0);
                m.SetFloat("_Boost",d.boost?1:0);m.SetFloat("_Fuel",d.fuel);
            }
            foreach(var a in radios)a.SetActive(d.v>=-.1f);
            foreach(var a in rearScreens)a.SetActive(d.v<-.1f);
        }
        public void Dispose()
        {
            if(mirrors)mirrors.Release();
            foreach(var item in assets)if(item)UnityEngine.Object.Destroy(item);
        }
    }
}

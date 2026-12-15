using System.Collections.Generic;
using UnityEngine;
using UnityEngine.SceneManagement;

namespace PalmRush
{
    [System.Serializable] public sealed class BeachItem
    {
        // 1 lounger, 2 guest, 3 parasol, 4 cooler, 5 bench, 6 beach sign,
        // 7 bin, 8 cantilever road sign. Axis pairs run from joint to tip.
        public int kind;
        public Vector3 position;
        public float yaw,size;
        public Vector3[] axis;
    }

    // Isolated PhysX scene, stepped by the same clock as the driving simulation.
    // A menu, pause or map freezes even objects in mid-air, without changing the
    // global time scale or the physics settings of other scenes in the editor.
    public sealed class BeachPhysics
    {
        sealed class Item
        {
            public BeachItem data;
            public Rigidbody[] bones;
            public Vector3[] origins;
            public Quaternion rotation;
            public Vector3 localMass;
            public BeachContact contact;
            public float radius,airTime;
            public bool landed,direct;
        }
        readonly Scene scene;
        readonly PhysicsScene sim;
        readonly Transform root;
        readonly PhysicsMaterial grit,paint;
        readonly BeachFX.Quads shade;
        readonly Item[] items;
        readonly Collider[] overlaps=new Collider[96];
        readonly Dictionary<Rigidbody,Item> furniture=new Dictionary<Rigidbody,Item>();
        readonly List<Item> pointItems=new List<Item>();
        readonly Rigidbody car;
        readonly BoxCollider bumper,cabin;
        readonly System.Action<int,Vector3,Vector3,float> signal;
        bool initialized,truck,active;
        static readonly int[] Parent={-1,0,0,2,0,4,0,6,0,8};
        static readonly float[] Mass={31,5,8,4,3,2,8,4,3,2};

        public BeachPhysics(CoastWorld world,System.Action<int,Vector3,Vector3,float> onHit)
        {
            signal=onHit;
            scene=SceneManager.CreateScene("Beach simulation",new CreateSceneParameters(LocalPhysicsMode.Physics3D));
            sim=scene.GetPhysicsScene();
            root=world.Get("Beach");
            root.SetParent(null,true);
            SceneManager.MoveGameObjectToScene(root.gameObject,scene);
            grit=new PhysicsMaterial("Dry sand"){dynamicFriction=.76f,staticFriction=.94f,bounciness=.065f};
            var shore=CoastWorld.Child(root,"Sand collision").gameObject.AddComponent<MeshCollider>();
            shore.sharedMesh=world.sand;shore.sharedMaterial=grit;
            if(world.breakwater)
            {
                var rocks=CoastWorld.Child(root,"Breakwater").gameObject.AddComponent<MeshCollider>();
                rocks.sharedMesh=world.breakwater;rocks.sharedMaterial=grit;
            }
            Box(root,new Vector3(-191.5f,-.41f,0),new Vector3(417,.88f,905));
            Box(root,new Vector3(14,.0495f,0),new Vector3(6,.099f,782)).sharedMaterial=grit;
            foreach(var b in world.data.obstacles)
            {
                if(b.x<9)continue;
                float h=b.w>2?5:b.w>1?1.5f:3;
                Box(root,new Vector3(b.x,Drive.Ground(b.x,b.z)+h*.5f,-b.z),new Vector3(b.w,h,b.d));
            }
            // Flying props can cross the boulevard or come down on the end rails.
            // Only the seafront blocks can be reached. Keep the street gaps free.
            foreach(var b in world.data.city)
            {
                if(b.x+.5f*b.w < -88)continue;
                bool rail=b.x>15 || b.w>300;
                bool building=b.w>20&&b.d>20;
                if(!rail&&!building)continue;
                float height=rail?1.04f:15f;
                Box(root,new Vector3(b.x,Drive.Ground(b.x,b.z)+height*.5f,-b.z),
                    new Vector3(b.w,height,b.d));
            }
            car=Body(CoastWorld.Child(root,"Moving car"),1900);
            bumper=Box(car.transform,Vector3.zero,Vector3.one);
            cabin=Box(car.transform,Vector3.zero,Vector3.one);
            // A smooth painted bumper allows objects to lift and slide across the bonnet.
            paint=new PhysicsMaterial("Enamel"){dynamicFriction=.042f,staticFriction=.073f,
                frictionCombine=PhysicsMaterialCombine.Minimum,bounciness=.085f};
            bumper.sharedMaterial=cabin.sharedMaterial=paint;
            items=new Item[world.data.beachItems.Length];
            shade=new BeachFX.Quads(root,Shader.Find("PalmRush/Coast"),world.ArtTexture("Tex025"),items.Length,4,"Moving contact shadows");
            for(int i=0;i<items.Length;i++)
            {
                var d=world.data.beachItems[i];
                var node=world.Get("Beach/Item"+i);
                var o=items[i]=new Item{data=d,rotation=Quaternion.Euler(0,d.yaw*Mathf.Rad2Deg,0)};
                node.SetPositionAndRotation(d.position,o.rotation);
                if(d.kind==2)Guest(o,node);
                else Furniture(o,node);
                if(d.kind==1||d.kind>=5)furniture.Add(o.bones[0],o);
                else pointItems.Add(o);
                o.contact=o.bones[0].gameObject.AddComponent<BeachContact>();
                o.origins=new Vector3[o.bones.Length];
                for(int k=0;k<o.bones.Length;k++)o.origins[k]=o.bones[k].transform.position;
            }
            Physics.SyncTransforms();
        }

        static Rigidbody Body(Transform node,float mass)
        {
            var rb=node.gameObject.AddComponent<Rigidbody>();
            rb.mass=mass;rb.isKinematic=true;
            rb.maxAngularVelocity=15;rb.maxDepenetrationVelocity=4;
            rb.solverIterations=12;rb.solverVelocityIterations=4;
            rb.linearDamping=.14f;rb.angularDamping=1.36f;
            return rb;
        }
        static BoxCollider Box(Transform parent,Vector3 p,Vector3 size)
        {
            var box=parent.gameObject.AddComponent<BoxCollider>();
            box.size=size;box.center=p;return box;
        }
        static Transform Part(Transform parent,Vector3 p,Quaternion rotation)
        {
            var t=CoastWorld.Child(parent,"Contact volume");
            t.localPosition=p;t.localRotation=rotation;return t;
        }

        void Furniture(Item o,Transform node)
        {
            int kind=o.data.kind;
            float mass=kind==1?11:kind==3?7:kind==5?43:kind==6?21:kind==7?13:kind==8?164:5;
            var rb=Body(node,mass);
            o.bones=new[]{rb};
            float ground=o.data.position.y;
            if(kind==1)
            {
                Box(node,new Vector3(.18f,.31f,0),new Vector3(1.82f,.12f,.73f));
                Box(node,new Vector3(.88f,.143f,0),new Vector3(.16f,.32f,.69f));
                Box(node,new Vector3(-.485f,.143f,0),new Vector3(.16f,.32f,.69f));
                var angle=Quaternion.Euler(0,0,-o.data.size*Mathf.Rad2Deg);
                var pivot=new Vector3(-.25f,.34f,0)+angle*Vector3.left*.42f;
                Box(Part(node,pivot,angle),Vector3.zero,new Vector3(.88f,.105f,.725f));
            }
            else if(kind==3)
            {
                o.radius=.095f;
                var pole=node.gameObject.AddComponent<CapsuleCollider>();
                pole.height=2.83f;pole.radius=.058f;pole.center=Vector3.up*1.4f;
                float r=o.data.size;
                float height=node.GetComponentInChildren<MeshFilter>().sharedMesh.bounds.max.y;
                float baseY=height-r*.53f-.059f;
                for(int k=0;k<4;k++)
                {
                    var rot=Quaternion.Euler(0,45*k,0);
                    Box(Part(node,Vector3.up*baseY,rot),Vector3.zero,new Vector3(r*1.94f,.12f,.56f*r));
                }
                var top=node.gameObject.AddComponent<SphereCollider>();
                top.radius=r*.31f;top.center=Vector3.up*(height-top.radius);
                rb.centerOfMass=Vector3.up*1.48f;
                rb.linearDamping=.64f;
            }
            else if(kind==5)
            {
                // Full-length seat and backrest, with a separate trestle at each end.
                Box(node,new Vector3(.014f,.58f-ground,0),new Vector3(.57f,.09f,2.28f));
                Box(node,new Vector3(-.26f,.914f-ground,0),new Vector3(.08f,.51f,2.28f));
                for(int i=-1;i<=1;i+=2)
                {
                    Box(node,new Vector3(-.02f,.33f-ground,.78f*i),new Vector3(.56f,.466f,.1f));
                    Box(node,new Vector3(-.3f,.83f-ground,.78f*i),new Vector3(.076f,.78f,.1f));
                }
                o.localMass=new Vector3(-.10f,.56f,0);
                rb.angularDamping=1.18f;rb.linearDamping=.27f;
            }
            else if(kind==6||kind==8)
            {
                bool gantry=kind==8,end=o.data.size>.5f;
                float height=gantry?7.715f-ground:end?3.045f:3-ground;
                var pole=node.gameObject.AddComponent<CapsuleCollider>();
                pole.radius=gantry?.154f:.065f;
                pole.height=height;pole.center=Vector3.up*(height*.5f);
                float foot=gantry?.33f:.166f;
                Box(node,new Vector3(0,.066f,0),new Vector3(foot,.13f,foot));
                if(gantry)
                {
                    // The arms clear all traffic while upright. They become
                    // independent contact surfaces once the post tips over.
                    for(int i=0;i<2;i++)
                        Box(node,new Vector3(-3.61f,(i==0?6.72f:7.59f)-ground,0),new Vector3(7.36f,.152f,.24f));
                    Box(node,new Vector3(-5.52f,7.17f-ground,-.19f),new Vector3(5,2.5f,.115f));
                    o.localMass=new Vector3(-1.68f,5.03f,0);
                    rb.maxAngularVelocity=3.2f;
                    rb.angularDamping=.79f;rb.linearDamping=.53f;
                }
                else
                {
                    float z=end?-.103f*Mathf.Sign(o.data.position.z):-.105f;
                    Box(node,new Vector3(0,end?2.7f:2.57f-ground,z),
                        end?new Vector3(2.48f,1.24f,.074f):new Vector3(2.68f,1.17f,.076f));
                    o.localMass=new Vector3(0,end?1.92f:1.77f,z*.38f);
                    rb.maxAngularVelocity=8.5f;
                    rb.angularDamping=1.26f;rb.linearDamping=.43f;
                }
            }
            else if(kind==7)
            {
                // Round sides for glancing impacts, flat base and rim for resting.
                var drum=node.gameObject.AddComponent<CapsuleCollider>();
                drum.center=Vector3.up*.53f;drum.radius=.36f;drum.height=1.05f;
                Box(node,new Vector3(0,.062f,0),new Vector3(.51f,.124f,.51f));
                Box(node,new Vector3(0,1.15f-ground,0),new Vector3(.55f,.12f,.55f));
                o.localMass=Vector3.up*.54f;
                rb.angularDamping=1.04f;rb.linearDamping=.33f;
            }
            else
            {
                o.radius=.235f;
                Box(node,new Vector3(0,.194f,0),new Vector3(.36f,.415f,.46f));
            }
            if(kind>=5)rb.centerOfMass=o.localMass;
        }

        void Guest(Item o,Transform node)
        {
            o.radius=.23f;
            o.bones=new Rigidbody[10];
            var shapes=new Collider[10];
            for(int i=0;i<10;i++)
            {
                Vector3 a=o.data.axis[2*i],b=o.data.axis[2*i+1];
                var bone=CoastWorld.Child(node,i==0?"Trunk":i==1?"Head":"Limb "+i);
                bone.localPosition=(a+b)*.5f;
                node.Find("Piece"+i).SetParent(bone,true);
                var rb=o.bones[i]=Body(bone,Mass[i]);
                rb.solverIterations=20;rb.angularDamping=2.1f;
                if(i==0)
                    shapes[i]=Box(bone,Vector3.zero,new Vector3(.253f,(b-a).magnitude,.345f));
                else
                {
                    var form=Part(bone,Vector3.zero,Quaternion.FromToRotation(Vector3.up,(b-a).normalized));
                    var cap=form.gameObject.AddComponent<CapsuleCollider>();
                    cap.radius=i==1?.115f:i==2||i==6?.094f:i==3||i==7?.07f:.061f;
                    cap.height=(b-a).magnitude+(i==1?.038f:.065f);shapes[i]=cap;
                }
                // Joint limits are relative to the individual's authored resting pose.
                if(i==0)continue;
                var joint=bone.gameObject.AddComponent<CharacterJoint>();
                joint.connectedBody=o.bones[Parent[i]];
                joint.anchor=a-bone.localPosition;
                joint.autoConfigureConnectedAnchor=false;
                joint.connectedAnchor=a-joint.connectedBody.transform.localPosition;
                joint.axis=Vector3.forward;joint.swingAxis=Vector3.right;
                bool knee=i==3||i==7,elbow=i==5||i==9;
                float twist=i==1?32:78,swing=i==1?32:knee?9:elbow?19:56;
                joint.lowTwistLimit=new SoftJointLimit{limit=knee?-105:elbow?-36:-twist};
                joint.highTwistLimit=new SoftJointLimit{limit=knee?15:elbow?103:twist};
                joint.swing1Limit=new SoftJointLimit{limit=swing};
                joint.swing2Limit=new SoftJointLimit{limit=swing};
                joint.enableProjection=true;joint.projectionDistance=.038f;joint.projectionAngle=12;
                joint.enablePreprocessing=false;
                for(int j=0;j<i;j++)Physics.IgnoreCollision(shapes[j],shapes[i],true);
            }
        }

        // Project the closest point on a rounded rectangle in the bumper frame.
        static float Separation(Vector3 p,Vector3 right,Vector3 forward,float width,float length)
        {
            float u=Mathf.Max(0,Mathf.Abs(Vector3.Dot(right,p))-width);
            float v=Mathf.Max(0,Mathf.Abs(Vector3.Dot(forward,p))-length);
            return u*u+v*v;
        }

        static int Sound(int kind,bool landing)
        {
            if(kind==5)return 4;
            if(kind==6||kind==8)return 5;
            if(kind==7)return 6;
            return landing?3:kind==2?2:1;
        }

        void Release(Item o,Vector3 travel,float speed,float side,Vector3 origin)
        {
            active=true;
            o.airTime=0;o.landed=false;
            o.contact.live=true;o.contact.incoming=Vector3.zero;
            int kind=o.data.kind;
            bool person=kind==2;
            // The lip of the bonnet lifts the struck body. Lateral glances
            // deflect it to the side. At walking speed it tips instead of flying.
            float intensity=Mathf.Clamp01((speed-1.6f)/8f);
            float lift=Mathf.Min(person?5.7f:7.6f,speed*(person?.33f:kind==3?.23f:.425f))*intensity;
            float push=Mathf.Min(person?21:32,speed*(kind==3?.75f:person?.83f:1.025f));
            Vector3 axis=Vector3.Cross(Vector3.up,travel);
            Vector3 velocity=travel*push+Vector3.up*lift;
            float spin=Mathf.Min(person?5.2f:10.2f,speed*.45f);
            Vector3 omega=axis*(person?-spin:spin)+Vector3.up*side*(spin*.6f);
            var main=o.bones[0];
            // On the first step a kinematic body may still report its pivot as
            // its world centre of mass. Use the same local mass as the solver.
            Vector3 center=kind>=5?main.position+main.rotation*o.localMass:main.worldCenterOfMass;
            if(kind>=5)
            {
                bool boom=kind==8,sign=kind==6,bench=kind==5;
                push=Mathf.Min(boom?12:sign?24:bench?26:34,speed*(boom?.48f:sign?.87f:bench?.94f:1.07f));
                lift=Mathf.Min(boom?2.9f:sign?5.8f:bench?6.6f:7.5f,speed*(boom?.14f:sign?.31f:bench?.35f:.46f))*intensity;
                velocity=travel*push+Vector3.up*lift;
                // The lever from the impact to the mass centre turns a hit on
                // the bench end into yaw, and a hit low on a post into a fall.
                Vector3 torque=Vector3.Cross(origin-center,travel);
                float scale=boom?.034f:sign?.32f:bench?.55f:1.35f;
                spin=Mathf.Min(boom?2.35f:sign?6.8f:bench?8.2f:12f,speed*(boom?.115f:sign?.36f:bench?.42f:.64f));
                omega=Vector3.ClampMagnitude(torque*(scale*speed)+axis*(spin*(boom||sign?-.42f:.71f))
                    +Vector3.up*(side*spin*.45f),spin*1.12f);
            }
            for(int i=0;i<o.bones.Length;i++)
            {
                var rb=o.bones[i];
                rb.isKinematic=false;rb.WakeUp();
                rb.collisionDetectionMode=CollisionDetectionMode.ContinuousSpeculative;
                rb.linearVelocity=i==0?velocity:velocity+Vector3.Cross(omega,rb.worldCenterOfMass-center)*.68f;
                rb.angularVelocity=omega*(i==0?1:.42f);
            }
            signal(Sound(kind,false),origin,travel,speed);
        }

        void Strike(Item o,Vector3 point,Vector3 travel,float speed,float side,float relative,Drive driver)
        {
            var lateral=new Vector3(travel.z,0,-travel.x);
            var dir=(travel+side*.75f*lateral).normalized;
            float closing=relative*(1-.26f*side*side);
            o.direct=true;
            Release(o,dir,Mathf.Max(closing,speed*.83f),side,point);
            if(driver!=null)
            {
                float load=o.data.kind==2?70f:o.bones[0].mass;
                driver.v*=1-.83f*load/(driver.truck?2240:1480);
                driver.shake=Mathf.Max(driver.shake,Mathf.Min(.126f,closing*.0026f));
            }
        }

        // Query the compound shapes in their current pose. The resting post
        // is struck at its stem only, a fallen one can also be hit at its tip.
        void CheckShapes(Vector3 center,Vector3 half,Quaternion rotation,Vector3 travel,float speed,Drive driver)
        {
            int count=sim.OverlapBox(center,half,overlaps,rotation);
            for(int i=0;i<count;i++)
            {
                var shape=overlaps[i];
                var rb=shape.attachedRigidbody;
                if(!rb||!furniture.TryGetValue(rb,out var o)||(o.direct&&o.airTime<.7f))continue;
                var point=shape.ClosestPoint(center);
                var delta=point-center;
                float relative=speed;
                if(o.contact.live)
                {
                    if(Vector3.Dot(travel,delta)<-.2f)continue;
                    relative-=Vector3.Dot(rb.GetPointVelocity(point),travel);
                    if(relative<2.4f)continue;
                }
                float side=Mathf.Clamp((travel.z*delta.x-travel.x*delta.z)/half.x,-1,1);
                Strike(o,point,travel,speed,side,relative,driver);
            }
        }

        void HitTest(Vector3 position,Vector3 velocity,float yaw,float width,float length,Drive driver)
        {
            float speed=velocity.magnitude;
            if(speed<.12f)return;
            var fwd=new Vector3(-Mathf.Sin(yaw),0,Mathf.Cos(yaw));
            var right=new Vector3(fwd.z,0,-fwd.x);
            var travel=velocity/speed;
            var lateral=new Vector3(travel.z,0,-travel.x);
            var rotation=Quaternion.Euler(0,-yaw*Mathf.Rad2Deg,0);
            bool tall=driver!=null?driver.truck:length>2.32f;
            CheckShapes(position+Vector3.up*(tall?.67f:.51f),
                new Vector3(width+.017f,tall?.54f:.437f,length+.017f),rotation,travel,speed,driver);
            if(active)
                CheckShapes(position+fwd*(tall?.24f:-.19f)+Vector3.up*(tall?1.43f:1.08f),
                    new Vector3(width*.89f,tall?.44f:.3f,length*.48f),rotation,travel,speed,driver);
            foreach(var o in pointItems)
            {
                var delta=o.data.position-position;
                float relative=speed;
                if(o.contact.live)
                {
                    // Objects set in motion by another object can still be hit directly.
                    if(o.direct && o.airTime<.7f)continue;
                    var rb=o.bones[0];
                    delta=rb.worldCenterOfMass-position;
                    if(delta.y>1.38f||delta.sqrMagnitude>32)continue;
                    relative-=Vector3.Dot(rb.linearVelocity,travel);
                    if(relative<2.4f)continue;
                }
                if(delta.sqrMagnitude>32||Vector3.Dot(travel,delta)<-.2f)continue;
                if(Separation(delta,right,fwd,width,length)>=o.radius*o.radius)continue;
                float side=Mathf.Clamp(Vector3.Dot(lateral,delta)/(width+o.radius),-1,1);
                Strike(o,position+delta,travel,speed,side,relative,driver);
            }
        }

        // In a pile-up the car can impart several upward impulses in a single
        // step. Bound the remaining vertical energy at the centre of mass,
        // leaving the angular velocity and the joints' relative speeds alone.
        static void LimitLift(Item o)
        {
            if(o.airTime>1.6f||o.bones[0].IsSleeping())return;
            float mass=0,vy=0,y=0;
            foreach(var body in o.bones)
            {
                mass+=body.mass;
                vy+=body.linearVelocity.y*body.mass;
                y+=body.worldCenterOfMass.y*body.mass;
            }
            vy/=mass;
            if(vy<1)return;
            var pivot=o.bones[0].worldCenterOfMass;
            float height=y/mass-Drive.Ground(pivot.x,-pivot.z);
            int k=o.data.kind;
            float top=k==2?2.94f:k==3?4.95f:k==5?3.12f:k==6?4.24f:k==8?6.34f:3.88f;
            float excess=vy-Mathf.Sqrt(19.62f*Mathf.Max(.025f,top-height));
            if(excess>0)
                foreach(var body in o.bones)body.linearVelocity-=Vector3.up*excess;
        }

        public void Tick(Drive d,float dt)
        {
            if(dt<.00001f)return;
            var position=new Vector3(d.x,Drive.Ground(d.x,d.z),-d.z);
            var rotation=Quaternion.Euler(0,-d.yaw*Mathf.Rad2Deg,0);
            if(!initialized||truck!=d.truck)
            {
                truck=d.truck;
                bumper.center=new Vector3(0,truck?.67f:.51f,0);
                bumper.size=truck?new Vector3(2.04f,1.04f,5.31f):new Vector3(1.96f,.83f,4.58f);
                cabin.center=new Vector3(0,truck?1.43f:1.08f,truck?.24f:-.19f);
                cabin.size=truck?new Vector3(1.82f,.85f,2.47f):new Vector3(1.68f,.56f,2.21f);
            }
            if(!initialized||(car.position-position).sqrMagnitude>9)
            {
                car.position=position;car.rotation=rotation;initialized=true;
            }
            HitTest(position,new Vector3(d.VelocityX,0,-d.VelocityZ),d.yaw,truck?1.03f:.99f,truck?2.69f:2.32f,d);
            foreach(var ai in d.traffic)if(ai.x>(active?-18:5))
                HitTest(new Vector3(ai.x,Drive.Ground(ai.x,ai.z),-ai.z),new Vector3(ai.VelocityX,0,-ai.VelocityZ),ai.yaw,ai.width*.5f,ai.length*.5f,null);
            if(!active){
                car.position=position;car.rotation=rotation;
                return;
            }
            car.MovePosition(position);car.MoveRotation(rotation);
            sim.Simulate(dt);
            foreach(var o in items)
            {
                var c=o.contact;
                if(!c.live)
                {
                    if(c.incoming.sqrMagnitude>9)
                        Release(o,c.incoming.normalized,Mathf.Min(15,c.incoming.magnitude*.66f),.46f,c.point);
                    continue;
                }
                o.airTime+=dt;LimitLift(o);
                if(c.fall>2.25f&&o.airTime>.15f&&!o.landed)
                {
                    o.landed=true;
                    var rb=o.bones[0];
                    signal(Sound(o.data.kind,true),o.data.kind>=5?c.point:rb.worldCenterOfMass,rb.linearVelocity.normalized,c.fall);
                }
                c.fall=0;
            }
        }

        static Vector3 Floor(Vector3 p)
        {
            p.y=Drive.Ground(p.x,-p.z)+.039f;
            return p;
        }
        public void Shadows()
        {
            if(!active&&initialized)return;
            // One dynamic mesh. The soft shadows follow displaced objects and
            // fade with clearance instead of remaining at the rental stations.
            shade.Clear();
            foreach(var o in items)
            {
                int k=o.data.kind;
                bool moving=o.contact.live;
                var rb=o.bones[0];
                Vector3 p=moving?rb.worldCenterOfMass:o.data.position;
                float rest=k==2?.22f:k==3?.71f:k==5||k==7?.53f:.34f;
                float h=moving?Mathf.Max(0,p.y-Drive.Ground(p.x,-p.z)-rest):0;
                float alpha=.64f/(1+2.8f*h);
                if(alpha<.065f)continue;
                bool post=k==6||k==8;
                var along=(moving?rb.rotation:o.rotation)*(post?Vector3.up:k==5?Vector3.forward:Vector3.right);
                float tilt=post?Mathf.Sqrt(Mathf.Clamp01(1-along.y*along.y)):0;
                along.y=0;along=along.sqrMagnitude>.03f?along.normalized:Vector3.right;
                var side=new Vector3(-along.z,0,along.x);
                float w=k==1?1.54f:k==2?(moving?.9f:.64f):k==3?1.2f:.52f;
                float d=k==1?.77f:k==2?(moving?.72f:.46f):k==3?1.2f:.56f;
                if(k==5){w=1.72f;d=.72f;}
                if(k==7){w=.77f;d=.73f;}
                if(post)
                {
                    w=k==8?.47f+tilt*4.2f:.29f+tilt*1.6f;
                    d=k==8?.47f+tilt*2.65f:.29f+tilt*.78f;
                }
                var a=along*w;var b=side*d;
                shade.Add(Floor(p-a-b),Floor(p+a-b),Floor(p-a+b),Floor(p+a+b),0,1,
                    new Color(1,1,1,alpha));
            }
            shade.Upload();
        }

        public void Reset()
        {
            initialized=active=false;
            foreach(var o in items)
            {
                o.airTime=0;o.landed=o.direct=false;
                var c=o.contact;
                c.live=false;c.incoming=c.point=Vector3.zero;c.fall=0;
                for(int i=0;i<o.bones.Length;i++)
                {
                    var rb=o.bones[i];
                    if(!rb.isKinematic)
                    {
                        rb.linearVelocity=rb.angularVelocity=Vector3.zero;
                        rb.collisionDetectionMode=CollisionDetectionMode.Discrete;
                        rb.isKinematic=true;
                    }
                    rb.position=o.origins[i];rb.rotation=o.rotation;
                    rb.transform.SetPositionAndRotation(o.origins[i],o.rotation);
                }
            }
            Physics.SyncTransforms();Shadows();
        }
        public void Dispose()
        {
            if(scene.IsValid()&&scene.isLoaded&&SceneManager.sceneCount>1)
                SceneManager.UnloadSceneAsync(scene);
            shade.Dispose();Object.Destroy(grit);Object.Destroy(paint);
        }
    }
}

using UnityEngine;

namespace PalmRush
{
    // Defer any physics changes until the next simulation step.
    public sealed class BeachContact : MonoBehaviour
    {
        internal Vector3 incoming,point;
        internal float fall;
        internal bool live;
        void OnCollisionEnter(Collision contact)
        {
            var other=contact.rigidbody;
            if(!other)
            {
                float speed=Mathf.Abs(contact.relativeVelocity.y);
                if(live&&speed>fall)
                {
                    fall=speed;point=contact.GetContact(0).point;
                }
            }
            else if(!live && !other.isKinematic && contact.relativeVelocity.sqrMagnitude>9)
            {
                incoming=contact.relativeVelocity;
                var hit=contact.GetContact(0);
                point=hit.point;
                if(Vector3.Dot(incoming,hit.normal)<0)incoming=-incoming;
            }
        }
    }
}

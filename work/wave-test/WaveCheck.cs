using UnityEngine;
using System.Collections;
using System.Reflection;
namespace PalmRush {
    public class WaveCheck: MonoBehaviour {
        const string Pref = "PalmRush.WaveQA.171.";
        public static bool pressX;
        [RuntimeInitializeOnLoadMethod(RuntimeInitializeLoadType.BeforeSceneLoad)]
        static void TestPrefs(){
            PlayerPrefs.SetInt(Pref+"stationPreset",2);
            PlayerPrefs.SetInt(Pref+"radio",1);
            PlayerPrefs.SetInt(Pref+"mute",0);
            PlayerPrefs.Save();
            Application.runInBackground=true;
            AudioListener.volume=.02f;
        }
        [RuntimeInitializeOnLoadMethod(RuntimeInitializeLoadType.AfterSceneLoad)]
        static void Test(){ new GameObject("Radio QA").AddComponent<WaveCheck>();}
        void Update(){ if(Time.realtimeSinceStartup>35)Application.Quit(2); }
        IEnumerator Start(){
            var g=Object.FindAnyObjectByType<PalmGame>();
            var sound=Object.FindAnyObjectByType<CoastAudio>();
            const BindingFlags fields=BindingFlags.NonPublic|BindingFlags.Instance;
            var songs=(AudioSource[])typeof(CoastAudio).GetField("songs",fields).GetValue(sound);
            yield return new WaitForSecondsRealtime(.65f);
            bool ok=g.StationIndex==0 && g.TrackTitle=="Late Tide" && PlayerPrefs.GetInt(Pref+"stationPreset")==2;
            Debug.Log("QA old stored station 3, startup menu: "+g.TrackTitle+" "+ok);
            g.Act("beach");
            string[] titles={"Late Tide","Snooze","Man I Need","Late Tide"};
            for(int i=0;i<4;i++){
                if(i>0){pressX=true;yield return null;pressX=false;}
                yield return new WaitForSecondsRealtime(.65f);
                bool wave=(bool)typeof(CoastAudio).GetField("radioOn",fields).GetValue(sound);
                bool step=g.TrackTitle==titles[i]&&g.StationIndex==i%3&&wave==(i%3==0)&&songs[1].isPlaying==(i==1)&&songs[2].isPlaying==(i==2);
                Debug.Log("QA X count "+i+" "+g.TrackTitle+" mix "+wave+"/"+songs[1].isPlaying+"/"+songs[2].isPlaying+" pass "+step);
                ok &=step;
            }
            Debug.Log("QA WAVE RESULT "+ok);
            Application.Quit(ok?0:1);
        }
    }
}

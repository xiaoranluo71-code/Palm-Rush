using System;
using System.IO;
using UnityEngine;
using UnityEditor;
using UnityEditor.Build;
using UnityEditor.Build.Reporting;
using UnityEditor.SceneManagement;

namespace PalmRush
{
    public sealed class CoastTextures : AssetPostprocessor
    {
        void OnPreprocessAudio()
        {
            if(!assetPath.StartsWith("Assets/Resources/Radio/"))return;
            var importer=(AudioImporter)assetImporter;
            var sample=importer.defaultSampleSettings;
            sample.loadType=AudioClipLoadType.CompressedInMemory;
            sample.compressionFormat=AudioCompressionFormat.Vorbis;
            sample.quality=.92f;
            sample.sampleRateSetting=AudioSampleRateSetting.PreserveSampleRate;
            sample.preloadAudioData=true;
            importer.forceToMono=false;
            importer.defaultSampleSettings=sample;
        }
        void OnPreprocessTexture()
        {
            if(assetPath=="Assets/Brand/AppIcon.png"){
                var icon=(TextureImporter)assetImporter;
                icon.textureCompression=TextureImporterCompression.Uncompressed;
                icon.alphaIsTransparency=true;
                return;
            }
            if(!assetPath.StartsWith("Assets/Resources/"))return;
            var imp=(TextureImporter)assetImporter;
            var name=Path.GetFileNameWithoutExtension(assetPath);
            imp.textureType=TextureImporterType.Default;
            imp.textureCompression=TextureImporterCompression.Uncompressed;
            imp.npotScale=TextureImporterNPOTScale.None;
#if UNITY_WEBGL
            // Prioritize oblique surfaces, foliage silhouettes and small dashboard lettering.
            bool ground=name=="sand" || name=="sand-n" || name=="asphalt";
            bool detailed=name.EndsWith("Signs") || name=="PollosArt" || name=="Logo"
                || name=="GroveFoliage" || name=="RidgeTrees" || name=="Digits"
                || name=="Tex003" || name=="Tex007" || name=="Tex008" || name=="Tex009"
                || name=="Tex024" || name=="Tex026" || name.StartsWith("Tex04") || name.StartsWith("Tex05");
            imp.maxTextureSize=name=="Sky" ? 2048 : ground || detailed ? 1024 : 512;
            imp.anisoLevel=ground ? 8 : 4;
#else
            imp.maxTextureSize=4096;
            imp.anisoLevel=4;
#endif
            imp.sRGBTexture=name!="sand-n"&&name!="grain";
            imp.mipmapEnabled=true;
            imp.wrapMode=name=="Logo"||name.StartsWith("Sign")||name=="Digits"?TextureWrapMode.Clamp:TextureWrapMode.Repeat;
            imp.alphaIsTransparency=assetPath.EndsWith(".png")&&name!="Sky";
            imp.filterMode=FilterMode.Trilinear;
        }
    }
    public static class CoastBuild
    {
        const string Scene="Assets/Scenes/PalmBay.unity";
        [MenuItem("Palm Rush/Open Palm Bay")]
        public static void Open()
        {
            if(EditorSceneManager.SaveCurrentModifiedScenesIfUserWantsTo())EditorSceneManager.OpenScene(Scene);
        }
        [MenuItem("Palm Rush/Build macOS")]
        public static void Mac()
        {
            if(!Application.isBatchMode && !EditorSceneManager.SaveCurrentModifiedScenesIfUserWantsTo())return;
            var destination=Environment.GetEnvironmentVariable("PALM_BUILD");
            if(string.IsNullOrEmpty(destination))destination="Builds/Palm Rush.app";
            Directory.CreateDirectory(Path.GetDirectoryName(Path.GetFullPath(destination)));
            PlayerSettings.companyName="Palm Bay";
            PlayerSettings.productName="Palm Rush";
            var icon=AssetDatabase.LoadAssetAtPath<Texture2D>("Assets/Brand/AppIcon.png");
            if(icon)PlayerSettings.SetIcons(NamedBuildTarget.Unknown,new[]{icon},IconKind.Any);
            PlayerSettings.SetApplicationIdentifier(NamedBuildTarget.Standalone,"com.palmbay.palmrush");
            PlayerSettings.SetScriptingBackend(NamedBuildTarget.Standalone,ScriptingImplementation.Mono2x);
            PlayerSettings.fullScreenMode=FullScreenMode.Windowed;
            PlayerSettings.defaultScreenWidth=1440;PlayerSettings.defaultScreenHeight=900;
            PlayerSettings.resizableWindow=true;
            PlayerSettings.runInBackground=false;
            PlayerSettings.bundleVersion="1.8.1";
            PlayerSettings.colorSpace=ColorSpace.Gamma;
            EditorBuildSettings.scenes=new[]{new EditorBuildSettingsScene(Scene,true)};
            var scene=EditorSceneManager.OpenScene(Scene);
            if(scene.GetRootGameObjects().Length<1||!scene.GetRootGameObjects()[0].GetComponent<PalmGame>())
                throw new BuildFailedException("Missing PalmGame on scene root");
            foreach(string s in new[]{"Cluster","Coast","Horizon","Tide"}){
                var shader=AssetDatabase.LoadAssetAtPath<Shader>("Assets/Resources/"+s+".shader");
                if(!shader||ShaderUtil.ShaderHasError(shader))throw new BuildFailedException(s+" failed to compile");
            }
            var song=AssetDatabase.LoadAssetAtPath<AudioClip>("Assets/Resources/Radio/Snooze.mp3");
            if(!song||song.channels!=2||Mathf.Abs(song.length-203.38f)>.2f)
                throw new BuildFailedException("Incomplete SZA / Snooze recording");
            if(!AssetDatabase.LoadAssetAtPath<Texture2D>("Assets/Resources/Art/LushRadio.png"))
                throw new BuildFailedException("Missing LUSH radio display");
            var soul=AssetDatabase.LoadAssetAtPath<AudioClip>("Assets/Resources/Radio/ManINeed.wav");
            if(!soul||soul.channels!=2||Mathf.Abs(soul.length-182.672f)>.2f)
                throw new BuildFailedException("Incomplete Olivia Dean / Man I Need recording");
            if(!AssetDatabase.LoadAssetAtPath<Texture2D>("Assets/Resources/Art/SoulRadio.png"))
                throw new BuildFailedException("Missing SOUL radio display");
            AssetDatabase.SaveAssets();
            var settings=new BuildPlayerOptions {scenes=new[]{Scene},locationPathName=destination,
                target=BuildTarget.StandaloneOSX,options=BuildOptions.CompressWithLz4|BuildOptions.StrictMode};
            var report=BuildPipeline.BuildPlayer(settings);
            if(report.summary.result!=BuildResult.Succeeded)throw new BuildFailedException("Palm Rush build failed");
            Debug.Log("Palm Rush built at "+destination);
        }
    }
}

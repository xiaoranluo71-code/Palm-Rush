// Copied into a clean staging project by build.py. Never changes the Mac project.
using UnityEditor;
using UnityEditor.Build;
using UnityEditor.Build.Reporting;
using UnityEngine;
using System;
using System.IO;
namespace PalmRush {
    public static class TabletBuild {
        public static void Export() {
            if (File.Exists("Assets/Resources/Radio/Snooze.mp3") || Directory.Exists("Assets/Resources/Radio"))
                throw new BuildFailedException("The browser build must not include recorded radio tracks.");
            PlayerSettings.companyName = "Palm Bay";
            PlayerSettings.productName = "Palm Rush";
            PlayerSettings.bundleVersion = "1.9.1";
            PlayerSettings.colorSpace = ColorSpace.Gamma;
            PlayerSettings.runInBackground = false;
            PlayerSettings.SplashScreen.show = false;
            PlayerSettings.WebGL.compressionFormat = WebGLCompressionFormat.Gzip;
            PlayerSettings.WebGL.decompressionFallback = true;
            PlayerSettings.WebGL.dataCaching = false;
            PlayerSettings.WebGL.initialMemorySize = 256;
            PlayerSettings.WebGL.maximumMemorySize = 1536;
            PlayerSettings.WebGL.exceptionSupport = WebGLExceptionSupport.ExplicitlyThrownExceptionsOnly;
            PlayerSettings.WebGL.showDiagnostics = false;
            PlayerSettings.WebGL.nameFilesAsHashes = false;
            var result = BuildPipeline.BuildPlayer(new BuildPlayerOptions {
                scenes = new[] {"Assets/Scenes/PalmBay.unity"},
                target = BuildTarget.WebGL,
                locationPathName = Path.GetFullPath("../Coast"),
                options = BuildOptions.StrictMode
            });
            if (result.summary.result != BuildResult.Succeeded) throw new BuildFailedException("Web build failed");
            Debug.Log("Palm Rush • Web build complete");
        }
    }
}

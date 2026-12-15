// clang -fobjc-arc -O2 -Wall -Wno-deprecated-declarations work/shore-mux.m -o work/shore-mux -framework Foundation -framework AVFoundation -framework CoreMedia -framework CoreGraphics -framework AudioToolbox
#import <Foundation/Foundation.h>
#import <AVFoundation/AVFoundation.h>
#import <AudioToolbox/AudioToolbox.h>
#import <CoreMedia/CoreMedia.h>
#include <unistd.h>
#include <math.h>

__attribute__((noreturn)) static void fail(NSString *message) {
    fprintf(stderr,"shore-mux error: %s\n",message.UTF8String);
    exit(1);
}
static void check(OSStatus e, NSString *operation) {
    if(e) fail([NSString stringWithFormat:@"%@ failed (OSStatus %d)",operation,(int)e]);
}
static void checkAV(AVAssetReader *reader, AVAssetWriter *writer) {
    if (reader.status==AVAssetReaderStatusFailed || reader.status==AVAssetReaderStatusCancelled)
        fail([NSString stringWithFormat:@"Video read failed: %@",reader.error]);
    if (writer.status==AVAssetWriterStatusFailed || writer.status==AVAssetWriterStatusCancelled)
        fail([NSString stringWithFormat:@"MP4 write failed: %@",writer.error]);
}

static CMSampleBufferRef audioChunk(NSData *pcm, CMAudioFormatDescriptionRef fmt, int rate,
                                    int64_t first, int64_t count) CF_RETURNS_RETAINED {
    const size_t size=(size_t)count*4, offset=(size_t)first*4;
    CMBlockBufferRef block=NULL;
    check(CMBlockBufferCreateWithMemoryBlock(kCFAllocatorDefault,NULL,size,kCFAllocatorDefault,
           NULL,0,size,0,&block),@"PCM buffer allocation");
    size_t copied=offset>=pcm.length?0:MIN(size,pcm.length-offset);
    if(copied)
        check(CMBlockBufferReplaceDataBytes((const uint8_t *)pcm.bytes+offset,block,0,copied),@"PCM data");
    if(copied<size)
        check(CMBlockBufferFillDataBytes(0,block,copied,size-copied),@"PCM padding");
    CMSampleBufferRef sample=NULL;
    CMSampleTimingInfo timing={CMTimeMake(1,rate),CMTimeMake(first,rate),kCMTimeInvalid};
    const size_t frameBytes=4;
    check(CMSampleBufferCreateReady(kCFAllocatorDefault,block,fmt,count,1,&timing,1,&frameBytes,&sample),
          @"PCM sample");
    CFRelease(block);
    return sample;
}

int main(int argc, const char **argv) {
 @autoreleasepool {
    if(argc!=5) fail(@"Usage: work/shore-mux video.mp4 game.pcm rate.txt output.mp4");
    NSURL *movie=[NSURL fileURLWithPath:@(argv[1])];
    NSURL *sound=[NSURL fileURLWithPath:@(argv[2])];
    NSURL *rateFile=[NSURL fileURLWithPath:@(argv[3])];
    NSURL *dest=[NSURL fileURLWithPath:@(argv[4])];
    NSFileManager *files=[NSFileManager defaultManager];
    if(![dest.pathExtension.lowercaseString isEqual:@"mp4"]) fail(@"Use an .mp4 destination.");
    if([files fileExistsAtPath:dest.path]) fail(@"Destination already exists; choose a new file.");
    NSError *err=nil;
    NSString *text=[NSString stringWithContentsOfURL:rateFile encoding:NSUTF8StringEncoding error:&err];
    if(!text) fail(err.description);
    text=[text stringByReplacingOccurrencesOfString:@"\uFEFF" withString:@""];
    int rate=text.intValue;
    if(rate<8000 || rate>192000) fail(@"Invalid sample rate.");
    NSData *pcm=[NSData dataWithContentsOfURL:sound options:NSDataReadingMappedIfSafe error:&err];
    if(!pcm) fail(err.description);
    if(pcm.length==0 || pcm.length%4!=0) fail(@"Expected interleaved stereo signed 16-bit little-endian PCM.");
    AVURLAsset *asset=[AVURLAsset URLAssetWithURL:movie options:@{AVURLAssetPreferPreciseDurationAndTimingKey:@YES}];
    AVAssetTrack *track=[asset tracksWithMediaType:AVMediaTypeVideo].firstObject;
    if(!track || !track.formatDescriptions.count) fail(@"Video is missing or unreadable.");
    CMTime duration=track.timeRange.duration;
    if(!CMTIME_IS_NUMERIC(duration)||CMTimeCompare(duration,kCMTimeZero)<=0) fail(@"Invalid video duration.");
    if(CMTimeCompare(track.timeRange.start,kCMTimeZero)!=0) fail(@"Expected a zero-based clip.");
    int64_t total=CMTimeConvertScale(duration,rate,kCMTimeRoundingMethod_RoundHalfAwayFromZero).value;
    int64_t original=(int64_t)pcm.length/4;
    fprintf(stderr,"Video %.3fs %.2f fps, audio %.3fs stereo %d Hz, alignment %+lld sample frames (pad + / trim -)\n",
        CMTimeGetSeconds(duration),track.nominalFrameRate,(double)original/rate,rate,(long long)(total-original));
    AVAssetReader *reader=[[AVAssetReader alloc] initWithAsset:asset error:&err];
    if(!reader) fail(err.description);
    AVAssetReaderTrackOutput *source=[AVAssetReaderTrackOutput assetReaderTrackOutputWithTrack:track outputSettings:nil];
    source.alwaysCopiesSampleData=NO;
    if(![reader canAddOutput:source]) fail(@"Cannot read original video stream.");
    [reader addOutput:source];
    // Keep incomplete files next to this tool, never in the delivery directory.
    NSURL *work=[[NSURL fileURLWithPath:@(argv[0])] URLByDeletingLastPathComponent];
    NSURL *partial=[work URLByAppendingPathComponent:[NSString stringWithFormat:@"mux-%@.mp4",NSUUID.UUID.UUIDString]];
    AVAssetWriter *writer=[[AVAssetWriter alloc] initWithURL:partial fileType:AVFileTypeMPEG4 error:&err];
    if(!writer) fail(err.description);
    writer.shouldOptimizeForNetworkUse=YES;
    CMFormatDescriptionRef videoFmt=(__bridge CMFormatDescriptionRef)track.formatDescriptions.firstObject;
    AVAssetWriterInput *video=[AVAssetWriterInput assetWriterInputWithMediaType:AVMediaTypeVideo
                                    outputSettings:nil sourceFormatHint:videoFmt];
    video.transform=track.preferredTransform;
    video.expectsMediaDataInRealTime=NO;
    if(![writer canAddInput:video]) fail(@"Input video cannot be passed through as MP4.");
    [writer addInput:video];
    AudioStreamBasicDescription desc={
        .mSampleRate=rate, .mFormatID=kAudioFormatLinearPCM,
        .mFormatFlags=kAudioFormatFlagIsSignedInteger|kAudioFormatFlagIsPacked,
        .mBytesPerPacket=4, .mFramesPerPacket=1, .mBytesPerFrame=4, .mChannelsPerFrame=2, .mBitsPerChannel=16
    };
    AudioChannelLayout layout={.mChannelLayoutTag=kAudioChannelLayoutTag_Stereo};
    CMAudioFormatDescriptionRef audioFmt=NULL;
    check(CMAudioFormatDescriptionCreate(NULL,&desc,offsetof(AudioChannelLayout,mChannelDescriptions),&layout,
                                0,NULL,NULL,&audioFmt),@"PCM format");
    int aacRate=(rate==44100 || rate==48000 || rate==32000)?rate:48000;
    NSDictionary *aac=@{ AVFormatIDKey:@(kAudioFormatMPEG4AAC), AVSampleRateKey:@(aacRate),
                         AVNumberOfChannelsKey:@2, AVEncoderBitRateKey:@192000 };
    if(![writer canApplyOutputSettings:aac forMediaType:AVMediaTypeAudio]) fail(@"AAC encoding unavailable.");
    AVAssetWriterInput *audio=[AVAssetWriterInput assetWriterInputWithMediaType:AVMediaTypeAudio
                                    outputSettings:aac sourceFormatHint:audioFmt];
    audio.expectsMediaDataInRealTime=NO;
    if(![writer canAddInput:audio]) fail(@"Cannot add AAC track.");
    [writer addInput:audio];
    if(![reader startReading]) fail(reader.error.description);
    if(![writer startWriting]) fail(writer.error.description);
    [writer startSessionAtSourceTime:kCMTimeZero];
    BOOL videoDone=NO, audioDone=NO;
    int64_t index=0, frames=0;
    int stalled=0;
    while(!videoDone||!audioDone) @autoreleasepool {
        checkAV(reader,writer);
        BOOL progress=NO;
        if(!videoDone && video.readyForMoreMediaData) {
            CMSampleBufferRef sample=[source copyNextSampleBuffer];
            if(!sample){
                checkAV(reader,writer);
                if(frames==0) fail(@"Input contains no video samples.");
                [video markAsFinished];
                videoDone=YES;
            } else {
                BOOL ok=[video appendSampleBuffer:sample];
                frames+=CMSampleBufferGetNumSamples(sample);
                CFRelease(sample);
                if(!ok) fail([NSString stringWithFormat:@"Failed to copy a video sample: %@",writer.error]);
            }
            progress=YES;
        }
        if(!audioDone && audio.readyForMoreMediaData) {
            int64_t amount=MIN(2048,total-index);
            CMSampleBufferRef sample=audioChunk(pcm,audioFmt,rate,index,amount);
            BOOL ok=[audio appendSampleBuffer:sample];
            CFRelease(sample);
            if(!ok) fail([NSString stringWithFormat:@"Failed to encode sound at %lld: %@",(long long)index,writer.error]);
            index+=amount;
            if(index==total){ [audio markAsFinished]; audioDone=YES; }
            progress=YES;
        }
        if(progress) stalled=0;
        else if(++stalled>30000) fail(@"MP4 writer stalled.");
        else usleep(2000);
    }
    CFRelease(audioFmt);
    [writer endSessionAtSourceTime:duration];
    dispatch_semaphore_t sem=dispatch_semaphore_create(0);
    [writer finishWritingWithCompletionHandler:^{ dispatch_semaphore_signal(sem); }];
    if(dispatch_semaphore_wait(sem,dispatch_time(DISPATCH_TIME_NOW,60*NSEC_PER_SEC))) fail(@"MP4 finalization timed out.");
    checkAV(reader,writer);
    if(writer.status!=AVAssetWriterStatusCompleted) fail(@"MP4 export incomplete.");
    if(![files moveItemAtURL:partial toURL:dest error:&err]) fail(err.description);
    printf("%lld video samples copied, %lld stereo PCM frames encoded as %d Hz AAC at 192 kb/s. Saved %s\n",
           (long long)frames,(long long)index,aacRate,dest.path.UTF8String);
    return 0;
 }
}

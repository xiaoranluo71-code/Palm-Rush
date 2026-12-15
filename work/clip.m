// clang -fobjc-arc -O2 work/clip.m -o work/clip -framework Foundation -framework AVFoundation -framework CoreMedia -framework CoreVideo -framework ImageIO -framework CoreGraphics
#import <Foundation/Foundation.h>
#import <AVFoundation/AVFoundation.h>
#import <CoreMedia/CoreMedia.h>
#import <ImageIO/ImageIO.h>
#import <CoreVideo/CoreVideo.h>
#import <CoreGraphics/CoreGraphics.h>
#include <unistd.h>

static CGImageRef readFrame(NSURL *url) {
    CGImageSourceRef src = CGImageSourceCreateWithURL((__bridge CFURLRef)url,NULL);
    if (!src) return NULL;
    CGImageRef image = CGImageSourceCreateImageAtIndex(src,0,NULL);
    CFRelease(src);
    return image;
}
static void fail(NSString *reason) {
    fprintf(stderr, "%s\n", reason.UTF8String);
    exit(1);
}
static void checkWriter(AVAssetWriter *writer) {
    if (writer.status == AVAssetWriterStatusFailed || writer.status == AVAssetWriterStatusCancelled)
        fail([NSString stringWithFormat:@"Video export failed: %@",writer.error]);
}

int main(int argc, const char **argv) {
    @autoreleasepool {
        if (argc != 4) fail(@"Usage: work/clip <frames-folder> <dest.mp4> <fps>");
        NSURL *dir = [NSURL fileURLWithPath:@(argv[1]) isDirectory:YES];
        NSURL *url = [NSURL fileURLWithPath:@(argv[2])];
        NSInteger fps = [@(argv[3]) integerValue];
        NSFileManager *fm=[NSFileManager defaultManager];
        if (fps < 1 || fps > 240 || ![url.pathExtension.lowercaseString isEqual:@"mp4"])
            fail(@"Use integer FPS 1..240 and an .mp4 destination.");
        if ([fm fileExistsAtPath:url.path]) fail(@"Destination already exists. Choose a new file.");
        NSInteger count=0;
        NSArray *files=[fm contentsOfDirectoryAtPath:dir.path error:nil];
        for (NSString *name in files) {
            if ([name.pathExtension isEqual:@"jpg"] && name.length>=8 &&
               [name isEqual:[NSString stringWithFormat:@"%04ld.jpg",(long)name.integerValue]]) ++count;
        }
        if (!count) fail(@"No 0000.jpg sequence found.");
        CGImageRef image=readFrame([dir URLByAppendingPathComponent:@"0000.jpg"]);
        if (!image) fail(@"Cannot read 0000.jpg.");
        size_t w=CGImageGetWidth(image), h=CGImageGetHeight(image);
        CGImageRelease(image);
        if (w%2 || h%2) fail(@"H.264 requires even frame dimensions.");
        NSError *error=nil;
        AVAssetWriter *writer=[[AVAssetWriter alloc] initWithURL:url fileType:AVFileTypeMPEG4 error:&error];
        if (!writer) fail(error.description);
        writer.shouldOptimizeForNetworkUse=YES;
        NSDictionary *opts=@{AVVideoCodecKey: AVVideoCodecTypeH264,
                             AVVideoWidthKey:@(w),AVVideoHeightKey:@(h),
                             AVVideoCompressionPropertiesKey:@{
                               AVVideoAverageBitRateKey:@8000000,
                               AVVideoExpectedSourceFrameRateKey:@(fps),
                               AVVideoMaxKeyFrameIntervalKey:@(2*fps),
                               AVVideoProfileLevelKey:AVVideoProfileLevelH264HighAutoLevel}};
        AVAssetWriterInput *in=[AVAssetWriterInput assetWriterInputWithMediaType:AVMediaTypeVideo outputSettings:opts];
        in.expectsMediaDataInRealTime=NO;
        NSDictionary *attrs=@{(id)kCVPixelBufferPixelFormatTypeKey:@(kCVPixelFormatType_32BGRA),
                             (id)kCVPixelBufferWidthKey:@(w),(id)kCVPixelBufferHeightKey:@(h),
                             (id)kCVPixelBufferCGImageCompatibilityKey:@YES,
                             (id)kCVPixelBufferCGBitmapContextCompatibilityKey:@YES,
                             (id)kCVPixelBufferIOSurfacePropertiesKey:@{}};
        AVAssetWriterInputPixelBufferAdaptor *adaptor=[AVAssetWriterInputPixelBufferAdaptor
               assetWriterInputPixelBufferAdaptorWithAssetWriterInput:in sourcePixelBufferAttributes:attrs];
        if (![writer canAddInput:in]) fail(@"Unsupported H.264 settings.");
        [writer addInput:in];
        if (![writer startWriting]) fail(writer.error.description);
        [writer startSessionAtSourceTime:kCMTimeZero];
        CGColorSpaceRef rgb=CGColorSpaceCreateWithName(kCGColorSpaceSRGB);
        fprintf(stderr,"%ld frames, %zux%zu, %ld fps\n",(long)count,w,h,(long)fps);
        for (NSInteger idx=0;idx<count;idx++) @autoreleasepool {
            NSURL *frame=[dir URLByAppendingPathComponent:[NSString stringWithFormat:@"%04ld.jpg",(long)idx]];
            CGImageRef jpg=readFrame(frame);
            if (!jpg || CGImageGetWidth(jpg)!=w || CGImageGetHeight(jpg)!=h)
                fail([NSString stringWithFormat:@"Missing or incompatible frame %@", frame.lastPathComponent]);
            int ticks=0;
            while (!in.readyForMoreMediaData) {
                checkWriter(writer);
                if (++ticks>30000) fail(@"Encoder stopped responding.");
                usleep(2000);
            }
            CVPixelBufferRef pixel=NULL;
            if (!adaptor.pixelBufferPool || CVPixelBufferPoolCreatePixelBuffer(NULL,adaptor.pixelBufferPool,&pixel)!=kCVReturnSuccess)
                fail(@"Cannot obtain pixel buffer.");
            if (CVPixelBufferLockBaseAddress(pixel,0)) fail(@"Cannot lock pixel buffer.");
            CGContextRef ctx=CGBitmapContextCreate(CVPixelBufferGetBaseAddress(pixel),w,h,8,
                          CVPixelBufferGetBytesPerRow(pixel),rgb,kCGImageAlphaPremultipliedFirst|kCGBitmapByteOrder32Little);
            if (!ctx) fail(@"Cannot open bitmap context.");
            CGContextSetBlendMode(ctx,kCGBlendModeCopy);
            CGContextDrawImage(ctx,CGRectMake(0,0,w,h),jpg);
            CGContextRelease(ctx);
            CGImageRelease(jpg);
            CVPixelBufferUnlockBaseAddress(pixel,0);
            BOOL ok=[adaptor appendPixelBuffer:pixel withPresentationTime:CMTimeMake(idx,(int)fps)];
            CVPixelBufferRelease(pixel);
            if (!ok) {
                checkWriter(writer);
                fail([NSString stringWithFormat:@"Encoding frame %ld failed.",(long)idx]);
            }
        }
        CGColorSpaceRelease(rgb);
        [in markAsFinished];
        [writer endSessionAtSourceTime:CMTimeMake(count,(int)fps)];
        dispatch_semaphore_t sem=dispatch_semaphore_create(0);
        [writer finishWritingWithCompletionHandler:^{dispatch_semaphore_signal(sem);}];
        if (dispatch_semaphore_wait(sem, dispatch_time(DISPATCH_TIME_NOW,60*NSEC_PER_SEC))) fail(@"MP4 finalization timeout.");
        checkWriter(writer);
        if (writer.status!=AVAssetWriterStatusCompleted) fail(@"Export incomplete.");
        printf("Saved %.3fs to %s\n",(double)count/fps,url.path.UTF8String);
    }
    return 0;
}

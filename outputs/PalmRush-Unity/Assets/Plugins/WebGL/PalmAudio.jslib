// AudioBufferSourceNodes play contiguous, sample-timed stereo blocks. Keep
// browser-owned buffers independent of the WebAssembly heap between frames.
var PalmSoundLibrary = {
    $PalmSound: { context: null, master: null, next: 0, unlock: null, visibility: null },

    PalmFirstFrame: function () {
        window.dispatchEvent(new Event('palm-ready'));
    },

    PalmFrameRate: function (fps) {
        window.dispatchEvent(new CustomEvent('palm-fps', {detail:fps}));
    },

    PalmHighQuality: function () {
        return document.documentElement.dataset.quality === 'smooth' ? 0 : 1;
    },

    PalmOverlay: function (layout) {
        window.dispatchEvent(new CustomEvent('palm-overlay', {detail:layout}));
    },

    PalmSoundInit: function () {
        var sound = PalmSound;
        if (sound.unlock) return;
        // On iPad the AudioContext must be started inside a trusted gesture.
        sound.unlock = function () {
            if (document.hidden) return;
            if (!sound.context) {
                var Ctor = window.AudioContext || window.webkitAudioContext;
                if (!Ctor) return;
                try {
                    sound.context = new Ctor();
                    sound.master = sound.context.createGain();
                    sound.master.connect(sound.context.destination);
                } catch (error) {
                    sound.context = null;
                    return;
                }
            }
            if (window.palmRadio) window.palmRadio.unlock(sound.context, sound.master);
            if (sound.context.state !== 'running')
                sound.context.resume().catch(function () {});
        };
        sound.visibility = function () {
            if (window.palmRadio) window.palmRadio.visibility();
            if (document.hidden && sound.master) sound.master.gain.value = 0;
        };
        document.addEventListener('visibilitychange', sound.visibility);
        ['pointerdown', 'touchend', 'click', 'keydown'].forEach(function (event) {
            document.addEventListener(event, sound.unlock, true);
        });
    },

    PalmRadioTune: function (preset, volume) {
        if (window.palmRadio) window.palmRadio.tune(preset, volume);
    },

    PalmRadioProgress: function (preset) {
        return window.palmRadio ? window.palmRadio.progress(preset) : -1;
    },

    PalmSoundRequest: function (mute, frames, rate) {
        var sound = PalmSound, ctx = sound.context;
        if (!ctx || ctx.state !== 'running' || document.hidden) return 0;
        var gain = sound.master.gain, target = mute ? 0 : 1;
        if (gain.value !== target) gain.value = target;
        if (mute) return 0;
        // Avoid catch-up bursts after pausing, app switching or a slow frame.
        var lead = Math.max(0, sound.next - ctx.currentTime);
        return Math.max(0, Math.ceil((0.09 - lead) * rate / frames));
    },

    PalmSoundQueue: function (ptr, frames, rate) {
        var sound = PalmSound, ctx = sound.context;
        var buffer = ctx.createBuffer(2, frames, rate);
        var left = buffer.getChannelData(0), right = buffer.getChannelData(1);
        var base = ptr >>> 2;
        for (var i = 0; i < frames; ++i) {
            left[i] = HEAPF32[base + 2 * i];
            right[i] = HEAPF32[base + 2 * i + 1];
        }
        var source = ctx.createBufferSource();
        source.buffer = buffer;
        source.connect(sound.master);
        var start = Math.max(sound.next, ctx.currentTime + 0.005);
        source.start(start);
        sound.next = start + frames / rate;
    },

    PalmSoundClose: function () {
        var sound = PalmSound;
        document.removeEventListener('visibilitychange', sound.visibility);
        ['pointerdown', 'touchend', 'click', 'keydown'].forEach(function (event) {
            document.removeEventListener(event, sound.unlock, true);
        });
        if (window.palmRadio) window.palmRadio.close();
        if (sound.context) sound.context.close().catch(function () {});
        sound.context = sound.master = sound.unlock = sound.visibility = null;
        sound.next = 0;
    }
};
autoAddDeps(PalmSoundLibrary, '$PalmSound');
mergeInto(LibraryManager.library, PalmSoundLibrary);

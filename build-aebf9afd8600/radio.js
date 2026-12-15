// Unity owns preset selection. The browser owns decoding, looping and the two
// playback cursors, connected to the same master gain as the car and WAVE.
window.palmRadio = (() => {
  'use strict';
  const base = document.currentScript.src;
  const files = [null, 'Snooze.mp3', 'ManINeed.m4a'];
  const tracks = [];
  let selected = -1, volume = 0;

  function createTrack(context, master, file) {
    const audio = new Audio();
    audio.preload = 'none';
    audio.playsInline = true;
    const gain = context.createGain();
    gain.gain.value = 0;
    context.createMediaElementSource(audio).connect(gain).connect(master);
    // Unity handles the tap a frame later. Prime each element during the
    // trusted gesture with a tiny silent WAV, without requesting either track.
    audio.src = 'data:audio/wav;base64,UklGRiwAAABXQVZFZm10IBAAAAABAAEAQB8AAEAfAAABAAgAZGF0YQgAAACAgICAgICAgA==';
    audio.play().catch(() => {});
    return { audio, gain, url: new URL(file, base).href, loaded: false, retry: false };
  }

  function sync() {
    for (const track of tracks) {
      if (!track) continue;
      const {audio, gain} = track;
      if (track !== tracks[selected] || document.hidden) {
        gain.gain.value = 0;
        audio.pause();
        continue;
      }
      if (!track.loaded || audio.error) {
        audio.src = track.url;
        audio.loop = true;
        track.loaded = true;
      }
      gain.gain.value = volume;
      if (!audio.paused) continue;
      track.retry = false;
      audio.play().catch(error => {
        if (track !== tracks[selected] || document.hidden || error.name === 'AbortError') return;
        track.retry = error.name === 'NotAllowedError';
        hint(track.retry ? '轻触游戏画面继续播放电台' : '歌曲加载失败，请检查网络后重新切台');
      });
    }
  }

  return {
    unlock(context, master) {
      if (!tracks.length) {
        for (let i = 1; i < files.length; ++i) tracks[i] = createTrack(context, master, files[i]);
        if (selected > 0) sync();
      } else if (tracks[selected]?.retry) sync();
    },
    tune(preset, level) {
      selected = preset;
      volume = level;
      sync();
    },
    progress(preset) {
      const track = tracks[preset];
      if (!track?.loaded) return -1;
      const {currentTime, duration} = track.audio;
      return Number.isFinite(duration) && duration > 0 ? currentTime / duration : -1;
    },
    visibility: sync,
    close() {
      selected = -1;
      for (const track of tracks) {
        if (!track) continue;
        track.audio.pause();
        track.audio.removeAttribute('src');
        track.audio.load();
        track.gain.disconnect();
      }
      tracks.length = 0;
    }
  };
})();

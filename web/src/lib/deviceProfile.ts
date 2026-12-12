import { DlnaProfileType } from '@jellyfin/sdk/lib/generated-client/models/dlna-profile-type'
import { EncodingContext } from '@jellyfin/sdk/lib/generated-client/models/encoding-context'
import { MediaStreamProtocol } from '@jellyfin/sdk/lib/generated-client/models/media-stream-protocol'
import { SubtitleDeliveryMethod } from '@jellyfin/sdk/lib/generated-client/models/subtitle-delivery-method'
import type { DeviceProfile } from '@jellyfin/sdk/lib/generated-client/models/device-profile'

/**
 * Conservative browser profile for MelFlix.
 *
 * The SDK's getBrowserDeviceProfile() only fills SubtitleProfiles. An empty
 * DirectPlayProfiles list makes Jellyfin treat almost anything as direct-playable,
 * which yields silent MKV playback (unsupported audio) and invisible PGS/VobSub
 * subs in Chrome/Edge. This profile only claims formats browsers can really play,
 * and asks Jellyfin for HLS when they can't.
 */
export function getMelFlixDeviceProfile(): DeviceProfile {
  return {
    Name: 'MelFlix Web',
    MaxStreamingBitrate: 120_000_000,
    MaxStaticBitrate: 120_000_000,
    MusicStreamingTranscodingBitrate: 192_000,
    DirectPlayProfiles: [
      {
        Container: 'mp4,m4v,mov',
        Type: DlnaProfileType.Video,
        VideoCodec: 'h264,hevc,vp9,av1',
        AudioCodec: 'aac,mp3,opus,flac,alac',
      },
      {
        Container: 'webm',
        Type: DlnaProfileType.Video,
        VideoCodec: 'vp8,vp9,av1',
        AudioCodec: 'vorbis,opus',
      },
      {
        Container: 'mp3,aac,m4a,flac,oga,ogg,wav,opus',
        Type: DlnaProfileType.Audio,
      },
    ],
    TranscodingProfiles: [
      {
        Container: 'ts',
        Type: DlnaProfileType.Video,
        AudioCodec: 'aac',
        VideoCodec: 'h264',
        Context: EncodingContext.Streaming,
        Protocol: MediaStreamProtocol.Hls,
        MaxAudioChannels: '2',
        MinSegments: 1,
        BreakOnNonKeyFrames: true,
        EstimateContentLength: false,
        CopyTimestamps: false,
        // Keep subs out of the HLS playlist — MelFlix overlays VTT itself so
        // Off/On never requires restarting the movie stream.
        EnableSubtitlesInManifest: false,
      },
      {
        Container: 'mp4',
        Type: DlnaProfileType.Video,
        AudioCodec: 'aac',
        VideoCodec: 'h264',
        Context: EncodingContext.Streaming,
        Protocol: MediaStreamProtocol.Http,
        MaxAudioChannels: '2',
      },
      {
        Container: 'mp3',
        Type: DlnaProfileType.Audio,
        AudioCodec: 'mp3',
        Context: EncodingContext.Streaming,
        Protocol: MediaStreamProtocol.Http,
      },
    ],
    ContainerProfiles: [],
    CodecProfiles: [],
    SubtitleProfiles: [
      // Prefer External so Jellyfin serves convertible tracks as VTT overlays.
      // Encode/burn-in is avoided so subtitle toggles don't restart playback.
      { Format: 'vtt', Method: SubtitleDeliveryMethod.External },
      { Format: 'webvtt', Method: SubtitleDeliveryMethod.External },
      { Format: 'srt', Method: SubtitleDeliveryMethod.External },
      { Format: 'subrip', Method: SubtitleDeliveryMethod.External },
      { Format: 'ttml', Method: SubtitleDeliveryMethod.External },
      { Format: 'ass', Method: SubtitleDeliveryMethod.External },
      { Format: 'ssa', Method: SubtitleDeliveryMethod.External },
      // Image subs can only be burned in when the user explicitly selects them.
      { Format: 'pgssub', Method: SubtitleDeliveryMethod.Encode },
      { Format: 'dvdsub', Method: SubtitleDeliveryMethod.Encode },
    ],
  }
}

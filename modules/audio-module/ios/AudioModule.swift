import ExpoModulesCore
import AVFoundation
import AVFAudio

public class AudioModule: Module {
  private var player: AVPlayer?

  public func definition() -> ModuleDefinition {
    Name("AudioModule")

    Function("playAudio") { (source: String) -> Void in
      guard let url = URL(string: source) else {
        return
      }

      do {
        let session = AVAudioSession.sharedInstance()
        try session.setCategory(.playback, mode: .default)
        try session.setActive(true)
      } catch {
        print("AudioModule: failed to configure audio session: \(error)")
      }

      self.player?.pause()

      let player = AVPlayer(url: url)
      player.volume = 1.0

      self.player = player
      player.play()
    }
  }
}

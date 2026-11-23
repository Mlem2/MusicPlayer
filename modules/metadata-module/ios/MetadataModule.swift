import ExpoModulesCore

internal final class AudioModuleExeption: GenericException<String>, @unchecked Sendable {
  override var code: String {
    "ERR_AUDIO_METADATA"
  }
  
  override var reason: String {
    param
  }
}

public class MetadataModule: Module {
  public func definition() -> ModuleDefinition {
    Name("MetadataModule")
    
    AsyncFunction("getMetadata") { (source: String) -> [String: Any] in
      let url: URL
      if let fileURL = URL(string: source), fileURL.isFileURL {
        url = fileURL
      } else if source.hasPrefix("/") {
        url = URL(fileURLWithPath: source)
      } else {
        throw AudioModuleExeption("Invalid URL")
      }
      
      let asset = AVURLAsset(url: url)
      let metadata = try await asset.load(.commonMetadata)
      var result: [String: Any] = [:]
      
      for item in metadata {
        guard let key = item.commonKey else { continue }
        
        switch key {
        case .commonKeyTitle:
          if let value = try await item.load(.stringValue) {
            result["Title"] = value
          }
        case .commonKeyArtist:
          if let value = try await item.load(.stringValue) {
            result["Artist"] = value
          }
        case .commonKeyAlbumName:
          if let value = try await item.load(.stringValue) {
            result["AlbumName"] = value
          }
        case .commonKeyArtwork:
          if let data = try await item.load(.dataValue) {
            result["Artwork"] = data.base64EncodedString()
          }
        default:
          break
        }
      }
      
      return result
    }
  }
}

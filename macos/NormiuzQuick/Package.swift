// swift-tools-version: 6.0
import PackageDescription

let package = Package(
    name: "NormiuzQuick",
    platforms: [
        .macOS(.v13)
    ],
    products: [
        .executable(name: "NormiuzQuick", targets: ["NormiuzQuick"])
    ],
    targets: [
        .executableTarget(
            name: "NormiuzQuick",
            path: "Sources/NormiuzQuick"
        )
    ]
)

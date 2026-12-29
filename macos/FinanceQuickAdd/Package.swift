// swift-tools-version: 6.0
import PackageDescription

let package = Package(
    name: "FinanceQuickAdd",
    platforms: [
        .macOS(.v13)
    ],
    products: [
        .executable(name: "FinanceQuickAdd", targets: ["FinanceQuickAdd"])
    ],
    targets: [
        .executableTarget(
            name: "FinanceQuickAdd",
            path: "Sources/FinanceQuickAdd"
        )
    ]
)

// swift-tools-version: 6.2
import PackageDescription

let package = Package(
    name: "AnotaKit",
    platforms: [.iOS(.v26), .macOS(.v26)],
    products: [.library(name: "AnotaKit", targets: ["AnotaKit"])],
    dependencies: [.package(url: "https://github.com/groue/GRDB.swift.git", from: "7.0.0")],
    targets: [
        .target(name: "AnotaKit", dependencies: [.product(name: "GRDB", package: "GRDB.swift")]),
        .testTarget(name: "AnotaKitTests", dependencies: ["AnotaKit"]),
    ]
)
